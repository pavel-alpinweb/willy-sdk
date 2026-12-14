import {Rectangle, type Container, type Sprite} from 'pixi.js'
import type { PixiArmatureDisplay } from 'pixi-dragonbones-runtime'
import type { PlayerStore } from '@/store/player.store'
import type { AnimationConfig, IAnimationManager } from '@/engine/AnimationManager'
import type { IParticleScope } from '@/engine/ParticlesManager'
import type { IEventManager, PointerInputEvent, PointerTapEvent } from '@/engine/events'
import { InputEvents } from '@/engine/events'
import type { ISceneGraph } from '@/engine/SceneGraph'
import type { IBorder } from '@/engine/Border'
import type { ICamera } from '@/engine/Camera'
import type { IGridStore } from '@/engine/GridStore'
import gameplay from '@/configs/gameplay.json'
import { type IVector, Vector } from "@/engine/Vector.ts";
import type {ILightManager} from "@/engine/LightManager.ts";
import type {IColliderBody, ICollisionManager} from "@/engine/CollisionManager.ts";
import { ObjectTypes } from '@/compositions/objectTypes'
import { TileLayers } from '@/compositions/tileLayers'

export type PlayerAnimationState = 'idle' | 'run' | 'die'
export const PLAYER_HIT_EFFECT_ID = 'playerHitSparks'
export const PLAYER_EXPLOSION_EFFECT_IDS = ['explosionSmoke', 'explosionFire'] as const

export interface IPlayerParticleEffects {
    scope: IParticleScope
    hit: boolean
    explosion: boolean
}

export interface IPlayerCreateOptions {
    x?: number
    y?: number
    scale?: number
    speed: number
    bodyWidth: number
    bodyHeight: number
    anchorX: number
    anchorY: number
}

export interface IInventoryItem {
    name: string,
    amount: number,
    maxStackSize: number
}

export interface IPlayerInventory {
    items: IInventoryItem[]
}

export interface IPlayerInstance {
    x: number
    y: number
    speed: number
    velocity: IVector
    inventory: IPlayerInventory
    body: IColliderBody,
    display: PixiArmatureDisplay
    lightPoint: Sprite
    currentState: PlayerAnimationState | null
    armatureName: string
    activeCancels: Set<() => void>
}

