import { createStore } from 'zustand/vanilla';
import { immer } from 'zustand/middleware/immer';
import type { ICalendar, IDaylightPeriod } from '@/engine/Calendar';

interface DaylightState {
    period: IDaylightPeriod | null;
}

export const createDaylightStore = () => createStore<DaylightState>()(immer(() => ({ period: null })));

export type DaylightStore = ReturnType<typeof createDaylightStore>;

export function syncDaylight(store: DaylightStore, calendar: ICalendar | null | undefined): void {
    const period = calendar?.getCurrentDaylightPeriod();
    if (!period) return;

    const { durationMs, isNight } = period;
    const remainingMs = Math.min(durationMs, Math.ceil(period.remainingMs / 1000) * 1000);
    const previous = store.getState().period;
    if (previous?.durationMs === durationMs && previous.remainingMs === remainingMs && previous.isNight === isNight) return;

    store.setState({ period: { durationMs, remainingMs, isNight } });
}
