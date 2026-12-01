import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'

export interface PlayerState {
    lives: number
}

export const playerStore = createStore<PlayerState>()(
    immer(() => ({
        lives: 3,
    })),
)

export type PlayerStore = typeof playerStore
