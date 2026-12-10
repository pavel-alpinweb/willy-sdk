import { UPDATE_PRIORITY, type Texture, type Ticker } from 'pixi.js';
import {
    AnimationState,
    EventObject,
    PixiArmatureDisplay,
    PixiFactory,
} from 'pixi-dragonbones-runtime';

export interface AnimationConfig {
    name: string;
    speed: number;
    playTimes: number;
}

export interface DragonBonesRawAssets {
    skeData: string | object;
    texData: string | object;
    texImage: Texture;
}

export interface IAnimationManager {
    init(ticker: Ticker): void;
    registerAssets(assets: DragonBonesRawAssets, dataName: string): void;
    createArmature(armatureName: string, dataName?: string): PixiArmatureDisplay;
    play(display: PixiArmatureDisplay, config: AnimationConfig): AnimationState | null;
    playOnce(
        display: PixiArmatureDisplay,
        config: AnimationConfig,
        onComplete?: () => void,
    ): () => void;
    destroyArmature(display: PixiArmatureDisplay): void;
    pause(): void;
    resume(): void;
    destroy(): void;
}

export class AnimationManager implements IAnimationManager {
    private ticker: Ticker | null = null;
    private tickerCallback: ((ticker: Ticker) => void) | null = null;
    private isPaused: boolean = false;
    private readonly activeArmatures = new Set<PixiArmatureDisplay>();

    constructor() {
        PixiFactory.useSharedTicker = false;
    }

    public init(ticker: Ticker): void {
        if (this.ticker) {
            return;
        }

        this.ticker = ticker;
        this.tickerCallback = (t: Ticker) => {
            if (!this.isPaused) {
                PixiFactory.advanceTime(t.deltaMS / 1000);
            }
        };

        this.ticker.add(this.tickerCallback, null, UPDATE_PRIORITY.NORMAL - 1);
    }

    public registerAssets(assets: DragonBonesRawAssets, dataName: string): void {
        const factory = PixiFactory.factory;

        if (!factory.getDragonBonesData(dataName)) {
            factory.parseDragonBonesData(assets.skeData, dataName);
        }

        if (!factory.getTextureAtlasData(dataName)) {
            factory.parseTextureAtlasData(assets.texData, assets.texImage, dataName);
        }
    }

    public createArmature(armatureName: string, dataName?: string): PixiArmatureDisplay {
        const factory = PixiFactory.factory;
        const display = factory.buildArmatureDisplay(armatureName, dataName);

        if (!display) {
            throw new Error(
                `[AnimationManager] Failed to build armature display for "${armatureName}" (dataName: "${dataName ?? 'default'}").`,
            );
        }

        this.activeArmatures.add(display);
        return display;
    }

    public play(display: PixiArmatureDisplay, config: AnimationConfig): AnimationState | null {
        if (!display || !display.animation) {
            console.warn('[AnimationManager] Unable to play animation: display or animation controller is missing.');
            return null;
        }

        if (!config || !config.name) {
            console.warn('[AnimationManager] Invalid animation configuration provided:', config);
            return null;
        }

        const animState = display.animation.play(config.name, config.playTimes);

        if (animState) {
            if (typeof config.speed === 'number' && config.speed > 0) {
                animState.timeScale = config.speed;
            }
        } else {
            console.warn(`[AnimationManager] Animation "${config.name}" could not be started on armature.`);
        }

        return animState;
    }

    public playOnce(
        display: PixiArmatureDisplay,
        config: AnimationConfig,
        onComplete?: () => void,
    ): () => void {
        let isCancelled = false;
        let isCompleted = false;

        const playConfig: AnimationConfig = {
            ...config,
            playTimes: 1,
        };

        const animState = this.play(display, playConfig);

        if (!animState) {
            return () => {
                isCancelled = true;
            };
        }

        const eventDispatcher = display.armature?.eventDispatcher;

        const triggerComplete = (): void => {
            if (isCancelled || isCompleted) return;
            isCompleted = true;
            cleanup();
            onComplete?.();
        };

        let handleEvent: ((event: EventObject) => void) | null = (event: EventObject): void => {
            if (event.animationState === animState || event.animationState?.name === config.name) {
                triggerComplete();
            }
        };

        const dispatcher = eventDispatcher ?? display;

        if (dispatcher && typeof dispatcher.addDBEventListener === 'function') {
            dispatcher.addDBEventListener(EventObject.COMPLETE, handleEvent, dispatcher);
        }

        const cleanup = (): void => {
            if (dispatcher && handleEvent && typeof dispatcher.removeDBEventListener === 'function') {
                dispatcher.removeDBEventListener(EventObject.COMPLETE, handleEvent, dispatcher);
                handleEvent = null;
            }
        };

        return () => {
            if (isCancelled || isCompleted) return;
            isCancelled = true;
            cleanup();
        };
    }

    public destroyArmature(display: PixiArmatureDisplay): void {
        this.activeArmatures.delete(display);

        display.removeAllListeners();

        if (display.parent) {
            display.parent.removeChild(display);
        }

        if (typeof display.dispose === 'function') {
            display.dispose();
        }

        if (!display.destroyed) {
            display.destroy();
        }
    }

    public pause(): void {
        this.isPaused = true;
    }

    public resume(): void {
        this.isPaused = false;
    }

    public destroy(): void {
        this.pause();

        if (this.ticker && this.tickerCallback) {
            this.ticker.remove(this.tickerCallback);
            this.tickerCallback = null;
            this.ticker = null;
        }

        for (const display of Array.from(this.activeArmatures)) {
            this.destroyArmature(display);
        }
        this.activeArmatures.clear();
    }
}
