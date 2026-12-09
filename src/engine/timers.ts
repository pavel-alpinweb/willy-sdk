export interface IIntervalTimer {
    tick(deltaTimeMS: number): boolean;
    getElapsedSeconds(): number;
    getDurationMs(): number;
    resetElapsed(): void;
}

export interface ITimestampTimer {
    check(gameTotalMs: number): boolean;
    checkThenReset(gameTotalMs: number): boolean;
    getElapsedSeconds(gameTotalMs: number): number;
    getDurationMs(): number;
    reset(gameTotalMs: number): void;
}

export class IntervalTimer implements IIntervalTimer {
    private readonly durationMs: number;
    private elapsedMs = 0;

    static ofSeconds(seconds: number): IntervalTimer {
        return new IntervalTimer(seconds * 1000);
    }

    static ofMillis(millis: number): IntervalTimer {
        return new IntervalTimer(millis);
    }

    constructor(durationMs: number) {
        this.durationMs = durationMs;
    }

    tick(deltaTimeMS: number): boolean {
        this.elapsedMs += deltaTimeMS;
        if (this.elapsedMs >= this.durationMs) {
            this.elapsedMs = this.elapsedMs - this.durationMs;
            return true;
        }
        return false;
    }

    getElapsedSeconds(): number {
        return this.elapsedMs / 1000;
    }

    getDurationMs(): number {
        return this.durationMs;
    }

    resetElapsed(): void {
        this.elapsedMs = 0;
    }
}

export class TimestampTimer implements ITimestampTimer {
    private readonly durationMs: number;
    private lastTimestamp = 0;

    static ofSeconds(seconds: number): TimestampTimer {
        return new TimestampTimer(seconds * 1000);
    }

    static ofMillis(millis: number): TimestampTimer {
        return new TimestampTimer(millis);
    }

    constructor(durationMs: number) {
        this.durationMs = durationMs;
    }

    check(gameTotalMs: number): boolean {
        return gameTotalMs - this.lastTimestamp >= this.durationMs;
    }

    checkThenReset(gameTotalMs: number): boolean {
        if (this.check(gameTotalMs)) {
            this.lastTimestamp = gameTotalMs;
            return true;
        }
        return false;
    }

    getElapsedSeconds(gameTotalMs: number): number {
        return (gameTotalMs - this.lastTimestamp) / 1000;
    }

    getDurationMs(): number {
        return this.durationMs;
    }

    reset(gameTotalMs: number): void {
        this.lastTimestamp = gameTotalMs;
    }
}