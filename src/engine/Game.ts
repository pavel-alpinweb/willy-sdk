import {
    Application,
    Assets,
    Container,
    Graphics,
    type AssetParser,
    type FederatedPointerEvent,
    type FederatedWheelEvent,
    type Texture,
    type UnresolvedAsset,
} from 'pixi.js';
import { PoolManager, type IPoolManager } from '@/engine/UnorderedPool.ts';
import { TiledParser, type ITiledParser } from '@/engine/TiledParser.ts';
import { LightManager, type ILightManager, type ILightManagerConfig } from '@/engine/LightManager.ts';
import { CollisionManager, type ICollisionManager } from '@/engine/CollisionManager.ts';
import { AudioManager, type IAudioConfig, type IAudioManager } from '@/engine/Audio.ts';
import { SceneManager, type ISceneManager } from '@/engine/SceneManager.ts';
import { AnimationManager, type IAnimationManager } from '@/engine/AnimationManager.ts';
import { Camera, type ICamera, type ICameraConfig } from '@/engine/Camera.ts';
import { EventManager, InputEvents, type IEventManager } from '@/engine/events.ts';
import { Calendar, type ICalendar, type ICalendarConfig } from '@/engine/Calendar.ts';
import type { IBorder } from '@/engine/Border.ts';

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

export interface IGameConfig extends ILightManagerConfig {
    audio?: Record<string, IAudioConfig>;
    camera?: ICameraConfig;
    time?: ICalendarConfig & ILightManagerConfig['time'];
    img?: ILightManagerConfig['img'] & Record<string, IAssetConfig>;
    shaders?: ILightManagerConfig['shaders'] & Record<string, IAssetConfig>;
    tiledMaps?: Record<string, IAssetConfig>;
    dragonBones?: Record<string, IDragonBonesAssetConfig>;
    [key: string]: unknown;
}

export interface IGameView {
    domContainer: HTMLElement | null;
    stage: Container | null;
    allTileSpritesContainer: Container | null;
    objectsSpriteContainer: Container | null;
    debugPhysicsGraphics: Graphics | null;
    gameObjects: Container | null;
}

export interface GameInitOptions {
    container: HTMLElement;
    canvas: HTMLCanvasElement;
    config: IGameConfig;
    signal?: AbortSignal;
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
    readonly animationManager: IAnimationManager;
    readonly camera: ICamera | null;
    readonly calendar: ICalendar | null;
    readonly eventManager: IEventManager<string>;
    readonly view: IGameView;

    init(options: GameInitOptions): Promise<void>;
    resize(width: number, height: number): void;
    pause(): void;
    resume(): void;
    destroy(): void;
    updateCamera(border: IBorder, globalPixelX: number, globalPixelY: number): void;
    debugDrawAllPhysicsBodies(border: IBorder): void;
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
    public readonly animationManager: IAnimationManager;
    public camera: ICamera | null = null;
    public calendar: ICalendar | null = null;
    public readonly eventManager: IEventManager<string>;
    public readonly view: IGameView;
    public app: Application | null = null;

    #keydownListener: ((event: KeyboardEvent) => void) | null = null;
    #keyupListener: ((event: KeyboardEvent) => void) | null = null;
    #pointerTapListener: ((event: FederatedPointerEvent) => void) | null = null;
    #wheelListener: ((event: FederatedWheelEvent) => void) | null = null;

    constructor() {
        this.poolManager = new PoolManager();
        this.tiledParser = new TiledParser();
        this.collisionManager = new CollisionManager();
        this.audioManager = new AudioManager();
        this.animationManager = new AnimationManager();
        this.eventManager = new EventManager<string>();

        this.view = {
            domContainer: null,
            stage: null,
            allTileSpritesContainer: null,
            objectsSpriteContainer: null,
            debugPhysicsGraphics: null,
            gameObjects: null,
        };
    }

