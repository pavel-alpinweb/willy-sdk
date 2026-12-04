import type { FC } from 'react'
import SunIcon from '@/assets/img/icons/sun.svg?react'
import MoonIcon from '@/assets/img/icons/moon.svg?react'
import './TimeProgress.component.scss'

export interface TimeProgressProps {
    /**
     * Общая продолжительность времени (в секундах или миллисекундах).
     */
    allTime: number
    /**
     * Текущее оставшееся время.
     */
    remainingTime: number
    /**
     * Флаг ночного времени суток (отображает луну и ночную палитру).
     * @default false
     */
    isNight?: boolean
    /**
     * Доступная метка для скринридеров (aria-label).
     * @default "Remaining time"
     */
    label?: string
    /**
     * Дополнительный CSS-класс.
     */
    className?: string
}

export const TimeProgressComponent: FC<TimeProgressProps> = ({
                                                        allTime,
                                                        remainingTime,
                                                        isNight = false,
                                                        label = 'Remaining time',
                                                        className = '',
                                                    }) => {
    const safeAllTime = Math.max(0, allTime)
    const progress = safeAllTime <= 0
        ? 0
        : Math.min(1, Math.max(0, remainingTime / safeAllTime))

    // Угол траектории небесного светила (180 градусов по верхнему полукругу):
    // Восход (100% времени) = -90° слева
    // Зенит (50% времени) = 0° вверху
    // Закат (0% времени) = +90° справа
    const celestialAngle = -90 + (1 - progress) * 180
    const percentage = Math.round(progress * 100)

    const rootClasses = [
        'willy-time-progress',
        isNight ? 'willy-time-progress--night' : 'willy-time-progress--day',
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div
            className={rootClasses}
            role="progressbar"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={safeAllTime}
            aria-valuenow={Math.max(0, remainingTime)}
            aria-valuetext={`${percentage}%`}
            data-testid="willy-time-progress"
        >
            {/* Механические заклепки оправы */}
            <span className="willy-time-progress__rivet willy-time-progress__rivet--top" />
            <span className="willy-time-progress__rivet willy-time-progress__rivet--right" />
            <span className="willy-time-progress__rivet willy-time-progress__rivet--bottom" />
            <span className="willy-time-progress__rivet willy-time-progress__rivet--left" />

            {/* Внутренний небесный циферблат */}
            <div className="willy-time-progress__dial">
                {/* Линия горизонта */}
                <div className="willy-time-progress__horizon" />

                {/* Траектория небосвода */}
                <div className="willy-time-progress__sky-arc" />

                {/* Вращающаяся орбита светила */}
                <div
                    className="willy-time-progress__pointer"
                    style={{ transform: `rotate(${celestialAngle}deg)` }}
                >
                    <div className="willy-time-progress__body-wrapper">
                        {isNight ? (
                            <MoonIcon
                                className="willy-time-progress__body-icon"
                                aria-hidden="true"
                            />
                        ) : (
                            <SunIcon
                                className="willy-time-progress__body-icon"
                                aria-hidden="true"
                            />
                        )}
                    </div>
                </div>

                {/* Центральная ось механизма */}
                <div className="willy-time-progress__core" />
            </div>
        </div>
    )
}

export default TimeProgressComponent
