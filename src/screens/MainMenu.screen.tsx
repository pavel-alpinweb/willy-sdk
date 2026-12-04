import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/router/routes'
import { LanguageSwitcherComponent } from '@/ui-components/LanguageSwitcher'
import LogoSvg from '@/assets/img/logo/logo.svg?react'
import menuBackgroundUrl from '@/assets/img/backgrounds/menu.png'
import './MainMenu.screen.scss'

export function MainMenuScreen() {
    const navigate = useNavigate()
    const { t } = useTranslation()

    const handlePlayClick = () => {
        navigate(ROUTES.GAME)
    }

    return (
        <div
            className="main-menu"
            style={{ backgroundImage: `url(${menuBackgroundUrl})` }}
        >
            <div className="main-menu__scrim" />

            {/* Переключатель языка в верхнем углу */}
            <header className="main-menu__header">
                <LanguageSwitcherComponent className="main-menu__language-switcher" />
            </header>

            {/* Центральный блок меню */}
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
        </div>
    )
}

export default MainMenuScreen
