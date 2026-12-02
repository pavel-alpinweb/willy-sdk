
import { type CSSProperties, type FC, type ReactNode, type Ref } from 'react'
import './UiViewport.component.scss'

export type ViewportMode = 'fill' | 'contain'

export interface UiViewportProps {
    /**
     * Режим масштабирования игровой области:
     * - 'fill' — заполнение всей доступной области родительского контейнера.
     * - 'contain' — максимальное заполнение с сохранением заданного соотношения сторон (letterboxing).
     * @default 'fill'
     */
    mode?: ViewportMode
    /**
     * Соотношение сторон (ширина / высота) для режима 'contain'.
     * Например: 16/9, 9/16, 4/3, 1.
     * @default 16 / 9
     */
    aspectRatio?: number
    /**
     * Дополнительный CSS-класс внешнего контейнера.
     */
    className?: string
    /**
     * Вложенные элементы (Canvas, UiAnchor, UiModal и т.д.).
     */
    children: ReactNode
    /**
     * Ref, указывающий на фактическую внутреннюю игровую область (stage).
     */
    ref?: Ref<HTMLDivElement>
}

export const UiViewport: FC<UiViewportProps> = ({
                                                    mode = 'fill',
                                                    aspectRatio = 16 / 9,
                                                    className = '',
                                                    children,
                                                    ref,
                                                }) => {
    const isContain = mode === 'contain'
    const safeAspectRatio = Math.max(0.1, aspectRatio)

    const stageStyle: CSSProperties = isContain
        ? ({
            '--willy-viewport-aspect-ratio': `${safeAspectRatio}`,
        } as CSSProperties)
        : {}

    const rootClasses = [
        'willy-ui-viewport',
        `willy-ui-viewport--${mode}`,
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div className={rootClasses} data-testid="willy-ui-viewport">
            <div
                ref={ref}
                className="willy-ui-viewport__stage"
                style={stageStyle}
                data-testid="willy-ui-viewport-stage"
            >
                {children}
            </div>
        </div>
    )
}

export default UiViewport
