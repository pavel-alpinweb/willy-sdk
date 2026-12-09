import { Assets, Container, Graphics, WebGLRenderer, type AssetParser, type FederatedPointerEvent, type FederatedWheelEvent, type UnresolvedAsset } from "pixi.js";
import { PoolManager, type IPoolManager } from "@/engine/UnorderedPool.ts";
import { TiledParser, type ITiledParser } from "@/engine/TiledParser.ts";
import { LightManager, type ILightManager, type ILightManagerConfig } from "@/engine/LightManager.ts";
import { CollisionManager, type ICollisionManager } from "@/engine/CollisionManager.ts";
import { AudioManager, type IAudioConfig, type IAudioManager } from "@/engine/Audio.ts";
import { SceneManager, type ISceneManager } from "@/engine/SceneManager.ts";
import { Camera, type ICamera, type ICameraConfig } from "@/engine/Camera.ts";
import { EventManager, InputEvents, type IEventManager } from "@/engine/events.ts";
import { Calendar, type ICalendar, type ICalendarConfig } from "@/engine/Calendar.ts";
import type { IBorder } from "@/engine/Border.ts";

export interface IAssetConfig {
    key: string;
    filePath: string;
}

export interface IGameConfig extends ILightManagerConfig {
    audio: Record<string, IAudioConfig>;
    camera: ICameraConfig;
    time: ICalendarConfig & ILightManagerConfig["time"];
    img: ILightManagerConfig["img"] & Record<string, IAssetConfig>;
    shaders: ILightManagerConfig["shaders"] & Record<string, IAssetConfig>;
    tiledMaps: Record<string, IAssetConfig>;
}

export interface IGameView {
    domContainer: HTMLElement | null;
    renderer: WebGLRenderer | null;
    stage: Container | null;
    allTileSpritesContainer: Container | null;
    objectsSpriteContainer: Container | null;
    debugPhysicsGraphics: Graphics | null;
    gameObjects: Container | null;
}

export interface IGameSession {
    calendar: ICalendar | null;
    player: unknown | null;
}

export interface IGame {
    config: IGameConfig | null;
    readonly poolManager: IPoolManager;
    readonly tiledParser: ITiledParser;
    lightManager: ILightManager | null;
    readonly collisionManager: ICollisionManager;
    readonly audioManager: IAudioManager;
    readonly sceneManager: ISceneManager;
    camera: ICamera | null;
    readonly eventManager: IEventManager<string>;
    readonly view: IGameView;
    readonly session: IGameSession;

    init(): Promise<void>;
    startNewSession(): void;
    removeCurrentSession(): void;
    pauseOrResumeGame(): void;
    updateCamera(border: IBorder, globalPixelX: number, globalPixelY: number): void;
    debugDrawAllPhysicsBodies(border: IBorder): void;
}

export class Game implements IGame {
    #initialized: boolean = false;

    public config: IGameConfig | null;
    public readonly poolManager: IPoolManager;
    public readonly tiledParser: ITiledParser;
    public lightManager: ILightManager | null;
    public readonly collisionManager: ICollisionManager;
    public readonly audioManager: IAudioManager;
    public readonly sceneManager: ISceneManager;
    public camera: ICamera | null;
    public readonly eventManager: IEventManager<string>;
    public readonly view: IGameView;
    public readonly session: IGameSession;

    constructor() {
        this.config = null;
        this.poolManager = new PoolManager();
        this.tiledParser = new TiledParser();
        this.lightManager = null;
        this.collisionManager = new CollisionManager();
        this.audioManager = new AudioManager();
        this.sceneManager = new SceneManager();
        this.camera = null;
        this.eventManager = new EventManager<string>();

        this.view = {
            domContainer: null,
            renderer: null,
            stage: null,
            allTileSpritesContainer: null,
            objectsSpriteContainer: null,
            debugPhysicsGraphics: null,
            gameObjects: null,
        };

        this.session = {
            calendar: null,
            player: null,
        };
    }

