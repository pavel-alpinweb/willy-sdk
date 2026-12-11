import { type FC, type ReactNode } from 'react'
import './Preloader.component.scss'

export interface PreloaderProps {
    /**
     * Прогресс загрузки в диапазоне от 0 до 1.
     */
    progress: number
    /**
     * Флаг видимости экрана загрузки.
     */
    isShowing: boolean
    /**
     * Локализованная текстовая подсказка (например, "Загрузка...").
     */
    label?: string
    /**
     * Контент логотипа или заголовка.
     */
    children?: ReactNode
    /**
     * Дополнительный CSS-класс.
     */
    className?: string
}

export const PreloaderComponent: FC<PreloaderProps> = ({
                                                           progress,
                                                           isShowing,
                                                           label,
                                                           children,
                                                           className = '',
                                                       }) => {
    const clampedProgress = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0))
    const percentage = Math.floor(clampedProgress * 100)

    const rootClasses = [
        'willy-preloader',
        !isShowing ? 'willy-preloader--hidden' : '',
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div
            className={rootClasses}
            role="progressbar"
            aria-label={label || 'Loading game assets'}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percentage}
            aria-valuetext={`${percentage}%`}
            aria-live="polite"
            data-testid="willy-preloader"
        >
            <div className="willy-preloader__content">
                {children && (
                    <div className="willy-preloader__logo-wrapper" aria-hidden="true">
                        {children}
                    </div>
                )}

                <div className="willy-preloader__status">
                    {label && <span className="willy-preloader__label">{label}</span>}
                    <span className="willy-preloader__percent">{percentage}%</span>
                </div>

                <div className="willy-preloader__track">
                    <div
                        className="willy-preloader__fill"
                        style={{ width: `${percentage}%` }}
                    />
                </div>
            </div>
        </div>
    )
}

export default PreloaderComponent
