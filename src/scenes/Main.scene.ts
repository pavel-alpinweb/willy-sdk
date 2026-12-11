import { Sprite, type Texture, type Ticker } from 'pixi.js'
import type { IScene } from '@/engine/SceneManager'
import type { IGame } from '@/engine/Game.ts'
import type { IPoolManager } from '@/engine/UnorderedPool'
import type { ISceneGraph } from '@/engine/SceneGraph'
import {
    SizeUnitsConverter,
    type ISizeUnitsConverter,
    type ISizeUnitsConverterConfig,
} from '@/engine/SizeUnitsConverter'
import { Border } from '@/engine/Border'
import { GridStore, type IChunk, type IGridStore } from '@/engine/GridStore'
import type { BaseLayerData } from '@/engine/TiledParser'
import {
    PLAYER_EXPLOSION_EFFECT_IDS,
    PLAYER_HIT_EFFECT_ID,
    playerComposition,
    type PlayerInstance,
    type PlayerParticleEffects,
} from '@/compositions/Player.composition'
import { tileLayersComposition, type ITileLayerMeta } from '@/compositions/TileLayers.composition'
import type { PlayerStore } from '@/store/player.store'
import type { DaylightStore } from '@/store/daylight.store'
import { InputEvents } from '@/engine/events'
import { ObjectTypes, type ObjectType } from '../compositions/objectTypes.ts'
import { TileLayers, type TileLayer } from '../compositions/tileLayers.ts'

export const MAIN_SCENE_INBOX = 'MainScene'

interface Tile {
    type: ObjectType
    sprite: Sprite
    x: number
    y: number
    layer: TileLayer
}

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
        this.game.eventManager.registerInbox(MAIN_SCENE_INBOX, InputEvents.PointerTap)

        const player = playerComposition.createPlayer(this.game.animationManager, { scale: 0.8 })
        this.player = player

        const sceneGraph = this.game.view.sceneGraph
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

        playerComposition.setAnimationState(player, this.game.animationManager, 'idle')

        const sizeUnitsConverterConfig = this.game.config?.mainScene?.sizeUnitsConverter
        if (sceneGraph && sizeUnitsConverterConfig) {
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

            const { mapWidthInPixel, mapHeightInPixel, scaleX, scaleY } = this.calcMapMetrics(floorLayer)

            const layersMeta: MainSceneTileLayerMeta[] = [
                { layerData: floorLayer, tileType: ObjectTypes.tombFloorTile, layerName: TileLayers.ground },
                { layerData: wallsLayer, tileType: ObjectTypes.tombWallTile, layerName: TileLayers.wall },
            ]
            tileLayersComposition.createTileLayers(
                layersMeta,
                gridStore,
                sceneGraph,
                (globalTileX, globalTileY, chunk, layerMeta, texture) => {
                    this.createTile(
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

            const playerSpawnPoint = spawnPointsLayer.objectsMap['player']?.[0]
            if (!playerSpawnPoint) {
                throw new Error('Player spawn point is not defined in "spawn_points_layer".')
            }

            const spawnX = playerSpawnPoint.left * scaleX
            const spawnY = playerSpawnPoint.top * scaleY

            playerComposition.updatePlayerPosition(player, spawnX, spawnY, sceneGraph, gridStore.getBorder())

            if (this.game.camera) {
                this.game.camera
                    .setBounds(0, 0, mapWidthInPixel, mapHeightInPixel)
                    .centerOn(spawnX, spawnY)
                this.game.updateCamera(gridStore.getBorder(), player.x, player.y)
            }
        }
    }

    public update(ticker: Ticker): void {
        this.game.calendar?.addMs(ticker.deltaMS)
        this.syncDaylight()

        const targetContainer = this.game.view.sceneGraph?.objectsSpriteContainer
        if (this.player && targetContainer) {
            playerComposition.handleInput(
                this.player,
                this.game.eventManager,
                MAIN_SCENE_INBOX,
                this.game.animationManager,
                this.store,
                targetContainer,
                this.playerEffects,
            )
        }

        this.game.animationManager.updateAnimation(ticker.deltaMS)
        this.game.particlesManager.updateParticles(ticker.deltaMS)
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

    public resize(): void {
        if (
            this.player &&
            this.gridStore &&
            this.game.camera &&
            this.game.view.sceneGraph &&
            this.game.lightManager
        ) {
            this.game.updateCamera(this.gridStore.getBorder(), this.player.x, this.player.y)
        }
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
            playerComposition.destroyPlayer(this.player, this.game.animationManager)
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

    private createTile(
        globalTileX: number,
        globalTileY: number,
        tileType: ObjectType,
        layerName: TileLayer,
        texture: Texture,
        chunk: IChunk<unknown, Tile>,
        poolManager: IPoolManager,
        sizeUnitsConverter: ISizeUnitsConverter,
        sceneGraph: ISceneGraph,
    ): void {
        if (!chunk.tileSpritesContainer) {
            return
        }

        const tile = poolManager.acquire<Tile>(tileType, () => ({
            type: tileType,
            sprite: new Sprite(),
            x: 0,
            y: 0,
            layer: layerName,
        }))
        tile.x = sizeUnitsConverter.leftPixelOfTile(globalTileX)
        tile.y = sizeUnitsConverter.topPixelOfTile(globalTileY)
        tile.layer = layerName
        tile.sprite.texture = texture

        const localTileX = globalTileX - chunk.tileLeft
        const localTileY = globalTileY - chunk.tileTop
        sceneGraph.addTileSprite(chunk.tileSpritesContainer, tile.sprite, localTileX, localTileY, sizeUnitsConverter)
        chunk.setTile(localTileX, localTileY, layerName, tile)
    }
}
