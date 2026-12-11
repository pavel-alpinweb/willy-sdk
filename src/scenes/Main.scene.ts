import { type Ticker } from 'pixi.js'
import type { IScene } from '@/engine/SceneManager'
import type { IGame } from '@/engine/Game.ts'
import {
    PLAYER_EXPLOSION_EFFECT_IDS,
    PLAYER_HIT_EFFECT_ID,
    playerComposition,
    type PlayerInstance,
    type PlayerParticleEffects,
} from '@/compositions/Player.composition'
import type { PlayerStore } from '@/store/player.store'
import type { DaylightStore } from '@/store/daylight.store'
import { InputEvents } from '@/engine/events'

export const MAIN_SCENE_INBOX = 'MainScene'

export class MainScene implements IScene {
    private readonly game: IGame
    private readonly store: PlayerStore
    private readonly daylightStore: DaylightStore
    private player: PlayerInstance | null = null
    private playerEffects?: PlayerParticleEffects
    private isStarted: boolean = false

    constructor(game: IGame, store: PlayerStore, daylightStore: DaylightStore) {
        this.game = game
        this.store = store
        this.daylightStore = daylightStore
    }

    public start(): void {
        if (this.isStarted) return
        this.isStarted = true
        this.syncDaylight()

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

        const width = this.game.app?.screen.width ?? 0
        const height = this.game.app?.screen.height ?? 0
        playerComposition.updatePlayerPosition(player, width, height)
    }

    public update(ticker: Ticker): void {
        if (!this.isStarted) return
        this.game.calendar?.addMs(ticker.deltaMS)
        this.syncDaylight()

        if (!this.player) return

        const targetContainer = this.game.view.sceneGraph?.objectsSpriteContainer
        if (!targetContainer) return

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

    private syncDaylight(): void {
        const period = this.game.calendar?.getCurrentDaylightPeriod()
        if (!period) return

        const { durationMs, isNight } = period
        const remainingMs = Math.min(durationMs, Math.ceil(period.remainingMs / 1000) * 1000)
        const previous = this.daylightStore.getState().period
        if (previous?.durationMs === durationMs && previous.remainingMs === remainingMs && previous.isNight === isNight) return

        this.daylightStore.setState({ period: { durationMs, remainingMs, isNight } })
    }

    public resize(width: number, height: number): void {
        if (this.player) {
            playerComposition.updatePlayerPosition(this.player, width, height)
        }
    }

    public stop(): void {
        if (!this.isStarted) return
        this.isStarted = false
        this.daylightStore.setState({ period: null })

        this.game.eventManager.unregisterInbox(MAIN_SCENE_INBOX)
        this.playerEffects?.scope.destroy()
        this.playerEffects = undefined

        if (this.player) {
            playerComposition.destroyPlayer(this.player, this.game.animationManager)
            this.player = null
        }
    }
}
