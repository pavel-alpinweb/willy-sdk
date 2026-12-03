import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { Application, type Ticker } from 'pixi.js'
import { PixiFactory } from 'pixi-dragonbones-runtime'
import { ROUTES } from '@/router/routes'
import { playerStore } from '@/store/player.store'
import {
    playerComposition,
    type PlayerInstance,
} from '../compositions/Player.composition'
import { UiViewport } from '@/ui-components/UiViewport'
import { UiAnchor } from '@/ui-components/UiAnchor'
import { HealthBar } from '@/ui-components/HealthBar'
import { TimeProgress } from '@/ui-components/TimeProgress'
import { Inventory } from '@/ui-components/Inventory'
import { PauseModal } from '@/ui-components/PauseMenuModal'
import { GameResultsModal } from '@/ui-components/GameResultsModal'
import './Game.screen.scss'

export function GameScreen() {
    const stageRef = useRef<HTMLDivElement | null>(null)
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const lifecyclePromiseRef = useRef<Promise<void>>(Promise.resolve())
    const playerInstanceRef = useRef<PlayerInstance | null>(null)

    const navigate = useNavigate()
    const { lives, maxLives, isGameOver, takeDamage, setGameOver, reset } = useStore(playerStore)

    const [isPaused, setIsPaused] = useState(false)

    const handleBackToMenu = () => {
        reset()
        navigate(ROUTES.MAIN_MENU)
    }

    const handleResume = () => {
        setIsPaused(false)
    }

    // Слушатель ESC для открытия окна паузы
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isGameOver) {
                e.preventDefault()
                setIsPaused((prev) => !prev)
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [isGameOver])

    // Инициализация PixiJS и DragonBones
    useEffect(() => {
        let isDisposed = false
        let resizeObserver: ResizeObserver | null = null
        let activeApp: Application | null = null
        let tickerHandler: ((ticker: Ticker) => void) | null = null

        const initPixi = async () => {
            const canvas = canvasRef.current
            const stage = stageRef.current

            if (!canvas || !stage || isDisposed) {
                return
            }

            const initialWidth = Math.max(stage.clientWidth || window.innerWidth, 1)
            const initialHeight = Math.max(stage.clientHeight || window.innerHeight, 1)

            const app = new Application()

            try {
                await app.init({
                    canvas,
                    width: initialWidth,
                    height: initialHeight,
                    background: 0x18212f,
                    preference: 'webgl',
                    antialias: true,
                    autoDensity: true,
                    resolution: window.devicePixelRatio || 1,
                })
            } catch (error) {
                console.error('Failed to initialize PixiJS application:', error)
                return
            }

            if (isDisposed) {
                app.destroy({ removeView: false }, { children: true })
                return
            }

            activeApp = app

            // DragonBones Runtime
            PixiFactory.useSharedTicker = false

            let loadedAssets
            try {
                loadedAssets = await playerComposition.preloadPlayerAssets()
            } catch (error) {
                console.error('Failed to preload player assets:', error)
                return
            }

            if (isDisposed) {
                app.destroy({ removeView: false }, { children: true })
                return
            }

            playerComposition.preparePlayerAnimation(loadedAssets)

            const player = playerComposition.createPlayer({
                scale: 0.8,
                onPointerTap: () => {
                    const currentStore = playerStore.getState()
                    if (currentStore.isDead || currentStore.isGameOver) return

                    const died = currentStore.takeDamage()
                    if (died) {
                        // Запуск анимации смерти
                        playerComposition.playAnimationOnce(player, 'die', () => {
                            playerStore.getState().setGameOver(true)
                        })
                    }
                },
            })

            playerInstanceRef.current = player

            const updateCenter = () => {
                player.display.x = app.screen.width / 2
                player.display.y = app.screen.height / 2 + 150
            }

            updateCenter()
            app.stage.addChild(player.display)

            playerComposition.setAnimationState(player, 'idle')

            tickerHandler = (ticker: Ticker) => {
                PixiFactory.advanceTime(ticker.deltaMS / 1000)
            }
            app.ticker.add(tickerHandler)

            // ResizeObserver слушает фактическую область UiViewport stage
            resizeObserver = new ResizeObserver((entries) => {
                const entry = entries[0]
                if (!entry || isDisposed) {
                    return
                }

                const width = Math.max(Math.floor(entry.contentRect.width), 1)
                const height = Math.max(Math.floor(entry.contentRect.height), 1)

                app.renderer.resize(width, height)
                updateCenter()
            })

            resizeObserver.observe(stage)
        }

        lifecyclePromiseRef.current = lifecyclePromiseRef.current.then(initPixi)

        return () => {
            isDisposed = true

            if (resizeObserver) {
                resizeObserver.disconnect()
                resizeObserver = null
            }

            lifecyclePromiseRef.current = lifecyclePromiseRef.current.then(() => {
                if (activeApp && tickerHandler) {
                    activeApp.ticker.remove(tickerHandler)
                    tickerHandler = null
                }

                if (playerInstanceRef.current) {
                    playerComposition.destroyPlayer(playerInstanceRef.current)
                    playerInstanceRef.current = null
                }

                if (activeApp) {
                    activeApp.destroy({ removeView: false }, { children: true })
                    activeApp = null
                }
            })
        }
    }, [])

    return (
        <div className="game-screen">
            <UiViewport mode="fill" ref={stageRef}>
                {/* 1. Слой холста игрового мира (PixiJS) */}
                <canvas ref={canvasRef} className="game-screen__canvas" />

                {/* 2. Слой интерфейса и виджетов (UiAnchor) */}
                <UiAnchor anchor="top-left" offsetX={16} offsetY={16} interactive={false}>
                    <HealthBar
                        currentHealth={lives}
                        maxHealth={maxLives}
                        showValue={true}
                    />
                </UiAnchor>

                <UiAnchor anchor="top-right" offsetX={16} offsetY={16} interactive={false}>
                    <TimeProgress allTime={60} remainingTime={45} isNight={false} />
                </UiAnchor>

                <UiAnchor anchor="bottom-center" offsetY={16}>
                    <Inventory items={[{ name: 'food', amount: 4, maxStackSize: 5 }]} />
                </UiAnchor>

                {/* 3. Модальные окна */}
                <PauseModal
                    isShow={isPaused}
                    onResume={handleResume}
                    onAgain={handleResume}
                    onToMenu={handleBackToMenu}
                />

                <GameResultsModal
                    isGameOver={isGameOver}
                    isWin={false}
                    onAgain={() => {
                        reset()
                        if (playerInstanceRef.current) {
                            playerComposition.setAnimationState(playerInstanceRef.current, 'idle')
                        }
                    }}
                    onToMenu={handleBackToMenu}
                />
            </UiViewport>
        </div>
    )
}

export default GameScreen
