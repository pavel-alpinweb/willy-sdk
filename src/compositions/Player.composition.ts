import { Rectangle, type Container } from 'pixi.js'
import type { PixiArmatureDisplay } from 'pixi-dragonbones-runtime'
import { INITIAL_LIVES, type PlayerStore } from '@/store/player.store'
import type { AnimationConfig, IAnimationManager } from '@/engine/AnimationManager'
import type { IParticleScope } from '@/engine/ParticlesManager'
import type { IEventManager, PointerTapEvent } from '@/engine/events'
import { InputEvents } from '@/engine/events'
import type { ISceneGraph } from '@/engine/SceneGraph'
import type { IBorder } from '@/engine/Border'
import gameplay from '@/configs/gameplay.json'

export type PlayerAnimationState = 'idle' | 'die'
export const PLAYER_HIT_EFFECT_ID = 'playerHitSparks'
export const PLAYER_EXPLOSION_EFFECT_IDS = ['explosionSmoke', 'explosionFire'] as const

export interface PlayerParticleEffects {
    scope: IParticleScope
    hit: boolean
    explosion: boolean
}

export interface PlayerCreateOptions {
    x?: number
    y?: number
    scale?: number
}

export interface PlayerInstance {
    x: number
    y: number
    display: PixiArmatureDisplay
    currentState: PlayerAnimationState | null
    armatureName: string
    activeCancels: Set<() => void>
}

const DRAGONBONES_DATA_NAME = 'Worker'
const ARMATURE_NAME = 'Armature'
const PLAYER_HIT_AREA = new Rectangle(-70, -370, 240, 370)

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

    createPlayer(
        animationManager: IAnimationManager,
        options: PlayerCreateOptions = {},
    ): PlayerInstance {
        const display = animationManager.createArmature(ARMATURE_NAME, DRAGONBONES_DATA_NAME)

        const { x = 0, y = 0, scale = 1 } = options

        display.x = x
        display.y = y
        display.scale.set(scale)

        display.eventMode = 'static'
        display.cursor = 'pointer'

        display.hitArea = PLAYER_HIT_AREA.clone()

        return {
            x,
            y,
            display,
            currentState: null,
            armatureName: ARMATURE_NAME,
            activeCancels: new Set<() => void>(),
        }
    },

    updatePlayerPosition(
        player: PlayerInstance,
        x: number,
        y: number,
        sceneGraph: ISceneGraph,
        border: IBorder,
    ): void {
        player.x = x
        player.y = y
        sceneGraph.setObjSpritePosition(player.display, x, y, border)
    },

    getPlayerAnimationConfig(state: PlayerAnimationState): AnimationConfig | null {
        const config = gameplay.player?.animations?.[state]
        if (!config || !config.name) {
            console.warn(`[PlayerComposition] Missing animation configuration for state "${state}" in gameplay.json`)
            return null
        }
        return config
    },

    setAnimationState(
        player: PlayerInstance,
        animationManager: IAnimationManager,
        nextState: PlayerAnimationState,
    ): void {
        if (player.currentState === nextState) {
            return
        }

        const config = this.getPlayerAnimationConfig(nextState)
        if (!config) {
            return
        }

        const animState = animationManager.play(player.display, config)
        if (animState) {
            player.currentState = nextState
        }
    },

    playAnimationOnce(
        player: PlayerInstance,
        animationManager: IAnimationManager,
        nextState: PlayerAnimationState,
        onComplete?: () => void,
    ): () => void {
        const config = this.getPlayerAnimationConfig(nextState)
        if (!config) {
            return () => {}
        }

        const cancelFn = animationManager.playOnce(player.display, config, () => {
            player.activeCancels.delete(cancelFn)
            onComplete?.()
        })
        player.activeCancels.add(cancelFn)
        player.currentState = nextState

        return cancelFn
    },

    isPointerOverPlayer(
        player: PlayerInstance,
        event: PointerTapEvent,
    ): boolean {
        const localPoint = player.display.toLocal(event.global)
        if (player.display.hitArea) {
            return player.display.hitArea.contains(localPoint.x, localPoint.y)
        }
        return player.display.getLocalBounds().containsPoint(localPoint.x, localPoint.y)
    },

    handleInput(
        player: PlayerInstance,
        eventManager: IEventManager<string>,
        inboxName: string,
        animationManager: IAnimationManager,
        store: PlayerStore,
        coordinateSpace: Container,
        effects?: PlayerParticleEffects,
    ): void {
        const pointerEvent = eventManager.pullEvent<PointerTapEvent>(
            inboxName,
            InputEvents.PointerTap,
        )

        if (!pointerEvent) return

        const currentStore = store.getState()
        if (currentStore.isDead || currentStore.isGameOver) return

        const isOverPlayer = this.isPointerOverPlayer(player, pointerEvent)
        if (!isOverPlayer) return

        const died = this.takeDamage(store)
        if (died) {
            this.playAnimationOnce(player, animationManager, 'die', () => {
                this.setGameOver(store, true)
            })

            if (effects?.explosion) {
                const center = coordinateSpace.toLocal({
                    x: PLAYER_HIT_AREA.x + PLAYER_HIT_AREA.width / 2,
                    y: PLAYER_HIT_AREA.y + PLAYER_HIT_AREA.height / 2,
                }, player.display)
                for (const effectId of PLAYER_EXPLOSION_EFFECT_IDS) {
                    effects.scope.play(effectId, center)
                }
            }
        }
        if (effects?.hit) {
            effects.scope.play(PLAYER_HIT_EFFECT_ID, coordinateSpace.toLocal(pointerEvent.global))
        }
    },

    destroyPlayer(player: PlayerInstance, animationManager: IAnimationManager): void {
        for (const cancel of player.activeCancels) {
            cancel()
        }
        player.activeCancels.clear()

        animationManager.destroyArmature(player.display)
        player.currentState = null
    },
}
