import { type Ticker } from 'pixi.js'
import type { IScene } from '@/engine/SceneManager'
import type { IGame } from '@/engine/Game.ts'
import { playerComposition, type PlayerInstance } from '@/compositions/Player.composition'
import type { PlayerStore } from '@/store/player.store'
import { InputEvents } from '@/engine/events'

export const MAIN_SCENE_INBOX = 'MainScene'

export class MainScene implements IScene {
    private readonly game: IGame
    private readonly store: PlayerStore
    private player: PlayerInstance | null = null
    private isStarted: boolean = false

    constructor(game: IGame, store: PlayerStore) {
        this.game = game
        this.store = store
    }

    public start(): void {
        if (this.isStarted) return
        this.isStarted = true

        this.game.eventManager.registerInbox(MAIN_SCENE_INBOX, InputEvents.PointerTap)

        const player = playerComposition.createPlayer(this.game.animationManager, { scale: 0.8 })
        this.player = player

        this.game.view.sceneGraph?.addObjSprite(player.display)

        playerComposition.setAnimationState(player, this.game.animationManager, 'idle')

        const width = this.game.app?.screen.width ?? 0
        const height = this.game.app?.screen.height ?? 0
        playerComposition.updatePlayerPosition(player, width, height)
    }

    public update(ticker: Ticker): void {
        this.game.calendar?.addMs(ticker.deltaMS);
        console.log('phase:', this.game.calendar.getCurrentPhase(), ', progress:', this.game.calendar.getCurrentPhaseProgress());

        if (!this.player || !this.isStarted) return

        const targetContainer =
            this.game.view.sceneGraph?.objectsSpriteContainer ?? this.game.view.sceneGraph?.stage
        if (!targetContainer) return

        playerComposition.handleInput(
            this.player,
            this.game.eventManager,
            MAIN_SCENE_INBOX,
            this.game.animationManager,
            this.store,
            targetContainer,
        )
    }

    public resize(width: number, height: number): void {
        if (this.player) {
            playerComposition.updatePlayerPosition(this.player, width, height)
        }
    }

    public stop(): void {
        if (!this.isStarted) return
        this.isStarted = false

        this.game.eventManager.unregisterInbox(MAIN_SCENE_INBOX)

        if (this.player) {
            playerComposition.destroyPlayer(this.player, this.game.animationManager)
            this.player = null
        }
    }
}
