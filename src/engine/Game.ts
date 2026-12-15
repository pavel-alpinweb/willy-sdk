import {
    Application,
    Assets,
    Graphics,
    UPDATE_PRIORITY,
    type AssetParser,
    type ContainerChild,
    type FederatedPointerEvent,
    type FederatedWheelEvent,
    type PointData,
    type Sprite,
    type Texture,
    type UnresolvedAsset,
} from 'pixi.js';
import { PixiArmatureDisplay } from 'pixi-dragonbones-runtime';
import { PoolManager, type IPoolManager } from '@/engine/UnorderedPool.ts';
import { TiledParser, type ITiledParser } from '@/engine/TiledParser.ts';
import { LightManager, type ILightManager, type ILightManagerConfig } from '@/engine/LightManager.ts';
import { CollisionManager, type IColliderBody, type ICollisionManager } from '@/engine/CollisionManager.ts';
import { AudioManager, type IAudioConfig, type IAudioManager } from '@/engine/Audio.ts';
import { SceneManager, type ISceneManager } from '@/engine/SceneManager.ts';
import { SceneGraph, type ISceneGraph } from '@/engine/SceneGraph.ts';
import { AnimationManager, type IAnimationManager } from '@/engine/AnimationManager.ts';
import { TweenManager, type ITweenManager } from '@/engine/TweenManager.ts';
import type { ItemEffectsConfig } from '@/compositions/ItemEffects.composition.ts';
import { ParticlesManager, type IParticlesManager, type ParticleEffectsConfig } from '@/engine/ParticlesManager.ts';
import { AnimatedCamera, Camera, type IAnimatedCamera, type ICameraConfig } from '@/engine/Camera.ts';
import { EventManager, InputEvents, type IEventManager, type PointerInputEvent } from '@/engine/events.ts';
import { Calendar, type ICalendar, type ICalendarConfig } from '@/engine/Calendar.ts';
import type { IBorder } from '@/engine/Border.ts';
import type { ISizeUnitsConverterConfig } from '@/engine/SizeUnitsConverter.ts';
import type { IScene3DManager } from '@/engine/Scene3DManager.ts';
import type { IParticles3DManager, Particle3DEffectsConfig } from '@/engine/Particles3DManager.ts';

export interface IAssetConfig {
    key: string;
    filePath: string;
}

export interface IDragonBonesAssetConfig {
    dataName: string;
    armatureName: string;
    ske: string;
    texJson: string;
    texPng: string;
}

export interface IInventoryItemConfig {
    name: string;
    maxStackSize: number;
    calories?: number;
    displayWidth: number;
    displayHeight: number;
    icon: string;
    tooltip: Record<string, string>;
}

export interface IInventoryConfig {
    maxSize: number;
    items: Record<string, IInventoryItemConfig>;
}

export interface IPlayerCaloriesConfig {
    maxCalories: number;
    startCalories: number;
    calorieBurnRateInSec: number;
}

export interface IPlayerConfig {
    armature: string;
    scale: number;
    speed: number;
    bodyWidth: number;
    bodyHeight: number;
    anchorX: number;
    anchorY: number;
    animations: Record<string, { name: string; speed?: number; playTimes?: number }>;
    calories: IPlayerCaloriesConfig;
}

export interface IGameConfig {
    enable3D?: boolean;
    background?: string;
    audio?: Record<string, IAudioConfig>;
    camera?: ICameraConfig;
    time?: ICalendarConfig & ILightManagerConfig['time'];
    img: Record<string, IAssetConfig>;
    shaders?: ILightManagerConfig['shaders'] & Record<string, IAssetConfig>;
    tiledMaps?: Record<string, IAssetConfig>;
    models3d?: Record<string, IAssetConfig>;
    dragonBones?: Record<string, IDragonBonesAssetConfig>;
    particles?: { effects: ParticleEffectsConfig };
    particles3d?: { effects: Particle3DEffectsConfig };
    inventory: IInventoryConfig;
    itemEffects?: ItemEffectsConfig;
    player: IPlayerConfig;
    mainScene?: {
        sizeUnitsConverter: ISizeUnitsConverterConfig;
    };
    [key: string]: unknown;
}

