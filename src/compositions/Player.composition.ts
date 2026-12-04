import { Application, Rectangle } from 'pixi.js'
import type { PixiArmatureDisplay } from 'pixi-dragonbones-runtime'
import { INITIAL_LIVES, type PlayerStore } from '@/store/player.store'
import {
    animationComposition,
    type AnimationConfig,
} from '@/compositions/Animation.composition'
import gameplay from '@/configs/gameplay.json'

export type PlayerAnimationState = 'idle' | 'die'

export interface PlayerCreateOptions {
    x?: number
    y?: number
    scale?: number
    onPointerTap?: () => void
}

export interface PlayerInstance {
    display: PixiArmatureDisplay
    currentState: PlayerAnimationState | null
    armatureName: string
}

export interface PlayerSession {
    player: PlayerInstance
    app: Application
    store: PlayerStore
    dispose: () => void
}

const DRAGONBONES_DATA_NAME = 'Worker'
const ARMATURE_NAME = 'Armature'

export const playerComposition = {
    takeDamage(store: PlayerStore): boolean {
        let died = false
        store.setState((state) => {
            if (state.isDead || state.lives <= 0) return

            state.lives = Math.max(0, state.lives - 1)
            if (state.lives === 0) {
                state.isDead = true
                died = true
            }
        })
        return died || store.getState().isDead
    },

    setGameOver(store: PlayerStore, value: boolean): void {
        store.setState((state) => {
            state.isGameOver = value
        })
    },

    reset(store: PlayerStore): void {
        store.setState((state) => {
            state.lives = INITIAL_LIVES
            state.maxLives = INITIAL_LIVES
            state.isDead = false
            state.isGameOver = false
        })
    },

    createPlayer(options: PlayerCreateOptions = {}): PlayerInstance {
        const display = animationComposition.createArmature(ARMATURE_NAME, DRAGONBONES_DATA_NAME)

        const { x = 0, y = 0, scale = 1, onPointerTap } = options

        display.x = x
        display.y = y
        display.scale.set(scale)

        display.eventMode = 'static'
        display.cursor = 'pointer'

        // Хитбокс по AABB скелета: x: -68, y: -370, w: 233, h: 370
        display.hitArea = new Rectangle(-70, -370, 240, 370)

        if (onPointerTap) {
            display.on('pointertap', onPointerTap)
        }

        return {
            display,
            currentState: null,
            armatureName: ARMATURE_NAME,
        }
    },

    updatePlayerPosition(player: PlayerInstance, app: Application): void {
        player.display.x = app.screen.width / 2
        player.display.y = app.screen.height / 2 + 150
    },

    setupPlayerInteraction(
        player: PlayerInstance,
        store: PlayerStore,
        activeCancels: Set<() => void>,
    ): void {
        player.display.on('pointertap', () => {
            const currentStore = store.getState()
            if (currentStore.isDead || currentStore.isGameOver) return

            const died = playerComposition.takeDamage(store)
            if (died) {
                const cancelAnimation = playerComposition.playAnimationOnce(player, 'die', () => {
                    playerComposition.setGameOver(store, true)
                })
                activeCancels.add(cancelAnimation)
            }
        })
    },

    getPlayerAnimationConfig(state: PlayerAnimationState): AnimationConfig | null {
        const config = gameplay.player?.animations?.[state]
        if (!config || !config.name) {
            console.warn(`[PlayerComposition] Missing animation configuration for state "${state}" in gameplay.json`)
            return null
        }
        return config
    },

    setAnimationState(player: PlayerInstance, nextState: PlayerAnimationState): void {
        if (player.currentState === nextState) {
            return
        }

        const config = this.getPlayerAnimationConfig(nextState)
        if (!config) {
            return
        }

        const animState = animationComposition.play(player.display, config)
        if (animState) {
            player.currentState = nextState
        }
    },

    playAnimationOnce(
        player: PlayerInstance,
        nextState: PlayerAnimationState,
        onComplete?: () => void,
    ): () => void {
        const config = this.getPlayerAnimationConfig(nextState)
        if (!config) {
            return () => {}
        }

        const cancelFn = animationComposition.playOnce(player.display, config, onComplete)
        player.currentState = nextState

        return cancelFn
    },

    restart(session: PlayerSession, store: PlayerStore): void {
        this.reset(store)
        this.setAnimationState(session.player, 'idle')
    },

    async initPlayer(
        app: Application,
        store: PlayerStore,
        signal: AbortSignal,
    ): Promise<PlayerSession | null> {
        if (signal.aborted) {
            return null
        }

        const basePath = `${import.meta.env.BASE_URL}animations/worker/`
        const rawAssets = await animationComposition.preloadAssets({
            ske: `${basePath}Worker_ske.json`,
            texJson: `${basePath}Worker_tex.json`,
            texPng: `${basePath}Worker_tex.png`,
        })

        if (signal.aborted) {
            return null
        }

        animationComposition.registerAssets(rawAssets, DRAGONBONES_DATA_NAME)

        const activeCancels = new Set<() => void>()

        const player = this.createPlayer({ scale: 0.8 })
        this.setupPlayerInteraction(player, store, activeCancels)

        this.updatePlayerPosition(player, app)
        app.stage.addChild(player.display)

        this.setAnimationState(player, 'idle')

        const removeTicker = animationComposition.initRuntime(app)

        const session: PlayerSession = {
            player,
            app,
            store,
            dispose: () => {
                for (const cancel of activeCancels) {
                    cancel()
                }
                activeCancels.clear()

                removeTicker()
                playerComposition.destroyPlayer(player)
            },
        }

        return session
    },

    destroyPlayer(player: PlayerInstance): void {
        animationComposition.destroyArmature(player.display)
        player.currentState = null
    },
}
