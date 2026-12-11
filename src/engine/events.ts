import type { PointData } from 'pixi.js';

export const InputEvents = Object.freeze({
    KeyW: 'KeyW',
    KeyA: 'KeyA',
    KeyS: 'KeyS',
    KeyD: 'KeyD',
    KeyE: 'KeyE',
    KeyM: 'KeyM',
    PointerTap: 'PointerTap',
    PointerDown: 'PointerDown',
    PointerUp: 'PointerUp',
    PointerMove: 'PointerMove',
    PointerHold: 'PointerHold',
    Resize: 'Resize',
});

export type InputEventName = (typeof InputEvents)[keyof typeof InputEvents];

export interface PointerInputEvent {
    readonly global: PointData;
}

export type PointerTapEvent = PointerInputEvent;

export interface IEventManager<TEventName extends string = InputEventName> {
    registerInbox(eventBoxName: string, ...eventNames: TEventName[]): void;
    unregisterInbox(eventBoxName: string): void;
    pushEvent<TPayload = unknown>(eventName: TEventName, event: TPayload): void;
    hasEvent(eventBoxName: string, eventName: TEventName): boolean;
    pullEvent<TPayload = unknown>(eventBoxName: string, eventName: TEventName): TPayload | null;
    clearEvent(eventBoxName: string, eventName: TEventName): void;
    clearEventForAll(eventName: TEventName): void;
    clearAllEvents(): void;
    clearAll(): void;
}

export class EventManager<TEventName extends string = InputEventName> implements IEventManager<TEventName> {
    private eventToInputBoxes: Partial<Record<TEventName, Record<string, unknown>>> = {};

    constructor() {
        this.clearAll();
    }

    public registerInbox(eventBoxName: string, ...eventNames: TEventName[]): void {
        for (const eventName of eventNames) {
            const inputBoxes = (this.eventToInputBoxes[eventName] ??= {});
            inputBoxes[eventBoxName] = null;
        }
    }

    public unregisterInbox(eventBoxName: string): void {
        for (const [eventName, inputBoxes] of Object.entries(this.eventToInputBoxes) as [
            TEventName,
                Record<string, unknown> | undefined,
        ][]) {
            if (!inputBoxes) continue;
            delete inputBoxes[eventBoxName];
            if (Object.keys(inputBoxes).length === 0) {
                delete this.eventToInputBoxes[eventName];
            }
        }
    }

    public pushEvent<TPayload = unknown>(eventName: TEventName, event: TPayload): void {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (!inputBoxes) return;

        for (const eventBoxName of Object.keys(inputBoxes)) {
            inputBoxes[eventBoxName] = event;
        }
    }

    public hasEvent(eventBoxName: string, eventName: TEventName): boolean {
        const inputBoxes = this.eventToInputBoxes[eventName];
        return Boolean(inputBoxes && inputBoxes[eventBoxName] != null);
    }

    public pullEvent<TPayload = unknown>(
        eventBoxName: string,
        eventName: TEventName
    ): TPayload | null {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (!inputBoxes || !(eventBoxName in inputBoxes)) return null;

        const result = (inputBoxes[eventBoxName] as TPayload | null) ?? null;
        inputBoxes[eventBoxName] = null;
        return result;
    }

    public clearEvent(eventBoxName: string, eventName: TEventName): void {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (inputBoxes && eventBoxName in inputBoxes) {
            inputBoxes[eventBoxName] = null;
        }
    }

    public clearEventForAll(eventName: TEventName): void {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (!inputBoxes) return;

        for (const eventBoxName of Object.keys(inputBoxes)) {
            inputBoxes[eventBoxName] = null;
        }
    }

    public clearAllEvents(): void {
        for (const inputBoxes of Object.values(this.eventToInputBoxes) as (
            | Record<string, unknown>
            | undefined
            )[]) {
            if (!inputBoxes) continue;
            for (const eventBoxName of Object.keys(inputBoxes)) {
                inputBoxes[eventBoxName] = null;
            }
        }
    }

    public clearAll(): void {
        this.eventToInputBoxes = {};
    }
}