export interface IGameView {
    domContainer: HTMLElement | null;
    sceneGraph: ISceneGraph | null;
    debugPhysicsGraphics: Graphics | null;
}

export interface GameInitOptions {
    container: HTMLElement;
    canvas: HTMLCanvasElement;
    config: IGameConfig;
    signal?: AbortSignal;
    onProgress?: (progress: number) => void;
}

export type ReleasableDisplay = (ContainerChild & { stop?: () => void }) | PixiArmatureDisplay;

export interface IReleasableGameObject {
    type?: string;
    display?: ReleasableDisplay | null;
    lightPoint?: Sprite | null;
    body?: IColliderBody<unknown> | null;
}

export interface IGame {
    readonly app: Application | null;
    readonly config: IGameConfig | null;
    readonly poolManager: IPoolManager;
    readonly tiledParser: ITiledParser;
    readonly lightManager: ILightManager | null;
    readonly collisionManager: ICollisionManager;
    readonly audioManager: IAudioManager;
    readonly sceneManager: ISceneManager | null;
    readonly scene3DManager: IScene3DManager | null;
    readonly animationManager: IAnimationManager;
    readonly tweenManager: ITweenManager;
    readonly particlesManager: IParticlesManager;
    readonly particles3DManager: IParticles3DManager | null;
    readonly camera: IAnimatedCamera | null;
    readonly calendar: ICalendar | null;
    readonly eventManager: IEventManager<string>;
    readonly view: IGameView;

    init(options: GameInitOptions): Promise<void>;
    resize(width: number, height: number): void;
    pause(): void;
    resume(): void;
    stop(): void;
    reset(): void;
    destroy(): void;
    updateCamera(border: IBorder, deltaMS?: number): void;
    debugDrawAllPhysicsBodies(border: IBorder): void;
    releaseObj(obj: IReleasableGameObject): void;
}

export class Game implements IGame {
    #initialized: boolean = false;
    #destroyed: boolean = false;

    public config: IGameConfig | null = null;
    public readonly poolManager: IPoolManager;
    public readonly tiledParser: ITiledParser;
    public lightManager: ILightManager | null = null;
    public readonly collisionManager: ICollisionManager;
    public readonly audioManager: IAudioManager;
    public sceneManager: ISceneManager | null = null;
    public scene3DManager: IScene3DManager | null = null;
    public readonly animationManager: IAnimationManager;
    public readonly tweenManager: ITweenManager;
    public readonly particlesManager: IParticlesManager;
    public particles3DManager: IParticles3DManager | null = null;
    public camera: IAnimatedCamera | null = null;
    public calendar: ICalendar | null = null;
    public readonly eventManager: IEventManager<string>;
    public readonly view: IGameView;
    public app: Application | null = null;

    #keydownListener: ((event: KeyboardEvent) => void) | null = null;
    #keyupListener: ((event: KeyboardEvent) => void) | null = null;
    #pointerTapListener: ((event: FederatedPointerEvent) => void) | null = null;
    #pointerDownListener: ((event: FederatedPointerEvent) => void) | null = null;
    #pointerUpListener: ((event: FederatedPointerEvent) => void) | null = null;
    #pointerMoveListener: ((event: FederatedPointerEvent) => void) | null = null;
    #wheelListener: ((event: FederatedWheelEvent) => void) | null = null;
    #heldPointerPosition: PointData | null = null;
    #pointerHoldTickerCallback: (() => void) | null = null;

    constructor() {
        this.poolManager = new PoolManager();
        this.tiledParser = new TiledParser();
        this.collisionManager = new CollisionManager();
        this.audioManager = new AudioManager();
        this.animationManager = new AnimationManager();
        this.tweenManager = new TweenManager();
        this.particlesManager = new ParticlesManager();
        this.eventManager = new EventManager<string>();

        this.view = {
            domContainer: null,
            sceneGraph: null,
            debugPhysicsGraphics: null,
        };
    }

