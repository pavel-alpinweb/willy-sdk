import type { FC, ReactNode } from 'react'
import IconHeart from '@/assets/img/icons/heart.svg?react'
import './HealthBar.component.scss'
export type HealthStatus = 'success' | 'warning' | 'danger'

export interface HealthBarProps {
    /**
     * Текущее значение здоровья.
     * @default 100
     */
    currentHealth?: number
    /**
     * Максимальное значение здоровья.
     * @default 100
     */
    maxHealth?: number
    /**
     * Флаг отображения числового значения здоровья.
     * @default false
     */
    showValue?: boolean
    /**
     * Доступная метка для скринридеров (aria-label).
     * @default "Health"
     */
    label?: string
    /**
     * Кастомная иконка статуса (по умолчанию механическое сердце с шестерёнкой).
     */
    icon?: ReactNode
    /**
     * Дополнительный CSS-класс контейнера.
     */
    className?: string
}

function resolveHealthStatus(percentage: number): HealthStatus {
    if (percentage >= 60) {
        return 'success'
    }
    if (percentage >= 40) {
        return 'warning'
    }
    return 'danger'
}

export const HealthBarComponent: FC<HealthBarProps> = ({
                                                  currentHealth = 100,
                                                  maxHealth = 100,
                                                  showValue = false,
                                                  label = 'Health',
                                                  icon,
                                                  className = '',
                                              }) => {
    const safeMax = Math.max(maxHealth, 1)
    const clampedCurrent = Math.max(0, Math.min(currentHealth, safeMax))
    const percentage = Math.round((clampedCurrent / safeMax) * 100)
    const status = resolveHealthStatus(percentage)

    const rootClasses = [
        'willy-health-bar',
        `willy-health-bar--status-${status}`,
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div
            className={rootClasses}
            role="progressbar"
            aria-label={label}
            aria-valuenow={clampedCurrent}
            aria-valuemin={0}
            aria-valuemax={safeMax}
            aria-valuetext={`${percentage}%`}
            data-testid="willy-health-bar"
        >
            <div className="willy-health-bar__icon-wrapper">
                {icon ?? <IconHeart className="willy-health-bar__icon-svg" />}
            </div>

            <div className="willy-health-bar__track">
                <div
                    className="willy-health-bar__fill"
                    style={{ width: `${percentage}%` }}
                    data-status={status}
                />
            </div>

            {showValue && (
                <div className="willy-health-bar__value">
                    <span className="willy-health-bar__value-current">{clampedCurrent}</span>
                    <span className="willy-health-bar__value-separator">/</span>
                    <span className="willy-health-bar__value-max">{safeMax}</span>
                </div>
            )}
        </div>
    )
}

export default HealthBarComponent
