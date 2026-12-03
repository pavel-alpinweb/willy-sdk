import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'

export interface PlayerState {
    lives: number
    maxLives: number
    isDead: boolean
    isGameOver: boolean
    takeDamage: () => boolean // возвращает true, если урон привел к смерти
    setGameOver: (value: boolean) => void
    reset: () => void
}

const INITIAL_LIVES = 3

export const playerStore = createStore<PlayerState>()(
    immer((set, get) => ({
        lives: INITIAL_LIVES,
        maxLives: INITIAL_LIVES,
        isDead: false,
        isGameOver: false,

        takeDamage: () => {
            let died = false
            set((state) => {
                if (state.isDead || state.lives <= 0) return

                state.lives = Math.max(0, state.lives - 1)
                if (state.lives === 0) {
                    state.isDead = true
                    died = true
                }
            })
            return died || get().isDead
        },

        setGameOver: (value: boolean) => {
            set((state) => {
                state.isGameOver = value
            })
        },

        reset: () => {
            set((state) => {
                state.lives = INITIAL_LIVES
                state.maxLives = INITIAL_LIVES
                state.isDead = false
                state.isGameOver = false
            })
        },
    })),
)

export type PlayerStore = typeof playerStore
