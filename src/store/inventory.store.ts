import { createStore } from 'zustand/vanilla';
import { immer } from 'zustand/middleware/immer';
import type { IPlayerInventory } from '@/compositions/Player.composition.ts';

export const inventoryStore = createStore<IPlayerInventory>()(immer(() => ({ items: [] })));

export type InventoryStore = typeof inventoryStore;

export function syncInventory(store: InventoryStore, inventory: IPlayerInventory): void {
    store.setState({ items: inventory.items.map((item) => ({ ...item })) });
}

export function resetInventory(store: InventoryStore): void {
    store.setState(store.getInitialState(), true);
}
