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
    Resize: 'Resize'
} as const);

export type InputEvent = (typeof InputEvents)[keyof typeof InputEvents];

export interface IDOMEventUtil {
    on<K extends keyof WindowEventMap>(
        domContainer: Window,
        domEventName: K,
        callback: (event: WindowEventMap[K]) => void
    ): void;
    on<K extends keyof DocumentEventMap>(
        domContainer: Document,
        domEventName: K,
        callback: (event: DocumentEventMap[K]) => void
    ): void;
    on<K extends keyof HTMLElementEventMap>(
        domContainer: HTMLElement,
        domEventName: K,
        callback: (event: HTMLElementEventMap[K]) => void
    ): void;
    on(domContainer: EventTarget, domEventName: string, callback: EventListenerOrEventListenerObject): void;
    removeAllListeners(): void;
}

export interface IEventManager<TEvent = unknown, TEventName extends string = InputEvent | (string & {})> {
    registerInbox(eventBoxName: string, ...eventNames: TEventName[]): void;
    pushEvent(eventName: TEventName, event: TEvent): void;
    hasEvent(eventBoxName: string, eventName: TEventName): boolean;
    pullEvent<T extends TEvent = TEvent>(eventBoxName: string, eventName: TEventName): T | null;
    clearEvent(eventBoxName: string, eventName: TEventName): void;
    clearEventForAll(eventName: TEventName): void;
    clearAll(): void;
}

export class DOMEventUtil implements IDOMEventUtil {
    private domEventsAbortController: AbortController;

    constructor() {
        this.domEventsAbortController = new AbortController();
    }

    on<K extends keyof WindowEventMap>(
        domContainer: Window,
        domEventName: K,
        callback: (event: WindowEventMap[K]) => void
    ): void;
    on<K extends keyof DocumentEventMap>(
        domContainer: Document,
        domEventName: K,
        callback: (event: DocumentEventMap[K]) => void
    ): void;
    on<K extends keyof HTMLElementEventMap>(
        domContainer: HTMLElement,
        domEventName: K,
        callback: (event: HTMLElementEventMap[K]) => void
    ): void;
    on(domContainer: EventTarget, domEventName: string, callback: EventListenerOrEventListenerObject): void;
    on(
        domContainer: EventTarget,
        domEventName: string,
        callback: EventListenerOrEventListenerObject | ((event: never) => void)
    ): void {
        domContainer.addEventListener(domEventName, callback as EventListenerOrEventListenerObject, {
            signal: this.domEventsAbortController.signal
        });
    }

    removeAllListeners(): void {
        this.domEventsAbortController.abort();
        this.domEventsAbortController = new AbortController();
    }
}

export class EventManager<TEvent = unknown, TEventName extends string = InputEvent | (string & {})>
    implements IEventManager<TEvent, TEventName> {
    private eventToInputBoxes: Record<string, Record<string, TEvent | null>> = {};

    constructor() {
        this.clearAll();
    }

    registerInbox(eventBoxName: string, ...eventNames: TEventName[]): void {
        for (const eventName of eventNames) {
            const inputBoxes = (this.eventToInputBoxes[eventName] ??= {});
            inputBoxes[eventBoxName] = null;
        }
    }

    pushEvent(eventName: TEventName, event: TEvent): void {
        const inputBoxes = (this.eventToInputBoxes[eventName] ??= {});
        Object.keys(inputBoxes).forEach(eventBoxName => inputBoxes[eventBoxName] = event);
    }

    hasEvent(eventBoxName: string, eventName: TEventName): boolean {
        const inputBoxes = this.eventToInputBoxes[eventName];
        return Boolean(inputBoxes && inputBoxes[eventBoxName] != null);
    }

    pullEvent<T extends TEvent = TEvent>(eventBoxName: string, eventName: TEventName): T | null {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (!inputBoxes) return null;

        const result = inputBoxes[eventBoxName];
        inputBoxes[eventBoxName] = null;
        return (result as T | null | undefined) ?? null;
    }

    clearEvent(eventBoxName: string, eventName: TEventName): void {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (inputBoxes) inputBoxes[eventBoxName] = null;
    }

    clearEventForAll(eventName: TEventName): void {
        const inputBoxes = this.eventToInputBoxes[eventName];
        if (inputBoxes) Object.keys(inputBoxes).forEach(eventBoxName => inputBoxes[eventBoxName] = null);
    }

    clearAll(): void {
        this.eventToInputBoxes = {};
    }
}