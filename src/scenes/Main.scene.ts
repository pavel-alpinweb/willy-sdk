import type { Texture, Ticker } from 'pixi.js';
import type { IScene } from '@/engine/SceneManager';
import type { IGame } from '@/engine/Game.ts';
import {
    SizeUnitsConverter,
    type ISizeUnitsConverter,
    type ISizeUnitsConverterConfig,
} from '@/engine/SizeUnitsConverter';
import { Border } from '@/engine/Border';
import { GridStore, type IChunk, type IGridStore } from '@/engine/GridStore';
import type { BaseLayerData, GroupedObjLayerData, ObjLayerData } from '@/engine/TiledParser';
import {
    PLAYER_DIED_EVENT,
    PLAYER_EXPLOSION_EFFECT_IDS,
    PLAYER_HIT_EFFECT_ID,
    playerComposition,
    type IPlayerInstance,
    type IPlayerParticleEffects,
} from '@/compositions/Player.composition';
import { tileLayersComposition, type ITileLayerMeta, type Tile } from '@/compositions/TileLayers.composition';
import { syncPlayer, type PlayerStore } from '@/store/player.store';
import { syncDaylight, type DaylightStore } from '@/store/daylight.store';
import { resetInventory, syncInventory, type InventoryStore } from '@/store/inventory.store';
import { ObjectTypes, type ObjectType } from '../compositions/objectTypes.ts';
import { TileLayers, type TileLayer } from '../compositions/tileLayers.ts';
import { dropItemsComposition, THROW_STACK_EVENT, type DropItemInstance } from '@/compositions/DropItems.composition.ts';

export const MAIN_SCENE_INBOX = 'MainScene';

interface MainSceneTileLayerMeta extends ITileLayerMeta {
    tileType: ObjectType;
    layerName: TileLayer;
}

interface MapMetrics {
    mapWidthInPixel: number;
    mapHeightInPixel: number;
    scaleX: number;
    scaleY: number;
}

interface CreatedMap {
    metrics: MapMetrics;
    spawnPointsLayer: GroupedObjLayerData;
    foodLayer: ObjLayerData;
}

export class MainScene implements IScene {
    private readonly game: IGame;
    private readonly store: PlayerStore;
    private readonly daylightStore: DaylightStore;
    private readonly inventoryStore: InventoryStore;
    private readonly pendingFood = new Set<DropItemInstance>();
    private player: IPlayerInstance | null = null;
    private playerEffects?: IPlayerParticleEffects;
    private sizeUnitsConverter: ISizeUnitsConverter | null = null;
    private gridStore: IGridStore<unknown, Tile> | null = null;
    private gameOverTriggered: boolean = false;

    constructor(game: IGame, store: PlayerStore, daylightStore: DaylightStore, inventoryStore: InventoryStore) {
        this.game = game;
        this.store = store;
        this.daylightStore = daylightStore;
        this.inventoryStore = inventoryStore;
    }

    public resolveInventoryAction(name: string, clientX: number, clientY: number): 'eat' | null {
        const { app } = this.game;
        if (!app || !this.player || this.player.currentState === 'die' || name !== 'food') return null;
        const global = { x: 0, y: 0 };
        app.renderer.events.mapPositionToPoint(global, clientX, clientY);
        // Проверка попадания переводит координаты Pixi в локальные координаты персонажа с учётом камеры.
        return playerComposition.isPointerOverPlayer(this.player, { global }) ? 'eat' : null;
    }

