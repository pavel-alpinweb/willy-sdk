import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'
import type { DaylightPeriod } from '@/engine/Calendar'

interface DaylightState {
    period: DaylightPeriod | null
}

export const createDaylightStore = () => createStore<DaylightState>()(
    immer(() => ({ period: null })),
)

export type DaylightStore = ReturnType<typeof createDaylightStore>
