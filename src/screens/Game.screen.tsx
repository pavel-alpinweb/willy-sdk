import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { ROUTES } from '@/router/routes'
import { playerStore } from '@/store/player.store'
import { createDaylightStore, type DaylightStore } from '@/store/daylight.store'
import { inventoryStore, resetInventory } from '@/store/inventory.store'
import { THROW_STACK_EVENT } from '@/compositions/DropItems.composition';
import { playerComposition, USE_ITEM_EVENT } from '@/compositions/Player.composition';
import { MainScene } from '@/scenes/Main.scene'
import { useGame } from '@/hooks/useGame'
import type { Game, IGameConfig } from '@/engine/Game.ts';
import { useKeyDown } from '@/hooks/useKeyDown'
import { UiViewport } from '@/ui-components/UiViewport'
import { UiAnchor } from '@/ui-components/UiAnchor'
import { HealthBarComponent } from '@/ui-components/HealthBar'
import { TimeProgressComponent } from '@/ui-components/TimeProgress'
import { InventoryComponent, type InventoryProps } from '@/ui-components/Inventory'
import { PauseModalComponent } from '@/ui-components/PauseMenuModal'
import { GameResultsModalComponent } from '@/ui-components/GameResultsModal'
import { PreloaderComponent } from '@/ui-components/Preloader'
import { UiModal } from '@/ui-components/UiModal'
import LogoSvg from '@/assets/img/logo/logo.svg?react'
import gameplay from '@/configs/gameplay.json'
import './Game.screen.scss'

function DaylightWidget({ store }: { store: DaylightStore }) {
    const period = useStore(store, (state) => state.period)
    if (!period) return null

    return (
        <TimeProgressComponent
            allTime={period.durationMs}
            remainingTime={period.remainingMs}
            isNight={period.isNight}
        />
    )
}

export function GameScreen() {
    const sceneRef = useRef<MainScene | null>(null);
    const stageRef = useRef<HTMLDivElement | null>(null)
    const canvasRef = useRef<HTMLCanvasElement | null>(null)

    const navigate = useNavigate()
    const { t } = useTranslation()
    const currentCalories = useStore(playerStore, (state) => state.currentCalories);
    const maxCalories = useStore(playerStore, (state) => state.maxCalories);
    const isGameOver = useStore(playerStore, (state) => state.isGameOver)
    const inventoryItems = useStore(inventoryStore, (state) => state.items)

    const [isPaused, setIsPaused] = useState(false)
    const [daylightStore] = useState(createDaylightStore)

    const startMainScene = (game: Game) => {
        sceneRef.current = new MainScene(game, playerStore, daylightStore, inventoryStore);
        game.sceneManager?.startScene(sceneRef.current);
    };

    const { gameRef, isReady, progress, error } = useGame({
        stageRef,
        canvasRef,
        config: gameplay as IGameConfig,
        onReady: startMainScene,
    })

    const handleBackToMenu = () => {
        playerComposition.reset(playerStore)
        resetInventory(inventoryStore)
        navigate(ROUTES.MAIN_MENU)
    }

    const handlePause = () => {
        gameRef.current?.pause();
        setIsPaused(true);
    };

    const handleResume = () => {
        gameRef.current?.resume();
        setIsPaused(false);
    };

    const handleRestart = () => {
        const game = gameRef.current;
        if (!game) return;

        game.reset();
        startMainScene(game);
        setIsPaused(false);
    };

    const handleUseItem: InventoryProps['onUseItem'] = (payload) => {
        gameRef.current?.eventManager.pushEvent(USE_ITEM_EVENT, payload);
    };

    const handleThrowStack: InventoryProps['onThrowStack'] = (payload) => {
        gameRef.current?.eventManager.pushEvent(THROW_STACK_EVENT, payload);
    };

    const handleEscape = (event: KeyboardEvent) => {
        if (isGameOver || !isReady) return

        event.preventDefault()
        if (isPaused) {
            handleResume()
        } else {
            handlePause()
        }
    }

    useKeyDown('Escape', handleEscape)

    const preloaderLabel:string = progress >= 1 ? t('preparing_game') : t('loading')

    return (
        <div className="game-screen">
            <UiViewport mode="fill" ref={stageRef}>
                {/* 1. Слой холста игрового мира (PixiJS) */}
                <canvas ref={canvasRef} className="game-screen__canvas" />

                {/* 2. Слой интерфейса и виджетов (UiAnchor) */}
                <UiAnchor anchor="top-left" offsetX={16} offsetY={16} interactive={false}>
                    <HealthBarComponent
                        currentHealth={currentCalories}
                        maxHealth={maxCalories}
                        showValue={true}
                    />
                </UiAnchor>

                <UiAnchor anchor="top-right" offsetX={16} offsetY={16} className="game-screen__controls">
                    <DaylightWidget store={daylightStore} />
                    {isReady && !error && !isGameOver && (
                        <button type="button" className="game-screen__pause" aria-label={t('pause_title')} aria-haspopup="dialog" onClick={handlePause}>
                            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <rect x="5" y="3" width="5" height="18" rx="1" />
                                <rect x="14" y="3" width="5" height="18" rx="1" />
                            </svg>
                        </button>
                    )}
                </UiAnchor>

                <UiAnchor anchor="bottom-center" offsetY={16}>
                    <InventoryComponent
                        items={inventoryItems}
                        onUseItem={handleUseItem}
                        resolveDragAction={({ item, clientX, clientY }) => sceneRef.current?.resolveInventoryAction(item.name, clientX, clientY) ?? null}
                        onThrowStack={handleThrowStack}
                    />
                </UiAnchor>

                {/* 3. Модальные окна */}
                <PauseModalComponent
                    isShow={isPaused}
                    onResume={handleResume}
                    onAgain={handleRestart}
                    onToMenu={handleBackToMenu}
                />

                <GameResultsModalComponent
                    isGameOver={isGameOver}
                    isWin={false}
                    onAgain={handleRestart}
                    onToMenu={handleBackToMenu}
                />

                {/* 4. Ошибка инициализации игры */}
                <UiModal
                    open={Boolean(error)}
                    onClose={handleBackToMenu}
                    closeOnBackdrop={false}
                    closeOnEscape={true}
                    ariaLabel={t('loading_failed')}
                >
                    <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <h2>{t('loading_failed')}</h2>
                        <button
                            type="button"
                            className="main-menu__button"
                            onClick={handleBackToMenu}
                            style={{ margin: '0 auto' }}
                        >
                            {t('to_menu_button')}
                        </button>
                    </div>
                </UiModal>

                {/* 5. Экран загрузки (Preloader) */}
                <PreloaderComponent
                    progress={progress}
                    isShowing={!isReady && !error}
                    label={preloaderLabel}
                >
                    <LogoSvg />
                </PreloaderComponent>
            </UiViewport>
        </div>
    )
}

export default GameScreen
