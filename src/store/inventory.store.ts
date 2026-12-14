import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'

export interface IInventoryItem {
    name: string,
    amount: number,
    maxStackSize: number
}

export interface IInventoryStore {
    items: IInventoryItem[]
}

export const inventoryStore = createStore<IInventoryStore>()(
    immer(() => ({
        items: []
    })),
)

export type InventoryStore = typeof inventoryStore