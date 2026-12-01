import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { Application, type Ticker } from 'pixi.js'
import { PixiFactory } from 'pixi-dragonbones-runtime'
import { ROUTES } from '../router/routes'
import { playerStore } from '../store/player.store'
import {
    playerComposition,
    type PlayerInstance,
} from '../compositions/Player.composition'
import './Game.screen.scss'

export function GameScreen() {
    const containerRef = useRef<HTMLDivElement | null>(null)
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const lifecyclePromiseRef = useRef<Promise<void>>(Promise.resolve())

    const navigate = useNavigate()
    const { t } = useTranslation()
    const lives = useStore(playerStore, (state) => state.lives)

    const handleBackToMenu = () => {
        navigate(ROUTES.MAIN_MENU)
    }

    useEffect(() => {
        let isDisposed = false
        let resizeObserver: ResizeObserver | null = null
        let activeApp: Application | null = null
        let tickerHandler: ((ticker: Ticker) => void) | null = null
        let playerInstance: PlayerInstance | null = null

        const initPixi = async () => {
            const canvas = canvasRef.current
            const container = containerRef.current

            if (!canvas || !container || isDisposed) {
                return
            }

            const initialWidth = Math.max(container.clientWidth || window.innerWidth, 1)
            const initialHeight = Math.max(container.clientHeight || window.innerHeight, 1)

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

            // Подготовка DragonBones Runtime с отключением неявного глобального Ticker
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
                    playerStore.setState((state) => {
                        state.lives += 1
                    })
                },
            })

            playerInstance = player

            const updateCenter = () => {
                // Origin скелета находится у колеса (в нижней точке), центрируем с визуальной компенсацией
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

            resizeObserver.observe(container)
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

                if (playerInstance) {
                    playerComposition.destroyPlayer(playerInstance)
                    playerInstance = null
                }

                if (activeApp) {
                    activeApp.destroy({ removeView: false }, { children: true })
                    activeApp = null
                }
            })
        }
    }, [])

    return (
        <div ref={containerRef} className="game-screen">
            <canvas ref={canvasRef} className="game-screen__canvas" />
            <div className="game-screen__hud">
                <button
                    type="button"
                    className="game-screen__back-button"
                    onClick={handleBackToMenu}
                >
                    {t('back_to_menu')}
                </button>
                <div className="game-screen__lives">
                    {t('player_lives', { lives })}
                </div>
            </div>
        </div>
    )
}