    public start(): void {
        this.gameOverTriggered = false;
        playerComposition.reset(this.store);
        this.game.calendar?.reset();
        syncDaylight(this.daylightStore, this.game.calendar);
        this.game.eventManager.registerInbox(MAIN_SCENE_INBOX, THROW_STACK_EVENT, PLAYER_DIED_EVENT);
        const sceneGraph = this.game.view.sceneGraph;

        const player = playerComposition.createPlayer(this.game.animationManager, this.game.eventManager, this.game.lightManager!, this.game.collisionManager, this.game.config!);
        this.player = player;
        syncPlayer(this.store, player, this.game.config!);
        syncInventory(this.inventoryStore, player.inventory);
        sceneGraph?.addObjSprite(player.display);

        const presets = this.game.config?.particles?.effects;
        if (sceneGraph && presets) {
            const hit = Boolean(presets[PLAYER_HIT_EFFECT_ID]);
            const explosion = PLAYER_EXPLOSION_EFFECT_IDS.every((id) => Boolean(presets[id]));
            if (hit || explosion) this.playerEffects = { scope: this.game.particlesManager.createScope(sceneGraph.objectsSpriteContainer), hit, explosion };
        }

        const map = this.createMap();
        if (map && sceneGraph && this.gridStore && this.game.config) {
            const { metrics, spawnPointsLayer, foodLayer } = map;
            const playerSpawnPoint = spawnPointsLayer.objectsMap['player']?.[0];
            if (!playerSpawnPoint) throw new Error('Player spawn point is not defined in "spawn_points_layer".');

            const spawnX = playerSpawnPoint.left * metrics.scaleX;
            const spawnY = playerSpawnPoint.top * metrics.scaleY;

            playerComposition.updatePlayerPosition(player, spawnX, spawnY, sceneGraph, this.gridStore.getBorder(), this.game.collisionManager);
            dropItemsComposition.createAllFoods(this.game.poolManager, this.game.collisionManager, foodLayer, metrics.scaleX, metrics.scaleY, sceneGraph, this.gridStore.getBorder(), this.game.config, this.game.tweenManager);

            if (this.game.camera) {
                this.game.camera.setBounds(0, 0, metrics.mapWidthInPixel, metrics.mapHeightInPixel).centerOn(spawnX, spawnY);
                this.game.updateCamera(this.gridStore.getBorder());
            }
        }

        const onPlayerFoodCollision = (player: IPlayerInstance, food: DropItemInstance): void => {
            if (this.game.config) dropItemsComposition.takeFood(food, player, this.game, this.game.config, this.pendingFood);
        };
        this.game.collisionManager.registerHandler<IPlayerInstance, DropItemInstance>(ObjectTypes.player, ObjectTypes.food, onPlayerFoodCollision);

        this.game.lightManager?.enableAmbientLighting();
    }

    public update(ticker: Ticker): void {
        const sceneGraph = this.game.view.sceneGraph;
        const targetContainer = sceneGraph?.objectsSpriteContainer;
        const camera = this.game.camera;
        if (!this.gridStore || !this.player || !sceneGraph || !targetContainer || !camera || !this.game.calendar || !this.game.app || !this.game.lightManager || !this.game.config) return;

        this.game.calendar?.addMs(ticker.deltaMS);
        playerComposition.movePlayer(this.player, this.game.eventManager, camera, this.gridStore, this.game.collisionManager, this.game.audioManager, this.game.config, ticker.deltaMS);
        playerComposition.checkPlayerOnTileMap(this.player, this.gridStore, camera, this.game.config);
        this.game.collisionManager.handleCollisions();
        playerComposition.eat(this.player, this.game.eventManager, this.game.audioManager, this.game.config);
        playerComposition.burnCalories(this.player, this.game.config, ticker.deltaMS, this.game.animationManager, this.game.eventManager, this.game.audioManager, camera, this.store, targetContainer, this.playerEffects);
        dropItemsComposition.throwStackIfEvent(this.player.inventory, this.player, this.game.eventManager, MAIN_SCENE_INBOX, this.game.poolManager, this.game.collisionManager, sceneGraph, this.gridStore.getBorder(), this.game.config, this.game.tweenManager, this.game.audioManager);

        syncPlayer(this.store, this.player, this.game.config);
        syncInventory(this.inventoryStore, this.player.inventory);
        syncDaylight(this.daylightStore, this.game.calendar);

        this.game.tweenManager.update(ticker.deltaMS);
        camera.followSmoothly(this.player.x, this.player.y);
        this.game.updateCamera(this.gridStore.getBorder(), ticker.deltaMS);
        playerComposition.updatePlayerView(this.player, this.gridStore.getBorder(), sceneGraph, this.game.animationManager, this.game.lightManager);
        this.game.animationManager.updateAnimation(ticker.deltaMS);
        this.game.particlesManager.updateParticles(ticker.deltaMS);
        this.game.lightManager.updateAmbientLighting(this.game.calendar, this.game.app.renderer);
        this.handleGameOver();
    }

