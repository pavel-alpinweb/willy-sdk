import {
    type CSSProperties,
    type FC,
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
    useEffect,
    useRef,
} from 'react'
import './UiModal.component.scss'

export type ModalCloseReason = 'backdrop' | 'escape'

export interface UiModalProps {
    /**
     * Флаг видимости модального окна (управляемый компонент).
     */
    open: boolean
    /**
     * Коллбэк при запросе на закрытие окна.
     */
    onClose: (reason: ModalCloseReason) => void
    /**
     * Закрывать ли при клике на подложку (backdrop).
     * @default true
     */
    closeOnBackdrop?: boolean
    /**
     * Закрывать ли по нажатию клавиши Escape.
     * @default true
     */
    closeOnEscape?: boolean
    /**
     * Максимальная ширина модального контейнера.
     * @default '100%'
     */
    maxWidth?: string
    /**
     * Внутренний отступ модальной области в px.
     * @default 16
     */
    padding?: number
    /**
     * Доступная метка для скринридеров (aria-label).
     */
    ariaLabel?: string
    /**
     * ID элемента-заголовка для aria-labelledby.
     */
    ariaLabelledBy?: string
    /**
     * Дополнительный CSS-класс.
     */
    className?: string
    /**
     * Вложенное содержимое модального окна.
     */
    children: ReactNode
}

export const UiModal: FC<UiModalProps> = ({
                                              open,
                                              onClose,
                                              closeOnBackdrop = true,
                                              closeOnEscape = true,
                                              maxWidth = '100%',
                                              padding = 16,
                                              ariaLabel,
                                              ariaLabelledBy,
                                              className = '',
                                              children,
                                          }) => {
    const dialogRef = useRef<HTMLDivElement>(null)
    const previouslyFocusedElementRef = useRef<HTMLElement | null>(null)
    const pointerDownOnBackdropRef = useRef(false)

    // Управление фокусом при открытии и закрытии
    useEffect(() => {
        if (!open) return

        previouslyFocusedElementRef.current = document.activeElement as HTMLElement | null

        // Переводим фокус внутрь модального окна
        const timer = setTimeout(() => {
            if (!dialogRef.current) return
            const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
                'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
            )
            if (focusable.length > 0) {
                focusable[0].focus()
            } else {
                dialogRef.current.focus()
            }
        }, 0)

        return () => {
            clearTimeout(timer)
            if (previouslyFocusedElementRef.current && typeof previouslyFocusedElementRef.current.focus === 'function') {
                previouslyFocusedElementRef.current.focus()
            }
        }
    }, [open])

    // Обработка Escape
    useEffect(() => {
        if (!open || !closeOnEscape) return

        const handleGlobalKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation()
                onClose('escape')
            }
        }

        window.addEventListener('keydown', handleGlobalKeyDown)
        return () => window.removeEventListener('keydown', handleGlobalKeyDown)
    }, [open, closeOnEscape, onClose])

    if (!open) {
        return null
    }

    // Захват фокуса внутри модального окна (Focus Trap)
    const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
        if (e.key !== 'Tab' || !dialogRef.current) return

        const focusable = Array.from(
            dialogRef.current.querySelectorAll<HTMLElement>(
                'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
        ).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null)

        if (focusable.length === 0) {
            e.preventDefault()
            return
        }

        const first = focusable[0]
        const last = focusable[focusable.length - 1]

        if (e.shiftKey) {
            if (document.activeElement === first) {
                e.preventDefault()
                last.focus()
            }
        } else {
            if (document.activeElement === last) {
                e.preventDefault()
                first.focus()
            }
        }
    }

    // Изоляция закрытия по backdrop (предотвращение срабатывания при drag изнутри)
    const handleBackdropPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
        pointerDownOnBackdropRef.current = e.target === e.currentTarget
    }

    const handleBackdropPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
        const isBackdropClick = e.target === e.currentTarget && pointerDownOnBackdropRef.current
        pointerDownOnBackdropRef.current = false

        if (isBackdropClick && closeOnBackdrop) {
            onClose('backdrop')
        }
    }

    const rootClasses = ['willy-ui-modal', className].filter(Boolean).join(' ')

    const modalStyle: CSSProperties = {
        '--willy-modal-max-width': maxWidth,
        '--willy-modal-padding': `${padding}px`,
    } as CSSProperties

    return (
        <div
            className={rootClasses}
            style={modalStyle}
            onPointerDown={handleBackdropPointerDown}
            onPointerUp={handleBackdropPointerUp}
            data-testid="willy-ui-modal-backdrop"
        >
            <div
                ref={dialogRef}
                className="willy-ui-modal__dialog"
                role="dialog"
                aria-modal="true"
                aria-label={ariaLabel}
                aria-labelledby={ariaLabelledBy}
                tabIndex={-1}
                onKeyDown={handleKeyDown}
                onPointerDown={(e) => e.stopPropagation()}
                data-testid="willy-ui-modal-dialog"
            >
                <div className="willy-ui-modal__content">{children}</div>
            </div>
        </div>
    )
}

export default UiModal