const DRAGONBONES_DATA_NAME = 'Worker'
const ARMATURE_NAME = 'Armature'
const PLAYER_HIT_AREA = new Rectangle(-70, -370, 240, 370)
const PLAYER_INBOX = 'Player'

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
        store.setState(store.getInitialState(), true)
    },

    createPlayer(
        animationManager: IAnimationManager,
        eventManager: IEventManager,
        lightManager: ILightManager,
        collisionManager: ICollisionManager,
        options: IPlayerCreateOptions,
    ): IPlayerInstance {
        eventManager.registerInbox(PLAYER_INBOX, InputEvents.KeyW, InputEvents.KeyA, InputEvents.KeyS, InputEvents.KeyD, InputEvents.PointerHold);

        const display = animationManager.createArmature(ARMATURE_NAME, DRAGONBONES_DATA_NAME)

        const { x = 0, y = 0, speed, scale = 1, bodyWidth, bodyHeight, anchorX, anchorY } = options

        display.x = x
        display.y = y
        display.scale.set(scale)

        display.eventMode = 'static'
        display.cursor = 'pointer'

        display.hitArea = PLAYER_HIT_AREA.clone()

        const lightPoint = lightManager.createLightPointSprite(150, '#E41F24');
        lightManager.registerLightPointSprite(lightPoint);

        const player: IPlayerInstance = {
            x,
            y,
            speed,
            lightPoint,
            velocity: new Vector(),
            inventory: { items: [] },
            body: null as unknown as IColliderBody,
            display,
            currentState: null,
            armatureName: ARMATURE_NAME,
            activeCancels: new Set<() => void>(),
        };
        player.body = collisionManager.createRectCollider(x, y, bodyWidth, bodyHeight, anchorX, anchorY, player);
        collisionManager.registerBody(player.body, ObjectTypes.player);

        return player;
    },

    movePlayer(
        player: IPlayerInstance,
        eventManager: IEventManager,
        camera: ICamera,
        gridStore: IGridStore,
        collisionManager: ICollisionManager,
        deltaMS: number,
    ): void {
        if (player.currentState === 'die') return

        calculatePlayerVelocityByKeyboard(player, eventManager)
        calculateNormalizedPlayerVelocityByMouse(player, eventManager, camera)
        player.velocity.scaleBy(player.speed * (deltaMS / 1000))
        adjustPlayerVelocityByTiles(player, gridStore, collisionManager)
        applyPlayerMovement(player, collisionManager)
    },

    updatePlayerPosition(
        player: IPlayerInstance,
        x: number,
        y: number,
        sceneGraph: ISceneGraph,
        border: IBorder,
        collisionManager: ICollisionManager,
    ): void {
        player.x = x
        player.y = y
        collisionManager.setPosition(player.body, x, y)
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

    updatePlayerView(
        player: IPlayerInstance,
        border: IBorder,
        sceneGraph: ISceneGraph,
        animationManager: IAnimationManager,
        lightManager: ILightManager,
    ): void {
        sceneGraph.setObjSpritePosition(player.display, player.x, player.y, border)
        lightManager.setLightPointPosition(player.lightPoint, player.x, player.y, border)

        // Game Over is triggered when the death animation finishes.
        if (player.currentState === 'die') return

        if (player.velocity.isZero()) {
            this.setAnimationState(player, animationManager, 'idle')
        } else {
            this.setAnimationState(player, animationManager, 'run')
        }

        if (player.velocity.x !== 0) {
            const absScaleX = Math.abs(player.display.scale.x)
            player.display.scale.set(
                player.velocity.x >= 0 ? absScaleX : -absScaleX,
                player.display.scale.y,
            )
        }
    },

    setAnimationState(
        player: IPlayerInstance,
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
        player: IPlayerInstance,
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
        player: IPlayerInstance,
        event: PointerTapEvent,
    ): boolean {
        const localPoint = player.display.toLocal(event.global)
        if (player.display.hitArea) {
            return player.display.hitArea.contains(localPoint.x, localPoint.y)
        }
        return player.display.getLocalBounds().containsPoint(localPoint.x, localPoint.y)
    },

    handleInput(
        player: IPlayerInstance,
        eventManager: IEventManager<string>,
        inboxName: string,
        animationManager: IAnimationManager,
        store: PlayerStore,
        coordinateSpace: Container,
        effects?: IPlayerParticleEffects,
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

    destroyPlayer(
        player: IPlayerInstance,
        animationManager: IAnimationManager,
        collisionManager: ICollisionManager,
        eventManager: IEventManager,
    ): void {
        eventManager.unregisterInbox(PLAYER_INBOX)
        player.lightPoint.destroy()
        for (const cancel of player.activeCancels) {
            cancel()
        }
        player.activeCancels.clear()

        collisionManager.unregisterBody(player.body)
        animationManager.destroyArmature(player.display)
        player.currentState = null
    },
}

function calculatePlayerVelocityByKeyboard(
    player: IPlayerInstance,
    eventManager: IEventManager
): void {
    player.velocity.x =
        Number(eventManager.hasEvent(PLAYER_INBOX, InputEvents.KeyD)) -
        Number(eventManager.hasEvent(PLAYER_INBOX, InputEvents.KeyA))
    player.velocity.y =
        Number(eventManager.hasEvent(PLAYER_INBOX, InputEvents.KeyS)) -
        Number(eventManager.hasEvent(PLAYER_INBOX, InputEvents.KeyW))
    if (player.velocity.y !== 0 && player.velocity.x !== 0) {
        player.velocity.x *= 0.707106 // sin 45 degree
        player.velocity.y *= 0.707106 // cos 45 degree
    }
}

function calculateNormalizedPlayerVelocityByMouse(
    player: IPlayerInstance,
    eventManager: IEventManager,
    camera: ICamera,
): void {
    const pointer = eventManager.pullEvent<PointerInputEvent>(PLAYER_INBOX, InputEvents.PointerHold)
    if (!pointer) return

    const aimX = camera.toGlobalPixelX(pointer.global.x)
    const aimY = camera.toGlobalPixelY(pointer.global.y)
    const distanceX = aimX - player.x
    const distanceY = aimY - player.y

    player.velocity.set(0, 0)

    const stopDistance = 5
    const distance = Math.hypot(distanceX, distanceY)
    if (distance > stopDistance) player.velocity.set(distanceX / distance, distanceY / distance)
}

function adjustPlayerVelocityByTiles(
    player: IPlayerInstance,
    gridStore: IGridStore,
    collisionManager: ICollisionManager,
): void {
    if (player.velocity.isZero()) return

    const halfWidth = collisionManager.getWidth(player.body) / 2
    const nextX = player.x + player.velocity.x
    const nextY = player.y + player.velocity.y

    const leftFootWall = gridStore.getTileByPixel(nextX - halfWidth, nextY, TileLayers.wall)
    const rightFootWall = gridStore.getTileByPixel(nextX + halfWidth, nextY, TileLayers.wall)
    if (leftFootWall || rightFootWall) player.velocity.set(0, 0)
}

function applyPlayerMovement(
    player: IPlayerInstance,
    collisionManager: ICollisionManager,
): void {
    if (player.velocity.isZero()) return

    player.x += player.velocity.x
    player.y += player.velocity.y
    collisionManager.setPosition(player.body, player.x, player.y)
}
