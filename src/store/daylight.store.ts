import { createStore } from 'zustand/vanilla'
import { immer } from 'zustand/middleware/immer'
import type { IDaylightPeriod } from '@/engine/Calendar'

interface DaylightState {
    period: IDaylightPeriod | null
}

export const createDaylightStore = () => createStore<DaylightState>()(
    immer(() => ({ period: null })),
)

export type DaylightStore = ReturnType<typeof createDaylightStore>
