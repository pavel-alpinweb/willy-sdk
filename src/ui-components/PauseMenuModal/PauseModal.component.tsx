import type { FC } from 'react'
import { useTranslation } from 'react-i18next'
import { UiModal } from '@/ui-components/UiModal'
import './PauseModal.component.scss'

export interface PauseModalProps {
    /**
     * Отображается ли окно паузы.
     * @default false
     */
    isShow: boolean
    /**
     * Коллбэк возобновления игры (кнопка «Продолжить», клик по фону или Escape).
     */
    onResume: () => void
    /**
     * Коллбэк перезапуска уровня/раунда («Заново»).
     */
    onAgain: () => void
    /**
     * Коллбэк выхода в главное меню («Главное меню»).
     */
    onToMenu: () => void
    /**
     * Дополнительный CSS-класс.
     */
    className?: string
}

export const PauseModalComponent: FC<PauseModalProps> = ({
                                                    isShow,
                                                    onResume,
                                                    onAgain,
                                                    onToMenu,
                                                    className = '',
                                                }) => {
    const { t } = useTranslation()

    const handleClose = () => {
        onResume()
    }

    const titleText = t('pause_title')

    const rootClasses = [
        'willy-pause-modal',
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <UiModal
            open={isShow}
            onClose={handleClose}
            closeOnBackdrop={true}
            closeOnEscape={true}
            maxWidth="400px"
            padding={16}
            ariaLabel={titleText}
        >
            <div className={rootClasses} data-testid="willy-pause-modal">
                <h2 className="willy-pause-modal__title">{titleText}</h2>

                <div className="willy-pause-modal__actions">
                    <button
                        type="button"
                        className="willy-pause-modal__btn willy-pause-modal__btn--primary"
                        onClick={onResume}
                        data-testid="pause-btn-resume"
                    >
                        {t('resume_button')}
                    </button>
                    <button
                        type="button"
                        className="willy-pause-modal__btn willy-pause-modal__btn--secondary"
                        onClick={onAgain}
                        data-testid="pause-btn-again"
                    >
                        {t('restart_button')}
                    </button>
                    <button
                        type="button"
                        className="willy-pause-modal__btn willy-pause-modal__btn--tertiary"
                        onClick={onToMenu}
                        data-testid="pause-btn-menu"
                    >
                        {t('to_menu_button')}
                    </button>
                </div>
            </div>
        </UiModal>
    )
}

export default PauseModalComponent
