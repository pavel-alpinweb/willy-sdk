import { type FC, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { UiModal } from '@/ui-components/UiModal'
import './GameResultsModal.component.scss'

export interface GameResultsModalProps {
    /**
     * Открыто ли окно окончания игры.
     */
    isGameOver: boolean
    /**
     * Флаг победы (true) или поражения (false).
     * @default false
     */
    isWin?: boolean
    /**
     * Пользовательское текстовое описание исхода игры.
     */
    message?: string
    /**
     * Коллбэк при нажатии кнопки рестарта раунда.
     */
    onAgain: () => void
    /**
     * Коллбэк при нажатии кнопки выхода в главное меню.
     */
    onToMenu: () => void
    /**
     * Дополнительный CSS-класс.
     */
    className?: string
}

/**
 * Стилизованная механическая векторная эмблема робофабрики
 */
function ResultStampIcon({ isWin }: { isWin: boolean }) {
    return (
        <svg
            className={`willy-game-results-modal__stamp-svg ${
                isWin ? 'willy-game-results-modal__stamp-svg--win' : 'willy-game-results-modal__stamp-svg--lose'
            }`}
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            <circle cx="50" cy="50" r="44" stroke="currentColor" strokeWidth="6" strokeDasharray="6 4" />
            <circle cx="50" cy="50" r="34" fill="currentColor" fillOpacity="0.12" />
            {isWin ? (
                // Звезда / Шестерня победы
                <path
                    d="M50 20L58 37L77 38L62 50L67 69L50 58L33 69L38 50L23 38L42 37L50 20Z"
                    fill="currentColor"
                />
            ) : (
                // Механический крест аварии
                <g stroke="currentColor" strokeWidth="8" strokeLinecap="round">
                    <line x1="34" y1="34" x2="66" y2="66" />
                    <line x1="66" y1="34" x2="34" y2="66" />
                </g>
            )}
        </svg>
    )
}

export const GameResultsModalComponent: FC<GameResultsModalProps> = ({
                                                                isGameOver,
                                                                isWin = false,
                                                                message,
                                                                onAgain,
                                                                onToMenu,
                                                                className = '',
                                                            }) => {
    const { t } = useTranslation()

    // Поддержка нажатия Enter для быстрого рестарта
    useEffect(() => {
        if (!isGameOver) return

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Enter') {
                e.preventDefault()
                onAgain()
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [isGameOver, onAgain])

    const titleText = isWin ? t('victory_title') : t('game_over_title')

    const rootClasses = [
        'willy-game-results-modal',
        isWin ? 'willy-game-results-modal--win' : 'willy-game-results-modal--lose',
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <UiModal
            open={isGameOver}
            onClose={() => {}}
            closeOnBackdrop={false}
            closeOnEscape={false}
            maxWidth="440px"
            padding={16}
            ariaLabel={titleText}
        >
            <div className={rootClasses} data-testid="willy-game-results-modal">
                <h2 className="willy-game-results-modal__title">{titleText}</h2>

                <div className="willy-game-results-modal__stamp">
                    <ResultStampIcon isWin={isWin} />
                </div>

                {message && (
                    <p className="willy-game-results-modal__message">{message}</p>
                )}

                <div className="willy-game-results-modal__actions">
                    <button
                        type="button"
                        className="willy-game-results-modal__btn willy-game-results-modal__btn--primary"
                        onClick={onAgain}
                        data-testid="game-results-btn-again"
                    >
                        {t('game_over_again_button')}
                    </button>
                    <button
                        type="button"
                        className="willy-game-results-modal__btn willy-game-results-modal__btn--secondary"
                        onClick={onToMenu}
                        data-testid="game-results-btn-menu"
                    >
                        {t('to_menu_button')}
                    </button>
                </div>
            </div>
        </UiModal>
    )
}

export default GameResultsModalComponent
