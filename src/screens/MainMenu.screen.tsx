import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '../router/routes'
import {
    changeLanguage,
    getCurrentLanguage,
} from '../utils/localization.utils'
import './MainMenu.screen.scss'

export function MainMenuScreen() {
    const navigate = useNavigate()
    const { t } = useTranslation()
    const currentLanguage = getCurrentLanguage()

    const handlePlayClick = () => {
        navigate(ROUTES.GAME)
    }

    const handleToggleLanguage = () => {
        const nextLanguage = currentLanguage === 'en' ? 'ru' : 'en'
        void changeLanguage(nextLanguage)
    }

    return (
        <div className="main-menu">
            <button
                type="button"
                className="main-menu__language-button"
                onClick={handleToggleLanguage}
                aria-label={t('switch_language')}
            >
                {t('language_label')}
            </button>

            <h1 className="main-menu__title">{t('main_title')}</h1>

            <button
                type="button"
                className="main-menu__button"
                onClick={handlePlayClick}
            >
                {t('start_button')}
            </button>
        </div>
    )
}