    public async init(options: GameInitOptions): Promise<void> {
        if (this.#initialized) {
            throw new Error('Game already initialized.');
        }
        if (this.#destroyed || options.signal?.aborted) {
            return;
        }

        const { container, canvas, config, signal, onProgress } = options;
        // The 3D package must register its backend before Pixi starts the renderer.
        const needs3D = config.enable3D || config.particles3d || Object.keys(config.models3d ?? {}).length > 0;
        const modules3D = needs3D ? await Promise.all([
            import('@/engine/Scene3DManager.ts'),
            import('@/engine/Particles3DManager.ts'),
        ]) : null;
        if (this.#destroyed || signal?.aborted) return;

        this.view.domContainer = container;
        this.config = config;

        if (config.time) {
            this.calendar = new Calendar(config.time);
        }

        const initialWidth = Math.max(container.clientWidth || 1, 1);
        const initialHeight = Math.max(container.clientHeight || 1, 1);

        const app = new Application();
        await app.init({
            canvas,
            width: initialWidth,
            height: initialHeight,
            background: config.background ?? '#1099BB',
            preference: 'webgl',
            antialias: true,
            autoDensity: true,
            resolution: window.devicePixelRatio || 1,
        });

        if (this.#destroyed || signal?.aborted) {
            app.destroy({ removeView: false }, { children: true });
            return;
        }

        this.app = app;

        await this.#loadAllAssets(config, signal, onProgress);

        if (this.#destroyed || signal?.aborted) {
            app.destroy({ removeView: false }, { children: true });
            return;
        }

        this.sceneManager = new SceneManager(app.ticker);

        this.particlesManager.init(config.particles?.effects);

        const sceneGraph = this.#createSceneGraph();
        if (modules3D) {
            const [{ Scene3DManager }, { Particles3DManager }] = modules3D;
            const modelKeys = Object.values(config.models3d ?? {}).map(({ key }) => key);
            this.scene3DManager = new Scene3DManager(sceneGraph.stage, sceneGraph.overlayLayer, modelKeys);
            const particles = new Particles3DManager();
            particles.init(config.particles3d?.effects);
            this.particles3DManager = particles;
            // После обновления сцены, перед отрисовкой Pixi с приоритетом LOW.
            app.ticker.add(particles.updateParticles, particles, UPDATE_PRIORITY.LOW + 1);
        }

        if (config.camera) {
            const baseCamera = new Camera(initialWidth, initialHeight, config.camera);
            this.camera = new AnimatedCamera(baseCamera, this.tweenManager, config.camera);
            this.eventManager.registerInbox('Camera', 'scaleWorld');
        }

        if (config.time && config.shaders && config.img?.pointLightTexture) {
            this.lightManager = new LightManager(
                initialWidth,
                initialHeight,
                0.5,
                sceneGraph.gameObjects,
                {
                    time: config.time,
                    shaders: config.shaders,
                    img: { pointLightTexture: config.img.pointLightTexture },
                },
            );
        }

        this.#subscribeOnEvents();
        this.#initialized = true;
    }

    public resize(width: number, height: number): void {
        if (!this.#initialized || this.#destroyed || !this.app?.renderer) {
            return;
        }

        const safeWidth = Math.max(Math.floor(width), 1);
        const safeHeight = Math.max(Math.floor(height), 1);

        this.app.renderer.resize(safeWidth, safeHeight);
        this.camera?.resize(safeWidth, safeHeight);
        this.lightManager?.resizePointLightingTexture(safeWidth, safeHeight);

        if (!this.app.ticker.started) {
            this.app.render();
        }
    }

    public pause(): void {
        this.sceneManager?.pauseCurrentScene();
        this.audioManager.pauseAll();
    }

    public resume(): void {
        this.audioManager.resumeAll();
        this.sceneManager?.resumeCurrentScene();
    }

    public stop(): void {
        this.sceneManager?.stopCurrentScene();
        this.audioManager.stopAll();
    }

    public reset(): void {
        if (!this.#initialized || this.#destroyed) return;

        this.#heldPointerPosition = null;
        this.stop();
        this.camera?.resetEffects();
        this.tweenManager.clear();
        this.animationManager.destroy();
        this.particlesManager.destroy();
        this.particlesManager.init(this.config?.particles?.effects);

        if (this.particles3DManager) {
            this.particles3DManager.destroy();
            this.particles3DManager.init(this.config?.particles3d?.effects);
        }
        this.scene3DManager?.clear();

        this.collisionManager.unregisterAllBodies();
        this.collisionManager.unregisterAllHandlers();
        this.poolManager.clear();
        this.lightManager?.disableAmbientLighting();
        this.view.sceneGraph?.clear();
        this.view.debugPhysicsGraphics?.clear();
        this.calendar?.reset();
        this.eventManager.clearAll();

        if (this.config?.camera && this.app?.renderer) {
            const baseCamera = new Camera(this.app.renderer.width, this.app.renderer.height, this.config.camera);
            this.camera = new AnimatedCamera(baseCamera, this.tweenManager, this.config.camera);
            this.eventManager.registerInbox('Camera', 'scaleWorld');
        }
    }

    public destroy(): void {
        if (this.#destroyed) {
            return;
        }
        this.#destroyed = true;

        this.#unsubscribeFromEvents();

        if (this.sceneManager) {
            this.sceneManager.destroy();
            this.sceneManager = null;
        }

        if (this.particles3DManager) {
            this.app?.ticker.remove(this.particles3DManager.updateParticles, this.particles3DManager);
            this.particles3DManager.destroy();
            this.particles3DManager = null;
        }
        this.scene3DManager?.destroy();
        this.scene3DManager = null;

        this.camera?.resetEffects();
        this.tweenManager.destroy();
        this.animationManager.destroy();
        this.particlesManager.destroy();
        this.audioManager.stopAll();
        this.collisionManager.unregisterAllBodies();
        this.collisionManager.unregisterAllHandlers();
        this.eventManager.clearAll();

        this.lightManager = null;
        this.camera = null;
        this.calendar = null;

        if (this.app) {
            this.app.destroy({ removeView: false }, { children: true });
            this.app = null;
        }

        this.view.domContainer = null;
        this.view.sceneGraph = null;
        this.view.debugPhysicsGraphics = null;
    }

    public updateCamera(border: IBorder, deltaMS: number = 0): void {
        if (!this.camera || !this.view.sceneGraph || !this.lightManager) throw new Error('Game is not initialized.');

        const scaleEvent = this.eventManager.pullEvent<FederatedWheelEvent>('Camera', 'scaleWorld');
        if (scaleEvent) this.camera.scaleBy(scaleEvent.deltaY > 0 ? -0.1 : 0.1);

        this.camera.update(deltaMS);
        this.view.sceneGraph.applyCameraTransform(this.camera, border);
        this.lightManager.updateLightPointContainerTransform(this.camera, border);
    }

    public debugDrawAllPhysicsBodies(border: IBorder): void {
        const debugPhysicsGraphics = this.view.debugPhysicsGraphics;
        if (!debugPhysicsGraphics) {
            throw new Error('Game is not initialized.');
        }

        debugPhysicsGraphics.clear().setStrokeStyle({ width: 2, color: 0x00ff00 });

        this.collisionManager.forEachRegisteredBody((body) => {
            const width = this.collisionManager.getWidth(body);
            const height = this.collisionManager.getHeight(body);

            if (body.circleRadius && body.circleRadius > 0) {
                const centerX = body.bounds.min.x + width / 2;
                const centerY = body.bounds.min.y + height / 2;
                const x = border.localPixelXFromGlobalPixelX(centerX);
                const y = border.localPixelYFromGlobalPixelY(centerY);
                debugPhysicsGraphics.circle(x, y, body.circleRadius).stroke();
            } else {
                const x = border.localPixelXFromGlobalPixelX(body.bounds.min.x);
                const y = border.localPixelYFromGlobalPixelY(body.bounds.min.y);
                debugPhysicsGraphics.rect(x, y, width, height).stroke();
            }
        });
    }

    public releaseObj(obj: IReleasableGameObject): void {
        this.tweenManager.kill(obj);
        if (obj.display) {
            this.tweenManager.kill(obj.display);
            this.tweenManager.kill(obj.display.scale);
            this.tweenManager.kill(obj.display.position);
        }
        if (obj.lightPoint) this.tweenManager.kill(obj.lightPoint);
        if (obj.display instanceof PixiArmatureDisplay) {
            this.animationManager.destroyArmature(obj.display);
        } else if (obj.display) {
            obj.display.removeFromParent();
            obj.display.stop?.();
        }

        this.lightManager?.unregisterLightPointSprite(obj.lightPoint);

        if (obj.body) {
            this.collisionManager.unregisterBody(obj.body);
        }

        if (obj.type) {
            this.poolManager.release(obj.type, obj);
        }
    }


    #resolvePath(filePath: string): string {
        const cleanPath = filePath.startsWith('/') ? filePath.slice(1) : filePath;
        return `${import.meta.env.BASE_URL}${cleanPath}`;
    }

    async #loadAllAssets(config: IGameConfig, signal?: AbortSignal, onProgress?: (progress: number) => void): Promise<void> {
        const assetDescriptors = this.#buildPixiAssetDescriptors(config);
        const pixiCount = assetDescriptors.length;

        const audioConfig = this.#buildAudioConfig(config.audio);
        const audioCount = Object.keys(audioConfig).length;

        const dbEntries = Object.entries(config.dragonBones ?? {});
        // Каждый DragonBones ассет состоит из 3 ресурсов: ske, texJson, texPng
        const dragonBonesSubAssetsCount = dbEntries.length * 3;

        const totalAssets = pixiCount + audioCount + dragonBonesSubAssetsCount;

        if (totalAssets === 0) {
            if (!this.#destroyed && !signal?.aborted) {
                onProgress?.(1);
            }
            return;
        }

        let loadedPixiProgress = 0;
        let loadedAudioCount = 0;
        let loadedDragonBonesCount = 0;
        let lastReportedProgress = 0;

        const notifyProgress = () => {
            if (this.#destroyed || signal?.aborted) return;
            const currentLoaded =
                loadedPixiProgress * pixiCount +
                loadedAudioCount +
                loadedDragonBonesCount;

            const calculatedProgress = Math.min(1, Math.max(0, currentLoaded / totalAssets));
            if (calculatedProgress > lastReportedProgress) {
                lastReportedProgress = calculatedProgress;
                onProgress?.(lastReportedProgress);
            }
        };

        notifyProgress();

        const pixiPromise = pixiCount > 0
            ? Assets.load(assetDescriptors, (progressRatio) => {
                loadedPixiProgress = progressRatio;
                notifyProgress();
            }).then(() => {
                loadedPixiProgress = 1;
                notifyProgress();
            })
            : Promise.resolve();

        const audioPromise = audioCount > 0
            ? this.audioManager.loadAllAudioFor(audioConfig, () => {
                loadedAudioCount++;
                notifyProgress();
            })
            : Promise.resolve();

        const dragonBonesPromises = dbEntries.map(async ([, dbConfig]) => {
            const skePromise = Assets.load<string | object>(this.#resolvePath(dbConfig.ske)).then((res) => {
                loadedDragonBonesCount++;
                notifyProgress();
                return res;
            });
            const texJsonPromise = Assets.load<string | object>(this.#resolvePath(dbConfig.texJson)).then((res) => {
                loadedDragonBonesCount++;
                notifyProgress();
                return res;
            });
            const texPngPromise = Assets.load<Texture>(this.#resolvePath(dbConfig.texPng)).then((res) => {
                loadedDragonBonesCount++;
                notifyProgress();
                return res;
            });

            const [skeData, texData, texImage] = await Promise.all([
                skePromise,
                texJsonPromise,
                texPngPromise,
            ]);

            this.animationManager.registerAssets(
                { skeData, texData, texImage },
                dbConfig.dataName,
            );
        });

        await Promise.all([pixiPromise, audioPromise, ...dragonBonesPromises]);

        if (!this.#destroyed && !signal?.aborted) {
            lastReportedProgress = 1;
            onProgress?.(1);
        }
    }

    #buildAudioConfig(audioConfig?: Record<string, IAudioConfig>): Record<string, IAudioConfig> {
        if (!audioConfig) return {};
        const result: Record<string, IAudioConfig> = {};
        for (const [key, item] of Object.entries(audioConfig)) {
            result[key] = {
                ...item,
                filePath: this.#resolvePath(item.filePath),
            };
        }
        return result;
    }

    #buildPixiAssetDescriptors(config: IGameConfig): UnresolvedAsset[] {
        const groups: {
            groupName: string;
            items?: Record<string, IAssetConfig>;
            parser?: AssetParser;
        }[] = [
            { groupName: 'img', items: config.img },
            { groupName: 'shaders', items: config.shaders, parser: 'text' },
            { groupName: 'tiledMaps', items: config.tiledMaps },
            { groupName: 'models3d', items: config.models3d },
        ];

        const seenKeys = new Set<string>();
        const descriptors: UnresolvedAsset[] = [];

        for (const { groupName, items, parser } of groups) {
            if (!items) continue;
            for (const [assetName, item] of Object.entries(items)) {
                if (typeof item?.key !== 'string' || item.key.trim() === '') {
                    throw new Error(`Asset config "${groupName}.${assetName}": non-empty "key" is required`);
                }
                if (typeof item?.filePath !== 'string' || item.filePath.trim() === '') {
                    throw new Error(`Asset config "${groupName}.${assetName}": non-empty "filePath" is required`);
                }
                if (seenKeys.has(item.key)) {
                    throw new Error(`Duplicate asset key "${item.key}" in "${groupName}.${assetName}"`);
                }

                seenKeys.add(item.key);
                const resolvedSrc = this.#resolvePath(item.filePath);
                descriptors.push(
                    parser
                        ? { alias: item.key, src: resolvedSrc, parser }
                        : { alias: item.key, src: resolvedSrc },
                );
            }
        }

        return descriptors;
    }

    #createSceneGraph(): ISceneGraph {
        if (!this.app) {
            throw new Error('Application must be initialized before creating scene graph.');
        }

        const sceneGraph = new SceneGraph();
        const debugPhysicsGraphics = new Graphics();

        sceneGraph.addWorldDebugGraphics(debugPhysicsGraphics);
        this.app.stage.addChild(sceneGraph.stage);

        this.view.sceneGraph = sceneGraph;
        this.view.debugPhysicsGraphics = debugPhysicsGraphics;

        return sceneGraph;
    }

    #subscribeOnEvents(): void {
        const gameObjects = this.view.sceneGraph?.gameObjects;
        if (!gameObjects) {
            throw new Error('Game UI is not prepared.');
        }

        this.#keydownListener = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' && this.sceneManager?.isCurrentSceneRunning()) {
                this.eventManager.pushEvent(event.code, event);
            }
        };

        this.#keyupListener = (event: KeyboardEvent) => {
            this.eventManager.clearEventForAll(event.code);
        };

        document.addEventListener('keydown', this.#keydownListener);
        document.addEventListener('keyup', this.#keyupListener);

        gameObjects.eventMode = 'static';

        this.#pointerTapListener = (event: FederatedPointerEvent) => {
            if (this.sceneManager?.isCurrentSceneRunning()) {
                // Pixi recycles the pointer event before the scene reads its inbox.
                this.eventManager.pushEvent<PointerInputEvent>(
                    InputEvents.PointerTap,
                    { global: event.global.clone() },
                );
            }
        };
        this.#pointerDownListener = (event: FederatedPointerEvent) => {
            if (event.button === 0) {
                this.#heldPointerPosition = event.global.clone();
            }
            if (this.sceneManager?.isCurrentSceneRunning()) {
                this.eventManager.pushEvent<PointerInputEvent>(
                    InputEvents.PointerDown,
                    { global: event.global.clone() },
                );
            }
        };
        this.#pointerUpListener = (event: FederatedPointerEvent) => {
            if (event.button === 0) {
                this.#heldPointerPosition = null;
                this.eventManager.clearEventForAll(InputEvents.PointerHold);
            }
            if (this.sceneManager?.isCurrentSceneRunning()) {
                this.eventManager.pushEvent<PointerInputEvent>(
                    InputEvents.PointerUp,
                    { global: event.global.clone() },
                );
            }
        };
        this.#pointerMoveListener = (event: FederatedPointerEvent) => {
            if (this.#heldPointerPosition) {
                if ((event.buttons & 1) === 0) {
                    this.#heldPointerPosition = null;
                    this.eventManager.clearEventForAll(InputEvents.PointerHold);
                } else {
                    this.#heldPointerPosition = event.global.clone();
                }
            }
            if (this.sceneManager?.isCurrentSceneRunning()) {
                this.eventManager.pushEvent<PointerInputEvent>(
                    InputEvents.PointerMove,
                    { global: event.global.clone() },
                );
            }
        };
        this.#wheelListener = (event: FederatedWheelEvent) => {
            if (this.sceneManager?.isCurrentSceneRunning()) {
                this.eventManager.pushEvent('scaleWorld', event);
            }
        };
        this.#pointerHoldTickerCallback = () => {
            if (this.#heldPointerPosition && this.sceneManager?.isCurrentSceneRunning()) {
                this.eventManager.pushEvent<PointerInputEvent>(
                    InputEvents.PointerHold,
                    { global: { x: this.#heldPointerPosition.x, y: this.#heldPointerPosition.y } },
                );
            }
        };

        gameObjects.on('pointertap', this.#pointerTapListener);
        gameObjects.on('pointerdown', this.#pointerDownListener);
        gameObjects.on('pointerup', this.#pointerUpListener);
        gameObjects.on('pointerupoutside', this.#pointerUpListener);
        gameObjects.on('pointercancel', this.#pointerUpListener);
        gameObjects.on('pointermove', this.#pointerMoveListener);
        gameObjects.on('wheel', this.#wheelListener);
        this.app?.ticker.add(this.#pointerHoldTickerCallback, null, UPDATE_PRIORITY.HIGH);
    }

    #unsubscribeFromEvents(): void {
        this.#heldPointerPosition = null;
        if (this.#pointerHoldTickerCallback) {
            this.app?.ticker.remove(this.#pointerHoldTickerCallback);
            this.#pointerHoldTickerCallback = null;
        }
        if (this.#keydownListener) {
            document.removeEventListener('keydown', this.#keydownListener);
            this.#keydownListener = null;
        }
        if (this.#keyupListener) {
            document.removeEventListener('keyup', this.#keyupListener);
            this.#keyupListener = null;
        }

        const gameObjects = this.view.sceneGraph?.gameObjects;
        if (gameObjects) {
            if (this.#pointerTapListener) {
                gameObjects.off('pointertap', this.#pointerTapListener);
                this.#pointerTapListener = null;
            }
            if (this.#pointerDownListener) {
                gameObjects.off('pointerdown', this.#pointerDownListener);
                this.#pointerDownListener = null;
            }
            if (this.#pointerUpListener) {
                gameObjects.off('pointerup', this.#pointerUpListener);
                gameObjects.off('pointerupoutside', this.#pointerUpListener);
                gameObjects.off('pointercancel', this.#pointerUpListener);
                this.#pointerUpListener = null;
            }
            if (this.#pointerMoveListener) {
                gameObjects.off('pointermove', this.#pointerMoveListener);
                this.#pointerMoveListener = null;
            }
            if (this.#wheelListener) {
                gameObjects.off('wheel', this.#wheelListener);
                this.#wheelListener = null;
            }
        }
    }
}
