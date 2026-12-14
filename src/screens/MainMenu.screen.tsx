import { useRef } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/router/routes'
import { LanguageSwitcherComponent } from '@/ui-components/LanguageSwitcher'
import { UiViewport } from '@/ui-components/UiViewport'
import { UiAnchor } from '@/ui-components/UiAnchor'
import { PreloaderComponent } from '@/ui-components/Preloader'
import { useGame } from '@/hooks/useGame'
import type { IGameConfig } from '@/engine/Game.ts'
import LogoSvg from '@/assets/img/logo/logo.svg?react'
import gameplay from '@/configs/gameplay.json'
import './MainMenu.screen.scss'

const mainMenuConfig: IGameConfig = {
    ...gameplay.mainMenu,
    inventory: gameplay.inventory,
    player: gameplay.player,
}

export function MainMenuScreen() {
    const navigate = useNavigate()
    const { t } = useTranslation()
    const stageRef = useRef<HTMLDivElement | null>(null)
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const { isReady, progress, error } = useGame({
        stageRef,
        canvasRef,
        config: mainMenuConfig,
        onReady: async (game, signal) => {
            const { MainMenuScene } = await import('@/scenes/MainMenu.scene')
            if (signal.aborted) return

            const { app, sceneManager, scene3DManager, particles3DManager } = game
            if (!app || !sceneManager || !scene3DManager || !particles3DManager) {
                throw new Error('The main menu requires an initialized 3D scene manager.')
            }
            sceneManager.startScene(new MainMenuScene(app, scene3DManager, particles3DManager))
            app.render()
        },
    })

    const handlePlayClick = () => {
        navigate(ROUTES.GAME)
    }

    return (
        <UiViewport mode="fill" ref={stageRef} className="main-menu">
            <canvas ref={canvasRef} className="main-menu__canvas" aria-hidden="true" />

            {isReady && (
                <>
                    <UiAnchor anchor="top-right" offsetX={16} offsetY={16}>
                        <header>
                            <LanguageSwitcherComponent />
                        </header>
                    </UiAnchor>

                    <UiAnchor anchor="center" className="main-menu__center">
                        <main className="main-menu__content">
                            <div className="main-menu__logo-wrapper" aria-hidden="true">
                                <LogoSvg className="main-menu__logo" />
                            </div>

                            <div className="main-menu__titles">
                                <h1 className="main-menu__title">{t('main_title')}</h1>
                                <p className="main-menu__subtitle">{t('main_subtitle')}</p>
                            </div>

                            <button
                                type="button"
                                className="main-menu__button"
                                onClick={handlePlayClick}
                                data-testid="main-menu-play-button"
                            >
                                {t('start_button')}
                            </button>
                        </main>
                    </UiAnchor>
                </>
            )}

            {error && (
                <UiAnchor anchor="center" className="main-menu__center">
                    <p className="main-menu__error" role="alert">{t('loading_failed')}</p>
                </UiAnchor>
            )}

            <PreloaderComponent
                progress={progress}
                isShowing={!isReady && !error}
                label={t(progress >= 1 ? 'preparing_game' : 'loading')}
            >
                <LogoSvg />
            </PreloaderComponent>
        </UiViewport>
    )
}

export default MainMenuScreen