    public async init(options: GameInitOptions): Promise<void> {
        if (this.#initialized) {
            throw new Error('Game already initialized.');
        }
        if (this.#destroyed || options.signal?.aborted) {
            return;
        }

        const { container, canvas, config, signal } = options;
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
            background: '#1099BB',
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
        this.view.stage = app.stage;

        const assetDescriptors = this.#buildPixiAssetDescriptors(config);
        const dragonBonesLoaders = this.#loadDragonBonesAssets(config);

        const audioConfig = this.#buildAudioConfig(config.audio);

        await Promise.all([
            Assets.load(assetDescriptors),
            this.audioManager.loadAllAudioFor(audioConfig),
            ...dragonBonesLoaders,
        ]);

        if (this.#destroyed || signal?.aborted) {
            app.destroy({ removeView: false }, { children: true });
            return;
        }

        this.sceneManager = new SceneManager(app.ticker);
        this.animationManager.init(app.ticker);

        const gameObjects = this.#createSceneGraph();

        if (config.camera) {
            this.camera = new Camera(initialWidth, initialHeight, config.camera);
            this.eventManager.registerInbox('Camera', 'scaleWorld');
        }

        if (config.time && config.shaders && config.img) {
            this.lightManager = new LightManager(
                initialWidth,
                initialHeight,
                0.5,
                gameObjects,
                config as ILightManagerConfig,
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
        this.sceneManager?.resize(safeWidth, safeHeight);
    }

    public pause(): void {
        if (this.#destroyed) return;
        this.sceneManager?.pauseCurrentScene();
        this.animationManager.pause();
        this.audioManager.pauseAll();
        this.eventManager.clearAllEvents();
    }

    public resume(): void {
        if (this.#destroyed) return;
        this.eventManager.clearAllEvents();
        this.sceneManager?.resumeCurrentScene();
        this.animationManager.resume();
        this.audioManager.resumeAll();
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

        this.animationManager.destroy();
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
        this.view.stage = null;
        this.view.gameObjects = null;
        this.view.allTileSpritesContainer = null;
        this.view.objectsSpriteContainer = null;
        this.view.debugPhysicsGraphics = null;
    }

    public updateCamera(border: IBorder, globalPixelX: number, globalPixelY: number): void {
        if (!this.camera || !this.view.gameObjects || !this.lightManager) {
            throw new Error('Game is not initialized.');
        }

        const scaleEvent = this.eventManager.pullEvent<FederatedWheelEvent>('Camera', 'scaleWorld');
        if (scaleEvent) this.camera.scaleBy(scaleEvent.deltaY > 0 ? -0.1 : 0.1);

        this.camera.followIfOutOfDeadZone(globalPixelX, globalPixelY);
        const stageX = this.camera.toViewportPixelX(border.pixelLeft);
        const stageY = this.camera.toViewportPixelY(border.pixelTop);
        this.view.gameObjects.position.set(stageX, stageY);
        this.view.gameObjects.scale.set(this.camera.getScale());
        this.lightManager.updateLightPointContainerTransform(this.camera, border);
    }

    public debugDrawAllPhysicsBodies(border: IBorder): void {
        const debugPhysicsGraphics = this.view.debugPhysicsGraphics;
        if (!debugPhysicsGraphics) {
            throw new Error('Game is not initialized.');
        }

        debugPhysicsGraphics.clear().setStrokeStyle({ width: 2, color: 0x00ff00 });

        this.collisionManager.forEachRegisteredBody((body) => {
            const width = body.bounds.max.x - body.bounds.min.x;
            const height = body.bounds.max.y - body.bounds.min.y;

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

    #resolvePath(filePath: string): string {
        const cleanPath = filePath.startsWith('/') ? filePath.slice(1) : filePath;
        return `${import.meta.env.BASE_URL}${cleanPath}`;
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

    #loadDragonBonesAssets(config: IGameConfig): Promise<void>[] {
        if (!config.dragonBones) return [];

        return Object.entries(config.dragonBones).map(async ([, dbConfig]) => {
            const [skeData, texData, texImage] = await Promise.all([
                Assets.load<string | object>(this.#resolvePath(dbConfig.ske)),
                Assets.load<string | object>(this.#resolvePath(dbConfig.texJson)),
                Assets.load<Texture>(this.#resolvePath(dbConfig.texPng)),
            ]);

            this.animationManager.registerAssets(
                { skeData, texData, texImage },
                dbConfig.dataName,
            );
        });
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

    #createSceneGraph(): Container {
        if (!this.view.stage) {
            throw new Error('Stage must be initialized before creating scenes graph.');
        }

        const gameObjects = new Container();
        const allTileSpritesContainer = new Container();
        const objectsSpriteContainer = new Container();
        const debugPhysicsGraphics = new Graphics();

        gameObjects.addChild(allTileSpritesContainer, objectsSpriteContainer, debugPhysicsGraphics);
        this.view.stage.addChild(gameObjects);

        this.view.gameObjects = gameObjects;
        this.view.allTileSpritesContainer = allTileSpritesContainer;
        this.view.objectsSpriteContainer = objectsSpriteContainer;
        this.view.debugPhysicsGraphics = debugPhysicsGraphics;

        return gameObjects;
    }

    #subscribeOnEvents(): void {
        const { gameObjects } = this.view;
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
                this.eventManager.pushEvent(InputEvents.PointerTap, event);
            }
        };
        this.#wheelListener = (event: FederatedWheelEvent) => {
            if (this.sceneManager?.isCurrentSceneRunning()) {
                this.eventManager.pushEvent('scaleWorld', event);
            }
        };

        gameObjects.on('pointertap', this.#pointerTapListener);
        gameObjects.on('wheel', this.#wheelListener);
    }

    #unsubscribeFromEvents(): void {
        if (this.#keydownListener) {
            document.removeEventListener('keydown', this.#keydownListener);
            this.#keydownListener = null;
        }
        if (this.#keyupListener) {
            document.removeEventListener('keyup', this.#keyupListener);
            this.#keyupListener = null;
        }

        const gameObjects = this.view.gameObjects;
        if (gameObjects) {
            if (this.#pointerTapListener) {
                gameObjects.off('pointertap', this.#pointerTapListener);
                this.#pointerTapListener = null;
            }
            if (this.#wheelListener) {
                gameObjects.off('wheel', this.#wheelListener);
                this.#wheelListener = null;
            }
        }
    }
}
