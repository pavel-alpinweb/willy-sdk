import { Assets, Rectangle, type Texture } from 'pixi.js'
import { EventObject, PixiArmatureDisplay, PixiFactory } from 'pixi-dragonbones-runtime'

export type PlayerAnimationState = 'idle' | 'die'

export interface PlayerAssets {
    skeData: unknown
    texData: unknown
    texImage: Texture
}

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

const DRAGONBONES_DATA_NAME = 'Worker'
const ARMATURE_NAME = 'Armature'

const STATE_ANIMATION_MAP: Record<PlayerAnimationState, string> = {
    idle: 'idle',
    die: 'die',
}

export const playerComposition = {
    async preloadPlayerAssets(): Promise<PlayerAssets> {
        const basePath = `${import.meta.env.BASE_URL}animations/worker/`

        const [skeData, texData, texImage] = await Promise.all([
            Assets.load<unknown>(`${basePath}Worker_ske.json`),
            Assets.load<unknown>(`${basePath}Worker_tex.json`),
            Assets.load<Texture>(`${basePath}Worker_tex.png`),
        ])

        return {
            skeData,
            texData,
            texImage,
        }
    },

    preparePlayerAnimation(assets: PlayerAssets): void {
        const factory = PixiFactory.factory

        if (!factory.getDragonBonesData(DRAGONBONES_DATA_NAME)) {
            factory.parseDragonBonesData(assets.skeData)
        }

        if (!factory.getTextureAtlasData(DRAGONBONES_DATA_NAME)) {
            factory.parseTextureAtlasData(assets.texData, assets.texImage)
        }
    },

    createPlayer(options: PlayerCreateOptions = {}): PlayerInstance {
        const factory = PixiFactory.factory
        const display = factory.buildArmatureDisplay(ARMATURE_NAME, DRAGONBONES_DATA_NAME)

        if (!display) {
            throw new Error(`Failed to build DragonBones armature display for "${ARMATURE_NAME}".`)
        }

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

        const player: PlayerInstance = {
            display,
            currentState: null,
            armatureName: ARMATURE_NAME,
        }

        return player
    },

    setAnimationState(player: PlayerInstance, nextState: PlayerAnimationState): void {
        if (player.currentState === nextState) {
            return
        }

        const animationName = STATE_ANIMATION_MAP[nextState]
        if (!animationName) {
            console.warn(`[PlayerComposition] Unknown animation state: "${nextState}"`)
            return
        }

        // 0 = бесконечный цикл воспроизведения
        player.display.animation.play(animationName, 0)
        player.currentState = nextState
    },

    playAnimationOnce(
        player: PlayerInstance,
        nextState: PlayerAnimationState,
        onComplete?: () => void,
    ): void {
        const animationName = STATE_ANIMATION_MAP[nextState]
        if (!animationName) {
            console.warn(`[PlayerComposition] Unknown animation state: "${nextState}"`)
            return
        }

        player.currentState = nextState

        // 1 = воспроизвести 1 раз
        const animState = player.display.animation.play(animationName, 1)

        if (onComplete) {
            let isInvoked = false
            const triggerComplete = () => {
                if (isInvoked) return
                isInvoked = true
                onComplete()
            }

            // DragonBones EventDispatcher listener
            const armature = player.display.armature
            const eventDispatcher = armature?.eventDispatcher

            if (eventDispatcher && typeof eventDispatcher.addEvent === 'function') {
                const handleEvent = (event: EventObject) => {
                    if (event.animationState?.name === animationName) {
                        eventDispatcher.removeEvent(EventObject.COMPLETE, handleEvent)
                        triggerComplete()
                    }
                }
                eventDispatcher.addEvent(EventObject.COMPLETE, handleEvent)
            }

            // Тайм-аут по длительности анимации в качестве надёжного fallback
            const durationMs = animState && animState.totalTime > 0
                ? animState.totalTime * 1000
                : 900

            setTimeout(triggerComplete, durationMs + 50)
        }
    },

    destroyPlayer(player: PlayerInstance): void {
        player.display.removeAllListeners()

        if (player.display.parent) {
            player.display.parent.removeChild(player.display)
        }

        player.display.destroy({ children: true })
        player.currentState = null
    },
}
