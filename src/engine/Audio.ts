import { Howl, Howler, type HowlOptions } from 'howler';

const onLimitPolicies = Object.freeze({
    reject: 'reject',
    replaceOldest: 'replaceOldest',
    replaceQuietest: 'replaceQuietest'
} as const);

type OnLimitPolicy = (typeof onLimitPolicies)[keyof typeof onLimitPolicies];

export interface IAudioConcurrencyConfig {
    maxInstances: number;
    onLimit: OnLimitPolicy;
    cooldownInMs: number;
}

export interface IAudioSpatialConfig {
    maxDistanceInPixel: number;
    refDistance?: number;
}

export interface IAudioConfig {
    key: string;
    filePath: string;
    volume: number;
    loop: boolean;
    pitchJitter: number;
    concurrency: IAudioConcurrencyConfig;
    '3d'?: IAudioSpatialConfig;
}

export interface IVoice {
    readonly id: number;
    readonly key: string;
}

export interface IAudioManager {
    loadAllAudioFor(
        audioConfig: Record<string, IAudioConfig>,
        onAssetLoaded?: () => void
    ): Promise<void>;
    play(key: string): IVoice | undefined;
    playAs3D(key: string, pixelX: number, pixelY: number): IVoice | undefined;
    setVoicePosition(voice: IVoice | null | undefined, pixelX: number, pixelY: number): void;
    setListenerPosition(pixelX: number, pixelY: number): void;
    stop(voice: IVoice | null | undefined): void;
    stopWithFade(voice: IVoice | null | undefined, fadeOutMs: number): void;
    stopAllFor(key: string): void;
    stopAll(): void;
    pauseAll(): void;
    resumeAll(): void;
    getOldestVoiceFor(key: string): IVoice | undefined;
}

interface ILoadedSpatialConfig {
    maxDistanceInPixel: number;
    refDistance: number;
}

interface ILoadedAudioConfig extends Omit<IAudioConfig, '3d'> {
    '3d'?: ILoadedSpatialConfig;
}

interface IAudioData {
    audio: Howl;
    config: ILoadedAudioConfig;
    voices: Map<number, IVoice>;
    pausedVoices: Set<number>;
    lastPlayTimestamp: number;
}

type Position3D = [number, number, number];

export class AudioManager implements IAudioManager {
    private readonly loadedAudio: Record<string, IAudioData> = {};
    private masterLimiter: DynamicsCompressorNode | null = null;

    async loadAllAudioFor(
        audioConfig: Record<string, IAudioConfig>,
        onAssetLoaded?: () => void
    ): Promise<void> {
        const clonedConfig = structuredClone(audioConfig);
        Object.values(clonedConfig).forEach(config => this.validateConfig(config));
        await Promise.all(
            Object.values(clonedConfig).map(async config => {
                await this.loadAudio(config);
                onAssetLoaded?.();
            })
        );
        this.connectMasterLimiter();
    }

    play(key: string): IVoice | undefined {
        const audioData = this.getAudioDataByKey(key);
        return this.playInternal(audioData);
    }

    playAs3D(key: string, pixelX: number, pixelY: number): IVoice | undefined {
        const audioData = this.getAudioDataByKey(key);
        const spatialConfig = this.getSpatialConfig(audioData);
        const pos: Position3D = [pixelX, -pixelY, -spatialConfig.refDistance];

        if (!audioData.audio.loop()) {
            const distance = this.calculateDistanceToListener(pos);
            if (distance !== null && distance >= spatialConfig.maxDistanceInPixel) {
                return undefined;
            }
        }

        const voice = this.playInternal(audioData, pos);
        if (!voice) {
            return undefined;
        }

        audioData.audio.pos(pos[0], pos[1], pos[2], voice.id);
        return voice;
    }

    setVoicePosition(voice: IVoice | null | undefined, pixelX: number, pixelY: number): void {
        const audioData = this.getAudioDataByVoice(voice);
        if (!audioData || !voice) {
            return;
        }

        const spatialConfig = this.getSpatialConfig(audioData);
        audioData.audio.pos(pixelX, -pixelY, -spatialConfig.refDistance, voice.id);
    }

    setListenerPosition(pixelX: number, pixelY: number): void {
        Howler.pos(pixelX, -pixelY, 0);
    }

    stop(voice: IVoice | null | undefined): void {
        const audioData = this.getAudioDataByVoice(voice);
        if (!audioData || !voice) {
            return;
        }

        audioData.audio.stop(voice.id);
        this.removeVoiceFromAudioData(audioData, voice.id);
    }

