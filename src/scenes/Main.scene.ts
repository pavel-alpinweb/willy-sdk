import type { Ticker } from 'pixi.js'
import type { IScene } from '@/engine/SceneManager'
import type { IGame } from '@/engine/Game.ts'
import {
    SizeUnitsConverter,
    type ISizeUnitsConverter,
    type ISizeUnitsConverterConfig,
} from '@/engine/SizeUnitsConverter'
import { Border } from '@/engine/Border'
import { GridStore, type IGridStore } from '@/engine/GridStore'
import type { BaseLayerData, GroupedObjLayerData } from '@/engine/TiledParser'
import {
    PLAYER_EXPLOSION_EFFECT_IDS,
    PLAYER_HIT_EFFECT_ID,
    playerComposition,
    type PlayerInstance,
    type PlayerParticleEffects,
} from '@/compositions/Player.composition'
import { tileLayersComposition, type ITileLayerMeta, type Tile } from '@/compositions/TileLayers.composition'
import type { PlayerStore } from '@/store/player.store'
import type { DaylightStore } from '@/store/daylight.store'
import { InputEvents } from '@/engine/events'
import { ObjectTypes, type ObjectType } from '../compositions/objectTypes.ts'
import { TileLayers, type TileLayer } from '../compositions/tileLayers.ts'

export const MAIN_SCENE_INBOX = 'MainScene'

interface MainSceneTileLayerMeta extends ITileLayerMeta {
    tileType: ObjectType
    layerName: TileLayer
}

interface MapMetrics {
    mapWidthInPixel: number
    mapHeightInPixel: number
    scaleX: number
    scaleY: number
}

interface CreatedMap {
    metrics: MapMetrics
    spawnPointsLayer: GroupedObjLayerData
}

export class MainScene implements IScene {
    private readonly game: IGame
    private readonly store: PlayerStore
    private readonly daylightStore: DaylightStore
    private player: PlayerInstance | null = null
    private playerEffects?: PlayerParticleEffects
    private sizeUnitsConverter: ISizeUnitsConverter | null = null
    private gridStore: IGridStore<unknown, Tile> | null = null

    constructor(game: IGame, store: PlayerStore, daylightStore: DaylightStore) {
        this.game = game
        this.store = store
        this.daylightStore = daylightStore
    }

    public start(): void {
        playerComposition.reset(this.store)
        this.game.calendar?.reset()
        this.syncDaylight()
        this.game.eventManager.registerInbox(MAIN_SCENE_INBOX, InputEvents.PointerTap)
        const sceneGraph = this.game.view.sceneGraph

        const player = playerComposition.createPlayer(
            this.game.animationManager,
            this.game.eventManager,
            this.game.lightManager!,
            this.game.collisionManager,
            { scale: 0.8, speed: 260, bodyWidth: 100, bodyHeight: 50, anchorX: 0.5, anchorY: 1 },
        )
        this.player = player
        sceneGraph?.addObjSprite(player.display)

        const presets = this.game.config?.particles?.effects
        if (sceneGraph && presets) {
            const hit = Boolean(presets[PLAYER_HIT_EFFECT_ID])
            const explosion = PLAYER_EXPLOSION_EFFECT_IDS.every((id) => Boolean(presets[id]))
            if (hit || explosion) {
                this.playerEffects = {
                    scope: this.game.particlesManager.createScope(sceneGraph.objectsSpriteContainer),
                    hit,
                    explosion,
                }
            }
        }

        const map = this.createMap()
        if (map && sceneGraph && this.gridStore) {
            const { metrics, spawnPointsLayer } = map
            const playerSpawnPoint = spawnPointsLayer.objectsMap['player']?.[0]
            if (!playerSpawnPoint) {
                throw new Error('Player spawn point is not defined in "spawn_points_layer".')
            }

            const spawnX = playerSpawnPoint.left * metrics.scaleX
            const spawnY = playerSpawnPoint.top * metrics.scaleY

            playerComposition.updatePlayerPosition(
                player,
                spawnX,
                spawnY,
                sceneGraph,
                this.gridStore.getBorder(),
                this.game.collisionManager,
            )

            if (this.game.camera) {
                this.game.camera
                    .setBounds(0, 0, metrics.mapWidthInPixel, metrics.mapHeightInPixel)
                    .centerOn(spawnX, spawnY)
                this.game.updateCamera(this.gridStore.getBorder(), player.x, player.y)
            }
        }

        this.game.lightManager?.enableAmbientLighting();
    }

