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
    Resize: 'Resize',
} as const);

export type InputEvent = typeof InputEvents[keyof typeof InputEvents];

export interface IEventManager<TEvent extends string = InputEvent> {
    registerInbox(eventBoxName: string, ...eventNames: TEvent[]): void;
    unregisterInbox(eventBoxName: string): void;
    pushEvent<TPayload = unknown>(eventName: TEvent, event: TPayload): void;
    hasEvent(eventBoxName: string, eventName: TEvent): boolean;
    pullEvent<TPayload = unknown>(eventBoxName: string, eventName: TEvent): TPayload | null;
    clearEvent(eventBoxName: string, eventName: TEvent): void;
    clearEventForAll(eventName: TEvent): void;
    clearAllEvents(): void;
    clearAll(): void;
}

export class EventManager<TEvent extends string = InputEvent> implements IEventManager<TEvent> {
    private eventToInputBoxes: Partial<Record<TEvent, Record<string, unknown>>> = {};

    constructor() {
        this.clearAll();
    }

    public registerInbox(eventBoxName: string, ...eventNames: TEvent[]): void {
        for (const eventName of eventNames) {
            const inputBoxes = (this.eventToInputBoxes[eventName] ??= {});
            inputBoxes[eventBoxName] = null;
        }
    }

    public unregisterInbox(eventBoxName: string): void {
        for (const [eventName, inputBoxes] of Object.entries(this.eventToInputBoxes) as [
            TEvent,
                Record<string, unknown> | undefined,
        ][]) {
            if (!inputBoxes) continue;

            delete inputBoxes[eventBoxName];
            if (Object.keys(inputBoxes).length === 0) {
                delete this.eventToInputBoxes[eventName];
            }
        }
    }

    public pushEvent<TPayload = unknown>(eventName: TEvent, event: TPayload): void {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (inputBoxes) {
            Object.keys(inputBoxes).forEach((eventBoxName) => {
                inputBoxes[eventBoxName] = event;
            });
        }
    }

    public hasEvent(eventBoxName: string, eventName: TEvent): boolean {
        const inputBoxes = this.eventToInputBoxes[eventName];
        return inputBoxes?.[eventBoxName] != null;
    }

    public pullEvent<TPayload = unknown>(eventBoxName: string, eventName: TEvent): TPayload | null {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (!inputBoxes) return null;

        const result = (inputBoxes[eventBoxName] as TPayload | null) ?? null;
        inputBoxes[eventBoxName] = null;
        return result;
    }

    public clearEvent(eventBoxName: string, eventName: TEvent): void {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (inputBoxes) {
            inputBoxes[eventBoxName] = null;
        }
    }

    public clearEventForAll(eventName: TEvent): void {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (inputBoxes) {
            Object.keys(inputBoxes).forEach((eventBoxName) => {
                inputBoxes[eventBoxName] = null;
            });
        }
    }

    public clearAllEvents(): void {
        for (const inputBoxes of Object.values(this.eventToInputBoxes) as (
            | Record<string, unknown>
            | undefined
            )[]) {
            if (!inputBoxes) continue;
            Object.keys(inputBoxes).forEach((eventBoxName) => {
                inputBoxes[eventBoxName] = null;
            });
        }
    }

    public clearAll(): void {
        this.eventToInputBoxes = {};
    }
}