    stopWithFade(voice: IVoice | null | undefined, fadeOutMs: number): void {
        const audioData = this.getAudioDataByVoice(voice);
        if (!audioData || !voice) {
            return;
        }

        this.removeVoiceFromAudioData(audioData, voice.id);

        const audio = audioData.audio;
        const currentVolume = audio.volume(voice.id) as number;
        if (!audio.playing(voice.id) || currentVolume <= 0 || fadeOutMs <= 0) {
            audio.stop(voice.id);
            return;
        }

        const onFade = (): void => {
            audio.off('end', onEnd, voice.id);
            if (audio.playing(voice.id)) {
                audio.stop(voice.id);
            }
        };
        const onEnd = (): void => {
            if (!audio.loop(voice.id)) {
                audio.off('fade', onFade, voice.id);
                audio.off('end', onEnd, voice.id);
                audio.stop(voice.id);
            }
        };

        audio.once('fade', onFade, voice.id);
        audio.on('end', onEnd, voice.id);
        audio.fade(currentVolume, 0, fadeOutMs, voice.id);
    }

    stopAllFor(key: string): void {
        const audioData = this.getAudioDataByKey(key);
        this.stopAllForAudioData(audioData);
    }

    stopAll(): void {
        for (const audioData of Object.values(this.loadedAudio)) {
            this.stopAllForAudioData(audioData);
        }
    }

    pauseAll(): void {
        for (const audioData of Object.values(this.loadedAudio)) {
            for (const voiceId of audioData.voices.keys()) {
                if (audioData.audio.playing(voiceId)) {
                    audioData.audio.pause(voiceId);
                    audioData.pausedVoices.add(voiceId);
                }
            }
        }
    }

    resumeAll(): void {
        for (const audioData of Object.values(this.loadedAudio)) {
            for (const voiceId of audioData.pausedVoices) {
                audioData.audio.play(voiceId);
            }
            audioData.pausedVoices.clear();
        }
    }

    getOldestVoiceFor(key: string): IVoice | undefined {
        const audioData = this.getAudioDataByKey(key);
        return audioData.voices.values().next().value;
    }

    private async loadAudio(config: IAudioConfig): Promise<void> {
        const loadedConfig = config as ILoadedAudioConfig;

        const audio = await new Promise<Howl>((resolve, reject) => {
            const howlConfig: HowlOptions = {
                src: [loadedConfig.filePath],
                preload: false,
                pool: loadedConfig.concurrency.maxInstances,
                loop: loadedConfig.loop,
                volume: loadedConfig.volume
            };

            const spatialConfig = loadedConfig['3d'];
            if (spatialConfig) {
                spatialConfig.refDistance = spatialConfig.maxDistanceInPixel * 0.2;
                howlConfig.panningModel = 'equalpower';
                howlConfig.distanceModel = 'linear';
                howlConfig.refDistance = spatialConfig.refDistance;
                howlConfig.maxDistance = spatialConfig.maxDistanceInPixel;
                howlConfig.rolloffFactor = 1;
            }

            const howl = new Howl(howlConfig);
            howl.once('load', () => resolve(howl));
            howl.once('loaderror', (_id, error) =>
                reject(new Error(`Failed to load audio "${loadedConfig.key}" (${loadedConfig.filePath}): ${error}`))
            );
            howl.load();
        });

        const audioData: IAudioData = {
            audio,
            config: loadedConfig,
            voices: new Map<number, IVoice>(),
            pausedVoices: new Set<number>(),
            lastPlayTimestamp: -Infinity
        };
        this.loadedAudio[loadedConfig.key] = audioData;

        audio.on('end', id => {
            if (!audio.loop(id)) {
                this.removeVoiceFromAudioData(audioData, id);
            }
        });
        audio.on('stop', id => this.removeVoiceFromAudioData(audioData, id));
        audio.on('playerror', id => this.removeVoiceFromAudioData(audioData, id));
    }

    private playInternal(audioData: IAudioData, newPos: Position3D | null = null): IVoice | undefined {
        if (this.isOnCooldown(audioData)) {
            return undefined;
        }

        const { maxInstances, onLimit } = audioData.config.concurrency;

        if (audioData.voices.size >= maxInstances) {
            this.resolveConcurrencyLimit(audioData, onLimit, newPos);
        }

        if (audioData.voices.size < maxInstances) {
            const voiceId = audioData.audio.play();
            this.applyPitchJitter(audioData, voiceId);
            const voice: IVoice = { id: voiceId, key: audioData.config.key };
            audioData.voices.set(voiceId, voice);
            audioData.lastPlayTimestamp = performance.now();
            return voice;
        }

        return undefined;
    }

