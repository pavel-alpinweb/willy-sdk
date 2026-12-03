import { type CSSProperties, type FC, type ReactNode } from 'react'
import './UiAnchor.component.scss'

export type AnchorPosition =
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'center-left'
    | 'center'
    | 'center-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right'

export interface UiAnchorProps {
    /**
     * Точка привязки относительно видимой игровой области UiViewport.
     * @default 'top-left'
     */
    anchor?: AnchorPosition
    /**
     * Смещение по горизонтали в CSS px (положительное = внутрь игровой области).
     * @default 0
     */
    offsetX?: number
    /**
     * Смещение по вертикали в CSS px (положительное = внутрь игровой области).
     * @default 0
     */
    offsetY?: number
    /**
     * Флаг интерактивности виджета (pointer-events).
     * @default true
     */
    interactive?: boolean
    /**
     * Дополнительный CSS-класс контейнера привязки.
     */
    className?: string
    /**
     * Вложенный игровой интерфейс.
     */
    children: ReactNode
}

export const UiAnchor: FC<UiAnchorProps> = ({
                                                anchor = 'top-left',
                                                offsetX = 0,
                                                offsetY = 0,
                                                interactive = true,
                                                className = '',
                                                children,
                                            }) => {
    const rootClasses = [
        'willy-ui-anchor',
        `willy-ui-anchor--${anchor}`,
        interactive ? 'willy-ui-anchor--interactive' : 'willy-ui-anchor--non-interactive',
        className,
    ]
        .filter(Boolean)
        .join(' ')

    const style: CSSProperties = {
        '--willy-anchor-offset-x': `${offsetX}px`,
        '--willy-anchor-offset-y': `${offsetY}px`,
    } as CSSProperties

    return (
        <div
            className={rootClasses}
            style={style}
            data-testid={`willy-ui-anchor-${anchor}`}
        >
            {children}
        </div>
    )
}

export default UiAnchor