    public stop(): void {
        this.gameOverTriggered = false;
        this.daylightStore.setState({ period: null });
        resetInventory(this.inventoryStore);
        this.game.eventManager.unregisterInbox(MAIN_SCENE_INBOX);
        this.game.collisionManager.unregisterAllHandlers();
        for (const food of this.pendingFood) this.game.releaseObj(food);
        this.pendingFood.clear();
        this.game.camera?.resetEffects();
        this.game.tweenManager.clear();
        this.playerEffects?.scope.destroy();
        this.playerEffects = undefined;

        if (this.gridStore) {
            const sceneGraph = this.game.view.sceneGraph;
            const releaseTile = (_globalTileX: number, _globalTileY: number, _localTileX: number, _localTileY: number, _layerName: string, tile: Tile): void => {
                tile.sprite.removeFromParent();
                this.game.poolManager.release(tile.type, tile);
            };
            for (const chunk of this.gridStore.chunks) {
                chunk.forEachTile(releaseTile);
                sceneGraph?.destroyTileChunkContainer(chunk.tileSpritesContainer);
                chunk.tileSpritesContainer = undefined;
            }
            this.gridStore = null;
        }
        this.sizeUnitsConverter = null;

        if (this.player) {
            playerComposition.destroyPlayer(this.player, this.game.animationManager, this.game.collisionManager, this.game.eventManager, this.game.audioManager);
            this.player = null;
        }
    }

    private handleGameOver(): void {
        const playerDied = this.game.eventManager.pullEvent(MAIN_SCENE_INBOX, PLAYER_DIED_EVENT);
        if (!playerDied && !this.store.getState().isGameOver) return;
        if (this.gameOverTriggered) return;

        this.gameOverTriggered = true;
        if (!this.store.getState().isGameOver) this.store.setState((state) => { state.isGameOver = true; });
        const deathShake = this.game.config?.camera?.deathShake;
        if (this.game.camera && deathShake && deathShake.amplitude > 0 && deathShake.durationSec > 0) this.game.camera.shake({ ...deathShake, onComplete: () => this.game.pause() });
        else this.game.pause();
    }

    private initGrid(sizeUnitsConverterConfig: ISizeUnitsConverterConfig): void {
        this.sizeUnitsConverter = new SizeUnitsConverter(sizeUnitsConverterConfig);
        const border = new Border(this.sizeUnitsConverter);
        this.gridStore = new GridStore<unknown, Tile>(border);
    }

    private calcMapMetrics(baseLayer: BaseLayerData): MapMetrics {
        if (!this.sizeUnitsConverter) throw new Error('SizeUnitsConverter is not initialized.');
        const tileWidthInPixels = this.sizeUnitsConverter.tileWidthInPixels();
        const tileHeightInPixels = this.sizeUnitsConverter.tileHeightInPixels();
        return {
            mapWidthInPixel: baseLayer.mapWidthInTile * tileWidthInPixels,
            mapHeightInPixel: baseLayer.mapHeightInTile * tileHeightInPixels,
            scaleX: tileWidthInPixels / baseLayer.tileWidthInPixel,
            scaleY: tileHeightInPixels / baseLayer.tileHeightInPixel,
        };
    }

    private createMap(): CreatedMap | null {
        const sceneGraph = this.game.view.sceneGraph;
        const sizeUnitsConverterConfig = this.game.config?.mainScene?.sizeUnitsConverter;
        if (!sceneGraph || !sizeUnitsConverterConfig) return null;

        this.initGrid(sizeUnitsConverterConfig);
        const gridStore = this.gridStore!;
        const sizeUnitsConverter = this.sizeUnitsConverter!;

        const mapKey = this.game.config?.tiledMaps?.tomb?.key ?? 'map';
        const floorLayer = this.game.tiledParser.getTileLayer(mapKey, 'floor_layer');
        const wallsLayer = this.game.tiledParser.getTileLayer(mapKey, 'walls_layer');
        const spawnPointsLayer = this.game.tiledParser.getObjLayerThenGroup(mapKey, 'spawn_points_layer', 'name');

        const metrics = this.calcMapMetrics(floorLayer);

        const layersMeta: MainSceneTileLayerMeta[] = [
            { layerData: floorLayer, tileType: ObjectTypes.tombFloorTile, layerName: TileLayers.ground },
            { layerData: wallsLayer, tileType: ObjectTypes.tombWallTile, layerName: TileLayers.wall },
        ];
        const onCreateTile = (globalTileX: number, globalTileY: number, chunk: IChunk<unknown, Tile>, layerMeta: MainSceneTileLayerMeta, texture: Texture): void => {
            tileLayersComposition.createTile(globalTileX, globalTileY, layerMeta.tileType, layerMeta.layerName, texture, chunk, this.game.poolManager, sizeUnitsConverter, sceneGraph);
        };
        tileLayersComposition.createTileLayers(layersMeta, gridStore, sceneGraph, onCreateTile);

        const foodLayer = this.game.tiledParser.getObjLayer(mapKey, 'food_layer');

        return { metrics, spawnPointsLayer, foodLayer };
    }
}
