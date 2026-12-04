import type { FC } from 'react'
import { useTranslation } from 'react-i18next'
import {
    changeLanguage,
    getCurrentLanguage,
    type SupportedLanguage,
} from '@/utils/localization.utils'
import './LanguageSwitcher.component.scss'

export interface LanguageSwitcherProps {
    /**
     * Опциональный кастомный обработчик смены языка.
     * Если не передан, переключение выполняется через changeLanguage() SDK.
     */
    onToggle?: (nextLanguage: SupportedLanguage) => void
    /**
     * Принудительно заданный язык (для изоляции в Storybook или тестах).
     */
    currentLanguage?: SupportedLanguage
    /**
     * Флаг отключения кнопки.
     */
    disabled?: boolean
    /**
     * Дополнительный CSS-класс контейнера кнопки.
     */
    className?: string
}

export const LanguageSwitcherComponent: FC<LanguageSwitcherProps> = ({
                                                                onToggle,
                                                                currentLanguage: controlledLanguage,
                                                                disabled = false,
                                                                className = '',
                                                            }) => {
    const { t } = useTranslation()
    const activeLanguage = controlledLanguage ?? getCurrentLanguage()

    const handleToggle = () => {
        if (disabled) return

        const nextLanguage: SupportedLanguage = activeLanguage === 'en' ? 'ru' : 'en'
        if (onToggle) {
            onToggle(nextLanguage)
        } else {
            void changeLanguage(nextLanguage)
        }
    }

    const buttonClasses = ['willy-language-switcher', className]
        .filter(Boolean)
        .join(' ')

    return (
        <button
            type="button"
            className={buttonClasses}
            onClick={handleToggle}
            disabled={disabled}
            aria-label={t('switch_language')}
            aria-live="polite"
            data-testid="willy-language-switcher"
        >
            <span className="willy-language-switcher__label">
                {t('language_label')}
            </span>
        </button>
    )
}

export default LanguageSwitcherComponent
