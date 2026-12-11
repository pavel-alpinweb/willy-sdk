export const dayPhases = Object.freeze({
    morning: 'morning',
    afternoon: 'afternoon',
    evening: 'evening',
    night: 'night'
} as const);

export type DayPhase = (typeof dayPhases)[keyof typeof dayPhases];

const dayPhasesNumber: Readonly<Record<DayPhase, number>> = Object.freeze({
    morning: 0,
    afternoon: 1,
    evening: 2,
    night: 3
});

export interface ICalendarConfig {
    hourInSec: number;
    morningInHour: number;
    afternoonInHour: number;
    eveningInHour: number;
    nightInHour: number;
    startPhase: DayPhase;
    startPhaseProgress: number;
}

export interface IDaylightPeriod {
    durationMs: number;
    remainingMs: number;
    isNight: boolean;
}

export interface ICalendar {
    setTimeInMs(totalElapsedTimeInMs: number): void;
    setTime(days: number, phase: DayPhase, phaseProgress: number): void;
    reset(): void;
    addMs(ms: number): void;
    isMorning(): boolean;
    isAfternoon(): boolean;
    isEvening(): boolean;
    isNight(): boolean;
    getCurrentHour(): number;
    getCurrentPhaseHour(): number;
    isCurrentPhaseBetween(phaseStart: DayPhase, phaseEnd: DayPhase): boolean;
    getCurrentPhase(): DayPhase;
    getCurrentPhaseProgress(): number;
    getCurrentDaylightPeriod(): IDaylightPeriod;
    getTotalDays(): number;
    getTotalMs(): number;
    getDaysSince(startDay: number): number;
}

export class Calendar implements ICalendar {
    private readonly hourInMs: number;
    private readonly morningInMs: number;
    private readonly afternoonInMs: number;
    private readonly eveningInMs: number;
    private readonly nightInMs: number;
    private readonly startPhase: DayPhase;
    private readonly startPhaseProgress: number;

    private totalElapsedTimeInMs: number = 0;
    private msSinceDayStart: number = 0;
    private currentHour: number = 0;
    private totalDays: number = 0;
    private currentPhase: DayPhase = dayPhases.morning;

    constructor(calendarConfig: ICalendarConfig) {
        this.hourInMs = calendarConfig.hourInSec * 1000;
        this.morningInMs = calendarConfig.morningInHour * this.hourInMs;
        this.afternoonInMs = calendarConfig.afternoonInHour * this.hourInMs;
        this.eveningInMs = calendarConfig.eveningInHour * this.hourInMs;
        this.nightInMs = calendarConfig.nightInHour * this.hourInMs;
        this.startPhase = calendarConfig.startPhase;
        this.startPhaseProgress = calendarConfig.startPhaseProgress;

        this.reset();
    }

    setTimeInMs(totalElapsedTimeInMs: number): void {
        this.totalElapsedTimeInMs = totalElapsedTimeInMs;
        this.msSinceDayStart = this.totalElapsedTimeInMs % this.#getTotalDayDurationInMs();
        this.currentHour = this.msSinceDayStart / this.hourInMs;
        this.totalDays = Math.floor(this.totalElapsedTimeInMs / this.#getTotalDayDurationInMs());

        if (this.msSinceDayStart < this.morningInMs) {
            this.currentPhase = dayPhases.morning;
        } else if (this.msSinceDayStart < this.#getElapsedMsBeforeDayPhase(dayPhases.evening)) {
            this.currentPhase = dayPhases.afternoon;
        } else if (this.msSinceDayStart < this.#getElapsedMsBeforeDayPhase(dayPhases.night)) {
            this.currentPhase = dayPhases.evening;
        } else {
            this.currentPhase = dayPhases.night;
        }
    }

    setTime(days: number, phase: DayPhase, phaseProgress: number): void {
        const daysAsMs = days * this.#getTotalDayDurationInMs();
        const phaseAsMs = this.#getElapsedMsBeforeDayPhase(phase);
        const phaseProgressAsMs = this.#getDayPhaseDuration(phase) * phaseProgress;
        this.setTimeInMs(daysAsMs + phaseAsMs + phaseProgressAsMs);
    }

    reset(): void {
        this.setTime(0, this.startPhase, this.startPhaseProgress);
    }

    addMs(ms: number): void {
        this.setTimeInMs(this.totalElapsedTimeInMs + ms);
    }

    isMorning(): boolean {
        return this.currentPhase === dayPhases.morning;
    }

    isAfternoon(): boolean {
        return this.currentPhase === dayPhases.afternoon;
    }

    isEvening(): boolean {
        return this.currentPhase === dayPhases.evening;
    }

    isNight(): boolean {
        return this.currentPhase === dayPhases.night;
    }

    getCurrentHour(): number {
        return this.currentHour;
    }

    getCurrentPhaseHour(): number {
        return this.#getMsSincePhaseStart() / this.hourInMs;
    }

    isCurrentPhaseBetween(phaseStart: DayPhase, phaseEnd: DayPhase): boolean {
        return dayPhasesNumber[phaseStart] <= dayPhasesNumber[this.currentPhase]
            && dayPhasesNumber[this.currentPhase] <= dayPhasesNumber[phaseEnd];
    }

    getCurrentPhase(): DayPhase {
        return this.currentPhase;
    }

    getCurrentPhaseProgress(): number {
        return this.#getMsSincePhaseStart() / this.#getDayPhaseDuration(this.currentPhase);
    }

    getCurrentDaylightPeriod(): IDaylightPeriod {
        const nightStartMs = this.#getElapsedMsBeforeDayPhase(dayPhases.night);
        const isNight = this.isNight();
        const endMs = isNight ? this.#getTotalDayDurationInMs() : nightStartMs;

        return {
            durationMs: isNight ? this.nightInMs : nightStartMs,
            remainingMs: endMs - this.msSinceDayStart,
            isNight,
        };
    }

    getTotalDays(): number {
        return this.totalDays;
    }

    getTotalMs(): number {
        return this.totalElapsedTimeInMs;
    }

    getDaysSince(startDay: number): number {
        return this.totalDays - startDay;
    }


    #getTotalDayDurationInMs(): number {
        return this.morningInMs + this.afternoonInMs + this.eveningInMs + this.nightInMs;
    }

    #getElapsedMsBeforeDayPhase(dayPhase: DayPhase): number {
        if (dayPhase === dayPhases.morning) return 0;
        if (dayPhase === dayPhases.afternoon) return this.morningInMs;
        if (dayPhase === dayPhases.evening) return this.morningInMs + this.afternoonInMs;
        return this.morningInMs + this.afternoonInMs + this.eveningInMs;
    }

    #getDayPhaseDuration(dayPhase: DayPhase): number {
        if (dayPhase === dayPhases.morning) return this.morningInMs;
        if (dayPhase === dayPhases.afternoon) return this.afternoonInMs;
        if (dayPhase === dayPhases.evening) return this.eveningInMs;
        return this.nightInMs;
    }

    #getMsSincePhaseStart(): number {
        return this.msSinceDayStart - this.#getElapsedMsBeforeDayPhase(this.currentPhase);
    }
}
