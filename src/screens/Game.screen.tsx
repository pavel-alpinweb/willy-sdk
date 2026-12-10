import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { ROUTES } from '@/router/routes'
import { playerStore } from '@/store/player.store'
import { playerComposition } from '@/compositions/Player.composition'
import { MainScene } from '@/scenes/Main.scene'
import { useGame } from '@/hooks/useGame'
import type { Game, IGameConfig } from '@/engine/Game.ts'
import { useKeyDown } from '@/hooks/useKeyDown'
import { UiViewport } from '@/ui-components/UiViewport'
import { UiAnchor } from '@/ui-components/UiAnchor'
import { HealthBarComponent } from '@/ui-components/HealthBar'
import { TimeProgressComponent } from '@/ui-components/TimeProgress'
import { InventoryComponent } from '@/ui-components/Inventory'
import { PauseModalComponent } from '@/ui-components/PauseMenuModal'
import { GameResultsModalComponent } from '@/ui-components/GameResultsModal'
import gameplay from '@/configs/gameplay.json'
import './Game.screen.scss'

const startMainScene = (game: Game) => {
    if (game.sceneManager) {
        game.sceneManager.startScene(new MainScene(game, playerStore))
    }
}

export function GameScreen() {
    const stageRef = useRef<HTMLDivElement | null>(null)
    const canvasRef = useRef<HTMLCanvasElement | null>(null)

    const navigate = useNavigate()
    const lives = useStore(playerStore, (state) => state.lives)
    const maxLives = useStore(playerStore, (state) => state.maxLives)
    const isGameOver = useStore(playerStore, (state) => state.isGameOver)

    const [isPaused, setIsPaused] = useState(false)

    const { gameRef } = useGame({
        stageRef,
        canvasRef,
        config: gameplay as IGameConfig,
        onReady: startMainScene,
    })

    const handleBackToMenu = () => {
        playerComposition.reset(playerStore)
        navigate(ROUTES.MAIN_MENU)
    }

    const handlePause = () => {
        gameRef.current?.pause()
        setIsPaused(true)
    }

    const handleResume = () => {
        gameRef.current?.resume()
        setIsPaused(false)
    }

    const handleRestart = () => {
        const game = gameRef.current
        if (game?.sceneManager) {
            game.sceneManager.stopCurrentScene()
            playerComposition.reset(playerStore)
            game.sceneManager.startScene(new MainScene(game, playerStore))
            setIsPaused(false)
        } else {
            playerComposition.reset(playerStore)
        }
    }

    const handleEscape = (event: KeyboardEvent) => {
        if (isGameOver) return

        event.preventDefault()
        if (isPaused) {
            handleResume()
        } else {
            handlePause()
        }
    }

    useKeyDown('Escape', handleEscape)

    return (
        <div className="game-screen">
            <UiViewport mode="fill" ref={stageRef}>
                {/* 1. Слой холста игрового мира (PixiJS) */}
                <canvas ref={canvasRef} className="game-screen__canvas" />

                {/* 2. Слой интерфейса и виджетов (UiAnchor) */}
                <UiAnchor anchor="top-left" offsetX={16} offsetY={16} interactive={false}>
                    <HealthBarComponent
                        currentHealth={lives}
                        maxHealth={maxLives}
                        showValue={true}
                    />
                </UiAnchor>

                <UiAnchor anchor="top-right" offsetX={16} offsetY={16} interactive={false}>
                    <TimeProgressComponent allTime={60} remainingTime={45} isNight={false} />
                </UiAnchor>

                <UiAnchor anchor="bottom-center" offsetY={16}>
                    <InventoryComponent items={[{ name: 'food', amount: 4, maxStackSize: 5 }]} />
                </UiAnchor>

                {/* 3. Модальные окна */}
                <PauseModalComponent
                    isShow={isPaused}
                    onResume={handleResume}
                    onAgain={handleResume}
                    onToMenu={handleBackToMenu}
                />

                <GameResultsModalComponent
                    isGameOver={isGameOver}
                    isWin={false}
                    onAgain={handleRestart}
                    onToMenu={handleBackToMenu}
                />
            </UiViewport>
        </div>
    )
}

export default GameScreen
