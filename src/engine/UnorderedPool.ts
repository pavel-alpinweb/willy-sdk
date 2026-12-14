export interface IPoolManager {
    acquire<T extends object>(type: string, factoryCallback: () => T): T;
    release<T extends object>(type: string, item: T): boolean;
    forEachUsed<T extends object>(type: string, callback: (item: T, index: number) => void): void;
    copyUsedItemsTo<T extends object>(typeOrTypes: string | readonly string[], targetArray: T[]): void;
    clear(): void;
}

export interface IUnorderedPool<T extends object> {
    acquire(factoryCallback: () => T): T;
    release(item: T): boolean;
    getUsed(index: number): T | undefined;
    getCountUsedItems(): number;
    getCountUnusedItems(): number;
    getCountAllItems(): number;
    forEachUsed(callback: (item: T, index: number) => void): void;
    copyUsedItemsTo(targetArray: T[]): void;
}

export interface IDenseArray<T extends object> {
    addLast(item: T): boolean;
    quickRemove(item: T): boolean;
    clear(): void;
    get(index: number): T | undefined;
    forEach(callback: (item: T, index: number) => void): void;
    getSize(): number;
    contain(item: T): boolean;
    copyTo(targetArray: T[]): void;
}

export class PoolManager implements IPoolManager {
    #allPools: Record<string, IUnorderedPool<object> | undefined>;

    constructor() {
        this.#allPools = {};
    }

    public acquire<T extends object>(type: string, factoryCallback: () => T): T {
        const pool = (this.#allPools[type] ??=
            new UnorderedPool<T>() as unknown as IUnorderedPool<object>) as unknown as IUnorderedPool<T>;
        return pool.acquire(factoryCallback);
    }

    public release<T extends object>(type: string, item: T): boolean {
        return this.#allPools[type]?.release(item) ?? false;
    }

    public forEachUsed<T extends object>(type: string, callback: (item: T, index: number) => void): void {
        (this.#allPools[type] as unknown as IUnorderedPool<T> | undefined)?.forEachUsed(callback);
    }

    public copyUsedItemsTo<T extends object>(
        typeOrTypes: string | readonly string[],
        targetArray: T[],
    ): void {
        if (typeof typeOrTypes === 'string') {
            (this.#allPools[typeOrTypes] as unknown as IUnorderedPool<T> | undefined)?.copyUsedItemsTo(
                targetArray,
            );
        } else {
            for (const type of typeOrTypes) {
                (this.#allPools[type] as unknown as IUnorderedPool<T> | undefined)?.copyUsedItemsTo(
                    targetArray,
                );
            }
        }
    }

    public clear(): void {
        this.#allPools = {};
    }
}

export class UnorderedPool<T extends object> implements IUnorderedPool<T> {
    #usedItems: IDenseArray<T>;
    #unusedItems: T[];

    constructor() {
        this.#usedItems = new DenseArray<T>();
        this.#unusedItems = [];
    }

    public acquire(factoryCallback: () => T): T {
        const item = this.#unusedItems.pop() ?? factoryCallback();
        this.#usedItems.addLast(item);
        return item;
    }

    public release(item: T): boolean {
        const itemExist = this.#usedItems.quickRemove(item);
        if (itemExist) this.#unusedItems.push(item);
        return itemExist;
    }

    public getUsed(index: number): T | undefined {
        return this.#usedItems.get(index);
    }

    public getCountUsedItems(): number {
        return this.#usedItems.getSize();
    }

    public getCountUnusedItems(): number {
        return this.#unusedItems.length;
    }

    public getCountAllItems(): number {
        return this.#usedItems.getSize() + this.#unusedItems.length;
    }

    public forEachUsed(callback: (item: T, index: number) => void): void {
        this.#usedItems.forEach(callback);
    }

    public copyUsedItemsTo(targetArray: T[]): void {
        this.#usedItems.copyTo(targetArray);
    }
}

export class DenseArray<T extends object> implements IDenseArray<T> {
    #innerArray: T[];
    readonly #indexInArray: symbol;

    constructor() {
        this.#innerArray = [];
        this.#indexInArray = Symbol('indexInArray');
    }

    public addLast(item: T): boolean {
        if (item && !this.contain(item)) {
            this.#setItemIndex(item, this.#innerArray.length);
            this.#innerArray.push(item);
            return true;
        }
        return false;
    }

    public quickRemove(item: T): boolean {
        if (this.contain(item)) {
            const itemIndex = this.#getItemIndex(item)!;
            const lastItem = this.#innerArray.at(-1)!;
            this.#setItemIndex(lastItem, itemIndex);
            this.#innerArray[itemIndex] = lastItem;
            this.#innerArray.pop();
            return true;
        }
        return false;
    }

    public clear(): void {
        this.#innerArray.length = 0;
    }

    public get(index: number): T | undefined {
        return this.#innerArray[index];
    }

    public forEach(callback: (item: T, index: number) => void): void {
        for (let i = this.#innerArray.length - 1; i >= 0; i--) {
            callback(this.#innerArray[i], i);
        }
    }

    public getSize(): number {
        return this.#innerArray.length;
    }

    public contain(item: T): boolean {
        const index = this.#getItemIndex(item);
        return Boolean(item) && index !== undefined && this.#innerArray[index] === item;
    }

    public copyTo(targetArray: T[]): void {
        targetArray.push(...this.#innerArray);
    }

    #getItemIndex(item: T): number | undefined {
        return (item as Record<symbol, number | undefined>)[this.#indexInArray];
    }

    #setItemIndex(item: T, index: number): void {
        (item as Record<symbol, number | undefined>)[this.#indexInArray] = index;
    }
}