    public update(ticker: Ticker): void {
        const sceneGraph = this.game.view.sceneGraph
        const targetContainer = sceneGraph?.objectsSpriteContainer
        const camera = this.game.camera
        if (!this.gridStore || !this.player || !sceneGraph || !targetContainer || !camera || !this.game.calendar || !this.game.app || !this.game.lightManager) return

        this.game.updateCamera(this.gridStore.getBorder(), this.player.x, this.player.y)
        this.game.calendar?.addMs(ticker.deltaMS)
        this.syncDaylight()
        playerComposition.movePlayer(
            this.player,
            this.game.eventManager,
            camera,
            this.gridStore,
            this.game.collisionManager,
            ticker.deltaMS,
        )
        playerComposition.updatePlayerView(this.player, this.gridStore.getBorder(), sceneGraph, this.game.animationManager, this.game.lightManager)
        playerComposition.handleInput(this.player, this.game.eventManager, MAIN_SCENE_INBOX, this.game.animationManager, this.store, targetContainer, this.playerEffects)
        this.game.animationManager.updateAnimation(ticker.deltaMS)
        this.game.particlesManager.updateParticles(ticker.deltaMS)
        this.game.lightManager.updateAmbientLighting(this.game.calendar, this.game.app.renderer);
    }

    public stop(): void {
        this.daylightStore.setState({ period: null })
        this.game.eventManager.unregisterInbox(MAIN_SCENE_INBOX)
        this.playerEffects?.scope.destroy()
        this.playerEffects = undefined

        if (this.gridStore) {
            const sceneGraph = this.game.view.sceneGraph
            for (const chunk of this.gridStore.chunks) {
                chunk.forEachTile((_globalTileX, _globalTileY, _localTileX, _localTileY, _layerName, tile) => {
                    tile.sprite.removeFromParent()
                    this.game.poolManager.release(tile.type, tile)
                })
                sceneGraph?.destroyTileChunkContainer(chunk.tileSpritesContainer)
                chunk.tileSpritesContainer = undefined
            }
            this.gridStore = null
        }
        this.sizeUnitsConverter = null

        if (this.player) {
            playerComposition.destroyPlayer(
                this.player,
                this.game.animationManager,
                this.game.collisionManager,
                this.game.eventManager,
            )
            this.player = null
        }
    }


    private initGrid(sizeUnitsConverterConfig: ISizeUnitsConverterConfig): void {
        this.sizeUnitsConverter = new SizeUnitsConverter(sizeUnitsConverterConfig)
        const border = new Border(this.sizeUnitsConverter)
        this.gridStore = new GridStore<unknown, Tile>(border)
    }

    private calcMapMetrics(baseLayer: BaseLayerData): MapMetrics {
        if (!this.sizeUnitsConverter) {
            throw new Error('SizeUnitsConverter is not initialized.')
        }
        const tileWidthInPixels = this.sizeUnitsConverter.tileWidthInPixels()
        const tileHeightInPixels = this.sizeUnitsConverter.tileHeightInPixels()
        return {
            mapWidthInPixel: baseLayer.mapWidthInTile * tileWidthInPixels,
            mapHeightInPixel: baseLayer.mapHeightInTile * tileHeightInPixels,
            scaleX: tileWidthInPixels / baseLayer.tileWidthInPixel,
            scaleY: tileHeightInPixels / baseLayer.tileHeightInPixel,
        }
    }

    private createMap(): CreatedMap | null {
        const sceneGraph = this.game.view.sceneGraph
        const sizeUnitsConverterConfig = this.game.config?.mainScene?.sizeUnitsConverter
        if (!sceneGraph || !sizeUnitsConverterConfig) {
            return null
        }

        this.initGrid(sizeUnitsConverterConfig)
        const gridStore = this.gridStore!
        const sizeUnitsConverter = this.sizeUnitsConverter!

        const mapKey = this.game.config?.tiledMaps?.tomb?.key ?? 'map'
        const floorLayer = this.game.tiledParser.getTileLayer(mapKey, 'floor_layer')
        const wallsLayer = this.game.tiledParser.getTileLayer(mapKey, 'walls_layer')
        const spawnPointsLayer = this.game.tiledParser.getObjLayerThenGroup(
            mapKey,
            'spawn_points_layer',
            'name',
        )

        const metrics = this.calcMapMetrics(floorLayer)

        const layersMeta: MainSceneTileLayerMeta[] = [
            { layerData: floorLayer, tileType: ObjectTypes.tombFloorTile, layerName: TileLayers.ground },
            { layerData: wallsLayer, tileType: ObjectTypes.tombWallTile, layerName: TileLayers.wall },
        ]
        tileLayersComposition.createTileLayers(
            layersMeta,
            gridStore,
            sceneGraph,
            (globalTileX, globalTileY, chunk, layerMeta, texture) => {
                tileLayersComposition.createTile(
                    globalTileX,
                    globalTileY,
                    layerMeta.tileType,
                    layerMeta.layerName,
                    texture,
                    chunk,
                    this.game.poolManager,
                    sizeUnitsConverter,
                    sceneGraph,
                )
            },
        )

        return { metrics, spawnPointsLayer }
    }

    private syncDaylight(): void {
        const period = this.game.calendar?.getCurrentDaylightPeriod()
        if (!period) return

        const { durationMs, isNight } = period
        const remainingMs = Math.min(durationMs, Math.ceil(period.remainingMs / 1000) * 1000)
        const previous = this.daylightStore.getState().period
        if (previous?.durationMs === durationMs && previous.remainingMs === remainingMs && previous.isNight === isNight) return

        this.daylightStore.setState({ period: { durationMs, remainingMs, isNight } })
    }
}
