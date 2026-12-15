import {
    type FC,
    type PointerEvent as ReactPointerEvent,
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { createPortal } from 'react-dom'
import { gsap } from 'gsap';
import { itemEffectsComposition } from '@/compositions/ItemEffects.composition';
import { useTranslation } from 'react-i18next'
import FoodIcon from '@/assets/img/icons/food.svg?react'
import gameplayConfig from '@/configs/gameplay.json'
import './Inventory.component.scss'

export interface InventoryItem {
    name: 'food' | string
    amount: number
    maxStackSize?: number
    isHighLight?: boolean
}

export interface InventorySlotItem extends InventoryItem {
    maxStackSize: number
    tooltipText: string
}

export interface InventorySlot {
    stackIndex: number
    keyNumber: number
    item: InventorySlotItem | null
}

export interface ThrowStackPayload {
    stackIndex: number
    item: InventorySlotItem
    clientX: number
    clientY: number
}

export type InventoryDragAction = 'eat' | 'use' | 'cook';

export interface InventoryProps {
    /** Определяет действие по координатам указателя за пределами панели. Без цели стек выбрасывается. */
    resolveDragAction?: (payload: ThrowStackPayload) => InventoryDragAction | null;
    /**
     * Массив предметов в инвентаре игрока.
     */
    items?: InventoryItem[]
    /**
     * Коллбэк при выбрасывании стека за пределы панели инвентаря.
     */
    onThrowStack?: (payload: ThrowStackPayload) => void
    /**
     * Коллбэк при использовании предмета (клик/тап по ячейке или клавиши 1-4).
     */
    onUseItem?: (item: InventorySlotItem) => void
    /**
     * Дополнительный CSS-класс контейнера.
     */
    className?: string
}

interface DragState {
    isDragging: boolean
    stackIndex: number | null
    item: InventorySlotItem | null
    startX: number
    startY: number
    currentX: number
    currentY: number
    isOutside: boolean
    action?: InventoryDragAction | null;
    pointerId?: number
}

const TOTAL_SLOTS = gameplayConfig.inventory?.maxSize || 4
const itemsConfig = gameplayConfig.inventory?.items as Record<string, {
    maxStackSize?: number
    tooltip?: { en: string; ru: string }
}> | undefined

const DRAG_THRESHOLD_PX = 8
const OUTSIDE_OFFSET_PX = 14

function useInventoryEffects(items: InventoryItem[]) {
    const previous = useRef(items);
    const slotsRef = useRef<HTMLDivElement>(null);
    const effects = useRef(new Map<number, gsap.core.Animation>());

    useLayoutEffect(() => {
        const active = effects.current;
        return () => {
            for (const animation of active.values()) animation.revert();
            active.clear();
        };
    }, []);

    useLayoutEffect(() => {
        const before = previous.current;
        previous.current = items;
        for (let index = 0; index < TOTAL_SLOTS; index++) {
            const item = items[index];
            const old = before[index];
            if (old?.name === item?.name && old?.amount === item?.amount) continue;

            effects.current.get(index)?.revert();
            effects.current.delete(index);
            if (!item || items.length < before.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) continue;

            const slot = slotsRef.current?.children[index];
            const icon = slot?.querySelector<HTMLElement>('.willy-inventory__icon-motion');
            const counter = slot?.querySelector<HTMLElement>('.willy-inventory__item-amount');
            if (!icon || !counter) continue;

            const { inventoryAppear, stackIncrease } = gameplayConfig.itemEffects;
            let animation: gsap.core.Animation | null = null;
            if (old?.name !== item.name) animation = itemEffectsComposition.inventoryAppear(gsap, icon, inventoryAppear);
            else if (item.amount > old.amount) animation = itemEffectsComposition.stackIncrease(gsap, icon, counter, stackIncrease);
            if (animation) effects.current.set(index, animation);
        }
    }, [items]);

    return slotsRef;
}

export const InventoryComponent: FC<InventoryProps> = ({ items = [], onThrowStack, onUseItem, resolveDragAction, className = '' }) => {
    const { i18n, t } = useTranslation();
    const currentLang = i18n.language?.startsWith('ru') ? 'ru' : 'en'

    const rootRef = useRef<HTMLDivElement>(null)
    const slotsRef = useInventoryEffects(items);
    const [pressedSlotIndex, setPressedSlotIndex] = useState<number | null>(null)
    const [dragState, setDragState] = useState<DragState>({
        isDragging: false,
        stackIndex: null,
        item: null,
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        isOutside: false,
    })

    // Вычисление данных ячеек инвентаря
    const slots: InventorySlot[] = useMemo(() => {
        return Array.from({ length: TOTAL_SLOTS }, (_, index) => {
            const rawItem = items[index] || null
            if (!rawItem) {
                return {
                    stackIndex: index,
                    keyNumber: index + 1,
                    item: null,
                }
            }

            const conf = itemsConfig?.[rawItem.name]
            const maxStackSize = rawItem.maxStackSize || conf?.maxStackSize || 5
            const tooltip = conf?.tooltip?.[currentLang] || ''

            return {
                stackIndex: index,
                keyNumber: index + 1,
                item: {
                    ...rawItem,
                    maxStackSize,
                    tooltipText: tooltip,
                },
            }
        })
    }, [items, currentLang])

    // Вычисление заполненности инвентаря в процентах и порога предупреждения
    const { fullnessPercent, isNearFull } = useMemo(() => {
        if (!items || items.length === 0 || TOTAL_SLOTS === 0) {
            return { fullnessPercent: 0, isNearFull: false }
        }

        const currentFullness = items.reduce((sum, item) => {
            const conf = itemsConfig?.[item.name]
            const maxStack = item.maxStackSize || conf?.maxStackSize || 5
            return sum + (item.amount || 0) / maxStack
        }, 0)

        const ratio = Math.min(1, Math.max(0, currentFullness / TOTAL_SLOTS))
        return {
            fullnessPercent: Math.round(ratio * 100),
            isNearFull: ratio >= 0.8,
        }
    }, [items])

    const checkIsOutside = useCallback((clientX: number, clientY: number) => {
        if (!rootRef.current) return true
        const rect = rootRef.current.getBoundingClientRect()
        return (
            clientX < rect.left - OUTSIDE_OFFSET_PX ||
            clientX > rect.right + OUTSIDE_OFFSET_PX ||
            clientY < rect.top - OUTSIDE_OFFSET_PX ||
            clientY > rect.bottom + OUTSIDE_OFFSET_PX
        )
    }, [])

    const resetDragState = useCallback(() => {
        setDragState({
            isDragging: false,
            stackIndex: null,
            item: null,
            startX: 0,
            startY: 0,
            currentX: 0,
            currentY: 0,
            isOutside: false,
        })
    }, [])

    const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>, slot: InventorySlot) => {
        if (!slot.item) return
        if (event.pointerType === 'mouse' && event.button !== 0) return

        const target = event.currentTarget
        if (target && target.setPointerCapture) {
            try {
                target.setPointerCapture(event.pointerId)
            } catch {
                // Игнорируем в средах без захвата указателя
            }
        }

        setDragState({
            isDragging: false,
            stackIndex: slot.stackIndex,
            item: slot.item,
            startX: event.clientX,
            startY: event.clientY,
            currentX: event.clientX,
            currentY: event.clientY,
            isOutside: false,
            pointerId: event.pointerId,
        })
    }

    const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (dragState.stackIndex === null) return
        if (dragState.pointerId !== undefined && event.pointerId !== dragState.pointerId) return

        const dx = event.clientX - dragState.startX
        const dy = event.clientY - dragState.startY
        const distance = Math.hypot(dx, dy)
        const isDragging = dragState.isDragging || distance > DRAG_THRESHOLD_PX

        if (isDragging && dragState.item) {
            const { clientX, clientY } = event;
            const isOutside = checkIsOutside(clientX, clientY);
            const action = isOutside ? resolveDragAction?.({ stackIndex: dragState.stackIndex, item: dragState.item, clientX, clientY }) : null;
            setDragState((prev) => ({
                ...prev,
                isDragging: true,
                currentX: event.clientX,
                currentY: event.clientY,
                isOutside,
                action,
            }))
        }
    }

    const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (dragState.stackIndex === null) return
        if (dragState.pointerId !== undefined && event.pointerId !== dragState.pointerId) return

        const target = event.currentTarget
        if (target && target.releasePointerCapture) {
            try {
                target.releasePointerCapture(event.pointerId)
            } catch {
                // Игнорируем
            }
        }

        const wasDragging = dragState.isDragging
        const droppedOutside = checkIsOutside(event.clientX, event.clientY)
        const thrownIndex = dragState.stackIndex
        const activeItem = dragState.item
        const dropX = event.clientX
        const dropY = event.clientY

        resetDragState()

        if (wasDragging && droppedOutside && thrownIndex !== null && activeItem) {
            const payload = { stackIndex: thrownIndex, item: activeItem, clientX: dropX, clientY: dropY };
            if (resolveDragAction?.(payload)) onUseItem?.(activeItem);
            else onThrowStack?.(payload);
        } else if (!wasDragging && activeItem) {
            onUseItem?.(activeItem)
        }
    }

    // Поддержка горячих клавиш (1..4)
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            const targetTag = (event.target as HTMLElement)?.tagName?.toLowerCase()
            if (targetTag === 'input' || targetTag === 'textarea' || (event.target as HTMLElement)?.isContentEditable) {
                return
            }

            const keyNum = parseInt(event.key, 10)
            if (isNaN(keyNum) || keyNum < 1 || keyNum > TOTAL_SLOTS) {
                return
            }

            const slotIndex = keyNum - 1
            const targetSlot = slots[slotIndex]

            if (targetSlot?.item) {
                setPressedSlotIndex(slotIndex)
                setTimeout(() => setPressedSlotIndex(null), 120)
                onUseItem?.(targetSlot.item)
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [slots, onUseItem])

    const renderItemIcon = (name: string) => {
        if (name === 'food') {
            return <FoodIcon className="willy-inventory__item-icon" aria-hidden="true" />
        }
        return null
    }

    const badgeText = dragState.action ? t(`inventory_${dragState.action}`) : dragState.isOutside ? `✕ ${t('inventory_drop')}` : t('inventory_drag_outside');

    const rootClasses = [
        'willy-inventory',
        dragState.isDragging && 'willy-inventory--has-drag',
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div
            ref={rootRef}
            className={rootClasses}
            role="region"
            aria-label={currentLang === 'ru' ? 'Инвентарь' : 'InventoryComponent'}
            data-testid="willy-inventory"
        >
            {/* Сетка ячеек */}
            <div className="willy-inventory__slots" ref={slotsRef}>
                {slots.map((slot) => {
                    const isFilled = !!slot.item
                    const isDraggingThis = dragState.isDragging && dragState.stackIndex === slot.stackIndex
                    const isPressed = pressedSlotIndex === slot.stackIndex

                    const slotClasses = [
                        'willy-inventory__slot',
                        isFilled && 'willy-inventory__slot--filled',
                        slot.item?.isHighLight && 'willy-inventory__slot--highlighted',
                        isDraggingThis && 'willy-inventory__slot--dragging',
                        isPressed && 'willy-inventory__slot--pressed',
                    ]
                        .filter(Boolean)
                        .join(' ')

                    return (
                        <div
                            key={slot.keyNumber}
                            className={slotClasses}
                            tabIndex={0}
                            role={isFilled ? 'button' : undefined}
                            aria-label={slot.item ? `${slot.item.name} (${slot.item.amount})` : undefined}
                            onPointerDown={(e) => handlePointerDown(e, slot)}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerCancel={resetDragState}
                        >
                            <span className="willy-inventory__key-badge">{slot.keyNumber}</span>

                            {slot.item && (
                                <>
                                    <span className="willy-inventory__icon-motion">{renderItemIcon(slot.item.name)}</span>
                                    <span className="willy-inventory__item-amount">
                                        {slot.item.amount}
                                    </span>

                                    {slot.item.tooltipText && !dragState.isDragging && (
                                        <div className="willy-inventory__tooltip">
                                            <p className="willy-inventory__tooltip-text">
                                                {slot.item.tooltipText}
                                            </p>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )
                })}
            </div>

            {/* Шкала вместимости инвентаря */}
            <div
                className="willy-inventory__capacity"
                role="progressbar"
                aria-label={currentLang === 'ru' ? 'Вместимость' : 'InventoryComponent capacity'}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={fullnessPercent}
            >
                <div className="willy-inventory__capacity-track">
                    <div
                        className={`willy-inventory__capacity-bar ${
                            isNearFull ? 'willy-inventory__capacity-bar--warning' : ''
                        }`}
                        style={{ width: `${fullnessPercent}%` }}
                    />
                </div>
                <span className="willy-inventory__capacity-label">{fullnessPercent}%</span>
            </div>

            {/* Парящий аватар перетаскиваемого предмета */}
            {dragState.isDragging &&
                dragState.item &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className={`willy-inventory__drag-avatar ${
                            dragState.action ? 'willy-inventory__drag-avatar--use' : dragState.isOutside ? 'willy-inventory__drag-avatar--outside' : ''
                        }`}
                        style={{
                            left: `${dragState.currentX}px`,
                            top: `${dragState.currentY}px`,
                        }}
                    >
                        {renderItemIcon(dragState.item.name)}
                        <span className="willy-inventory__drag-amount">{dragState.item.amount}</span>
                        <span className="willy-inventory__drag-badge">
                            {badgeText}
                        </span>
                    </div>,
                    document.body,
                )}
        </div>
    )
}

export default InventoryComponent
