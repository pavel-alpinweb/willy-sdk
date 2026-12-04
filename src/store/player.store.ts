import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'

export interface PlayerState {
    lives: number
    maxLives: number
    isDead: boolean
    isGameOver: boolean
}

export const INITIAL_LIVES = 3

export const playerStore = createStore<PlayerState>()(
    immer(() => ({
        lives: INITIAL_LIVES,
        maxLives: INITIAL_LIVES,
        isDead: false,
        isGameOver: false,
    })),
)

export type PlayerStore = typeof playerStore
