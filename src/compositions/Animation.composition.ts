import { Application, Assets, type Texture, type Ticker } from 'pixi.js'
import {
    AnimationState,
    EventObject,
    PixiArmatureDisplay,
    PixiFactory,
} from 'pixi-dragonbones-runtime'

export interface AnimationConfig {
    name: string
    speed: number
    playTimes: number
}

export interface DragonBonesAssetPaths {
    ske: string
    texJson: string
    texPng: string
}

export interface DragonBonesRawAssets {
    skeData: string | object
    texData: string | object
    texImage: Texture
}

export const animationComposition = {
    /**
     * Инициализирует runtime DragonBones с ручным обновлением через тикер PixiJS.
     * Возвращает функцию очистки подписки.
     */
    initRuntime(app: Application): () => void {
        PixiFactory.useSharedTicker = false

        const tickerHandler = (ticker: Ticker): void => {
            PixiFactory.advanceTime(ticker.deltaMS / 1000)
        }

        app.ticker.add(tickerHandler)

        return () => {
            app.ticker.remove(tickerHandler)
        }
    },

    /**
     * Предзагрузка сырых ассетов DragonBones (скелет, атлас-json, текстура).
     */
    async preloadAssets(paths: DragonBonesAssetPaths): Promise<DragonBonesRawAssets> {
        const [skeData, texData, texImage] = await Promise.all([
            Assets.load<string | object>(paths.ske),
            Assets.load<string | object>(paths.texJson),
            Assets.load<Texture>(paths.texPng),
        ])

        return {
            skeData,
            texData,
            texImage,
        }
    },

    /**
     * Регистрация данных в PixiFactory без дублирования.
     */
    registerAssets(assets: DragonBonesRawAssets, dataName: string): void {
        const factory = PixiFactory.factory

        if (!factory.getDragonBonesData(dataName)) {
            factory.parseDragonBonesData(assets.skeData, dataName)
        }

        if (!factory.getTextureAtlasData(dataName)) {
            factory.parseTextureAtlasData(assets.texData, assets.texImage, dataName)
        }
    },

    /**
     * Создание отображения арматуры DragonBones по имени арматуры и имени зарегистрированных данных.
     */
    createArmature(armatureName: string, dataName?: string): PixiArmatureDisplay {
        const factory = PixiFactory.factory
        const display = factory.buildArmatureDisplay(armatureName, dataName)

        if (!display) {
            throw new Error(
                `[AnimationComposition] Failed to build armature display for "${armatureName}" (dataName: "${dataName ?? 'default'}").`,
            )
        }

        return display
    },

    /**
     * Воспроизведение анимации с заданной конфигурацией (скорость timeScale и количество повторений playTimes).
     */
    play(display: PixiArmatureDisplay, config: AnimationConfig): AnimationState | null {
        if (!display || !display.animation) {
            console.warn('[AnimationComposition] Unable to play animation: display or animation controller is missing.')
            return null
        }

        if (!config || !config.name) {
            console.warn('[AnimationComposition] Invalid animation configuration provided:', config)
            return null
        }

        const animState = display.animation.play(config.name, config.playTimes)

        if (animState) {
            if (typeof config.speed === 'number' && config.speed > 0) {
                animState.timeScale = config.speed
            }
        } else {
            console.warn(`[AnimationComposition] Animation "${config.name}" could not be started on armature.`)
        }

        return animState
    },

    /**
     * Воспроизведение анимации один раз (playTimes: 1) с обработчиком завершения.
     * Возвращает функцию отмены для предотвращения вызова callback и снятия слушателей.
     */
    playOnce(
        display: PixiArmatureDisplay,
        config: AnimationConfig,
        onComplete?: () => void,
    ): () => void {
        let isCancelled = false
        let isCompleted = false

        const playConfig: AnimationConfig = {
            ...config,
            playTimes: 1,
        }

        const animState = this.play(display, playConfig)

        if (!animState) {
            return () => {
                isCancelled = true
            }
        }

        const eventDispatcher = display.armature?.eventDispatcher

        const triggerComplete = (): void => {
            if (isCancelled || isCompleted) return
            isCompleted = true
            cleanup()
            onComplete?.()
        }

        let handleEvent: ((event: EventObject) => void) | null = (event: EventObject): void => {
            if (event.animationState?.name === config.name) {
                triggerComplete()
            }
        }

        const dispatcher = eventDispatcher ?? display

        if (dispatcher && typeof dispatcher.addDBEventListener === 'function') {
            dispatcher.addDBEventListener(EventObject.COMPLETE, handleEvent, dispatcher)
        }

        const cleanup = (): void => {
            if (dispatcher && handleEvent && typeof dispatcher.removeDBEventListener === 'function') {
                dispatcher.removeDBEventListener(EventObject.COMPLETE, handleEvent, dispatcher)
                handleEvent = null
            }
        }

        return () => {
            if (isCancelled || isCompleted) return
            isCancelled = true
            cleanup()
        }
    },

    /**
     * Корректная очистка и уничтожение отдельного экземпляра арматуры без повреждения общих кэшированных ресурсов.
     */
    destroyArmature(display: PixiArmatureDisplay): void {
        display.removeAllListeners()

        if (display.parent) {
            display.parent.removeChild(display)
        }

        // dispose() освобождает внутреннюю арматуру в DragonBones runtime
        if (typeof display.dispose === 'function') {
            display.dispose()
        }

        // destroy() уничтожает контейнер PixiJS и его дочерние узлы
        display.destroy()
    },
}
