export function inRange(value: number, min: number, max: number): boolean {
    return value >= min && value <= max;
}

export function randomIntegerInRange(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}