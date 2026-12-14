import { createStore } from 'zustand/vanilla';
import { immer } from 'zustand/middleware/immer';
import type { IPlayerInstance } from '@/compositions/Player.composition.ts';
import type { IGameConfig } from '@/engine/Game.ts';

export interface PlayerState {
    currentCalories: number;
    maxCalories: number;
    isDead: boolean;
    isGameOver: boolean;
}

export const playerStore = createStore<PlayerState>()(immer(() => ({ currentCalories: 1, maxCalories: 1, isDead: false, isGameOver: false })));

export type PlayerStore = typeof playerStore;

export function syncPlayer(store: PlayerStore, player: IPlayerInstance, config: IGameConfig): void {
    const currentCalories = Math.ceil(player.currentCalories);
    const maxCalories = config.player.calories.maxCalories;
    const previous = store.getState();
    if (previous.currentCalories === currentCalories && previous.maxCalories === maxCalories) return;

    store.setState({ currentCalories, maxCalories });
}