    private resolveConcurrencyLimit(audioData: IAudioData, onLimit: OnLimitPolicy, newPos: Position3D | null): void {
        if (onLimit === onLimitPolicies.replaceOldest) {
            const oldestVoice = audioData.voices.values().next().value;
            if (oldestVoice) {
                this.stop(oldestVoice);
            }
        } else if (onLimit === onLimitPolicies.replaceQuietest) {
            const newDistance = this.calculateDistanceToListener(newPos) ?? 0;
            let quietestVoice: IVoice | null = null;
            let maxDistance = -Infinity;

            for (const voice of audioData.voices.values()) {
                const voicePos = this.getVoicePosition(audioData, voice.id);
                const voiceDistance = this.calculateDistanceToListener(voicePos) ?? 0;
                if (voiceDistance > maxDistance) {
                    maxDistance = voiceDistance;
                    quietestVoice = voice;
                }
            }

            if (quietestVoice && newDistance <= maxDistance) {
                this.stop(quietestVoice);
            }
        }
    }

    private getVoicePosition(audioData: IAudioData, voiceId: number): Position3D | null {
        const pos = (
            audioData.audio.pos as (
                x: number | null,
                y: number | null,
                z: number | null,
                id?: number
            ) => unknown
        )(null, null, null, voiceId);

        return Array.isArray(pos) && pos.length === 3 ? (pos as Position3D) : null;
    }

    private calculateDistanceToListener(pos: Position3D | null): number | null {
        const listenerPos = Howler.pos();
        if (!Array.isArray(listenerPos) || !pos) {
            return null;
        }

        return Math.hypot(pos[0] - listenerPos[0], pos[1] - listenerPos[1], pos[2] - listenerPos[2]);
    }

    private getAudioDataByKey(key: string): IAudioData {
        const audioData = this.loadedAudio[key];
        if (!audioData) {
            throw new Error(`Audio not found: ${key}`);
        }
        return audioData;
    }

    private getAudioDataByVoice(voice: IVoice | null | undefined): IAudioData | null {
        if (!voice) {
            return null;
        }
        const audioData = this.getAudioDataByKey(voice.key);
        if (!audioData.voices.has(voice.id)) {
            return null;
        }
        return audioData;
    }

    private getSpatialConfig(audioData: IAudioData): ILoadedSpatialConfig {
        const spatialConfig = audioData.config['3d'];
        if (!spatialConfig) {
            throw new Error(`Audio is not configured for 3D: ${audioData.config.key}`);
        }
        return spatialConfig;
    }

    private stopAllForAudioData(audioData: IAudioData): void {
        audioData.audio.stop();
        audioData.voices.clear();
        audioData.pausedVoices.clear();
    }

    private removeVoiceFromAudioData(audioData: IAudioData, voiceId: number): void {
        audioData.voices.delete(voiceId);
        audioData.pausedVoices.delete(voiceId);
    }

    private isOnCooldown(audioData: IAudioData): boolean {
        return performance.now() < audioData.lastPlayTimestamp + audioData.config.concurrency.cooldownInMs;
    }

    private applyPitchJitter(audioData: IAudioData, voiceId: number): void {
        const pitchJitter = audioData.config.pitchJitter;
        if (pitchJitter <= 0) {
            return;
        }

        const offset = (Math.random() * 2 - 1) * pitchJitter;
        const rate = Math.max(0.5, Math.min(4, 1 + offset));
        audioData.audio.rate(rate, voiceId);
    }

    private validateConfig(config: IAudioConfig): void {
        if (config?.key == null) {
            throw new Error('Audio config and its "key" are required');
        }

        const requiredFields = [
            'filePath',
            'volume',
            'loop',
            'pitchJitter',
            'concurrency.maxInstances',
            'concurrency.onLimit',
            'concurrency.cooldownInMs'
        ];
        if (config['3d'] != null) {
            requiredFields.push('3d.maxDistanceInPixel');
        }

        for (const path of requiredFields) {
            const value = path
                .split('.')
                .reduce<unknown>((obj, prop) => (obj as Record<string, unknown> | undefined)?.[prop], config);
            if (value == null) {
                throw new Error(`Audio config "${config.key}": "${path}" is required`);
            }
        }
    }

    private createMasterLimiter(): DynamicsCompressorNode {
        const limiter = Howler.ctx.createDynamicsCompressor();
        limiter.threshold.value = -3;
        limiter.knee.value = 6;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.15;
        return limiter;
    }

    private connectMasterLimiter(): void {
        if (!Howler.ctx || !Howler.masterGain) {
            return;
        }
        if (this.masterLimiter && this.masterLimiter.context === Howler.ctx) {
            return;
        }

        this.masterLimiter = this.createMasterLimiter();
        Howler.masterGain.disconnect();
        Howler.masterGain.connect(this.masterLimiter);
        this.masterLimiter.connect(Howler.ctx.destination);
    }
}