    public async init(): Promise<void> {
        if (this.#initialized) throw new Error("Game already initialized.");

        const config = await this.#loadConfig();
        this.config = config;

        await Promise.all([
            Assets.load(this.#buildPixiAssetDescriptors(config)),
            this.audioManager.loadAllAudioFor(config.audio),
        ]);
        await this.#prepareUI(config);
        this.#subscribeOnEvents();

        this.#initialized = true;
    }

    public startNewSession(): void {
        if (!this.config) throw new Error("Game is not initialized.");

        this.session.calendar = new Calendar(this.config.time);
        //this.session.player = createPlayer(0, 0, this.collisionManager, this.eventManager, this.view.objectsSpriteContainer, this.config);
        //this.sceneManager.startScene(new MainScene(this));
    }

    public removeCurrentSession(): void {
        this.sceneManager.stopCurrentScene();
        //destroyPlayer(this.session.player, this.collisionManager, this.eventManager);
        this.eventManager.clearAllEvents();

        this.session.calendar = null;
        //this.session.player = null;
    }

    public pauseOrResumeGame(): void {
        if (this.sceneManager.isCurrentSceneRunning()) {
            this.sceneManager.pauseCurrentScene();
            this.audioManager.pauseAll();
        } else if (this.sceneManager.isCurrentScenePaused()) {
            this.sceneManager.resumeCurrentScene();
            this.audioManager.resumeAll();
        }
    }

    public updateCamera(border: IBorder, globalPixelX: number, globalPixelY: number): void {
        if (!this.camera || !this.view.gameObjects || !this.lightManager) {
            throw new Error("Game is not initialized.");
        }

        const scaleEvent = this.eventManager.pullEvent<FederatedWheelEvent>("Camera", "scaleWorld");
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
            throw new Error("Game is not initialized.");
        }

        debugPhysicsGraphics.clear().setStrokeStyle({ width: 2, color: 0x00ff00 });

        this.collisionManager.forEachRegisteredBody(body => {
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

    async #loadConfig(): Promise<IGameConfig> {
        return Assets.load<IGameConfig>({ alias: "config", src: "config/config.json" });
    }

    #buildPixiAssetDescriptors(config: IGameConfig): UnresolvedAsset[] {
        const groups: {
            groupName: string;
            items: Record<string, IAssetConfig>;
            parser?: AssetParser;
        }[] = [
            { groupName: "img", items: config.img },
            { groupName: "shaders", items: config.shaders, parser: "text" },
            { groupName: "tiledMaps", items: config.tiledMaps },
        ];

        const seenKeys = new Set<string>();
        const descriptors: UnresolvedAsset[] = [];

        for (const { groupName, items, parser } of groups) {
            for (const [assetName, item] of Object.entries(items)) {
                if (typeof item?.key !== "string" || item.key.trim() === "") {
                    throw new Error(`Asset config "${groupName}.${assetName}": non-empty "key" is required`);
                }
                if (typeof item?.filePath !== "string" || item.filePath.trim() === "") {
                    throw new Error(`Asset config "${groupName}.${assetName}": non-empty "filePath" is required`);
                }
                if (seenKeys.has(item.key)) {
                    throw new Error(`Duplicate asset key "${item.key}" in "${groupName}.${assetName}"`);
                }

                seenKeys.add(item.key);
                descriptors.push(
                    parser
                        ? { alias: item.key, src: item.filePath, parser }
                        : { alias: item.key, src: item.filePath }
                );
            }
        }

        return descriptors;
    }

    async #createRenderer(domContainer: HTMLElement): Promise<WebGLRenderer> {
        const renderer = new WebGLRenderer();
        await renderer.init({
            background: "#1099BB",
            width: domContainer.clientWidth,
            height: domContainer.clientHeight,
        });
        domContainer.appendChild(renderer.canvas);
        return renderer;
    }

    #createSceneGraph(): Container {
        const stage = new Container();
        const gameObjects = new Container();
        const allTileSpritesContainer = new Container();
        const objectsSpriteContainer = new Container();
        const debugPhysicsGraphics = new Graphics();

        gameObjects.addChild(allTileSpritesContainer, objectsSpriteContainer, debugPhysicsGraphics);
        stage.addChild(gameObjects);

        this.view.stage = stage;
        this.view.gameObjects = gameObjects;
        this.view.allTileSpritesContainer = allTileSpritesContainer;
        this.view.objectsSpriteContainer = objectsSpriteContainer;
        this.view.debugPhysicsGraphics = debugPhysicsGraphics;

        return gameObjects;
    }

    async #prepareUI(config: IGameConfig): Promise<void> {
        const domContainer = document.querySelector<HTMLElement>(".game-canvas-container");
        if (!domContainer) {
            throw new Error('Game canvas container ".game-canvas-container" not found.');
        }

        this.view.domContainer = domContainer;
        this.view.renderer = await this.#createRenderer(domContainer);
        const gameObjects = this.#createSceneGraph();

        this.camera = new Camera(domContainer.clientWidth, domContainer.clientHeight, config.camera);
        this.eventManager.registerInbox("Camera", "scaleWorld");
        this.lightManager = new LightManager(
            domContainer.clientWidth,
            domContainer.clientHeight,
            0.5,
            gameObjects,
            config
        );
    }

    #subscribeOnEvents(): void {
        const { domContainer, renderer, gameObjects } = this.view;
        if (!domContainer || !renderer || !gameObjects || !this.camera || !this.lightManager) {
            throw new Error("Game UI is not prepared.");
        }

        window.addEventListener("resize", () => {
            this.camera?.resize(domContainer.clientWidth, domContainer.clientHeight);
            renderer.resize(domContainer.clientWidth, domContainer.clientHeight);
            this.lightManager?.resizePointLightingTexture(domContainer.clientWidth, domContainer.clientHeight);
            this.eventManager.pushEvent(InputEvents.Resize, {
                windowWidth: domContainer.clientWidth,
                windowHeight: domContainer.clientHeight,
            });
        });

        document.addEventListener("keydown", (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                if (event.repeat) return;
                this.pauseOrResumeGame();
            } else if (this.sceneManager.isCurrentSceneRunning()) {
                this.eventManager.pushEvent(event.code, event);
            }
        });

        document.addEventListener("keyup", (event: KeyboardEvent) => {
            this.eventManager.clearEventForAll(event.code);
        });

        gameObjects.eventMode = "static";
        gameObjects.on("pointertap", (event: FederatedPointerEvent) => {
            if (this.sceneManager.isCurrentSceneRunning()) {
                this.eventManager.pushEvent(InputEvents.PointerTap, event);
            }
        });
        gameObjects.on("wheel", (event: FederatedWheelEvent) => {
            if (this.sceneManager.isCurrentSceneRunning()) {
                this.eventManager.pushEvent("scaleWorld", event);
            }
        });
    }
}
