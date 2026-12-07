export interface IUnorderedPool<T extends object> {
    acquire(factoryCallback: () => T): T;
    release(item: T | null | undefined): boolean;
    getUsed(index: number): T | undefined;
    getCountUsedItems(): number;
    getCountUnusedItems(): number;
    getCountAllItems(): number;
    forEachUsed(callback: (item: T, index: number) => void): void;
    copyUsedItemsTo(targetArray: T[]): void;
}

type IndexedObject = Record<symbol, number>;

export interface IDenseArray<T extends object> {
    addLast(item: T | null | undefined): boolean;
    quickRemove(item: T | null | undefined): boolean;
    clear(): void;
    get(index: number): T | undefined;
    forEach(callback: (item: T, index: number) => void): void;
    getSize(): number;
    contain(item: T | null | undefined): boolean;
    copyTo(targetArray: T[]): void;
}


export class UnorderedPool<T extends object> implements IUnorderedPool<T> {
    readonly #usedItems: IDenseArray<T> = new DenseArray<T>();
    readonly #unusedItems: T[] = [];

    acquire(factoryCallback: () => T): T {
        const item = this.#unusedItems.pop() ?? factoryCallback();
        this.#usedItems.addLast(item);
        return item;
    }

    release(item: T | null | undefined): boolean {
        const itemExist = this.#usedItems.quickRemove(item);
        if (itemExist) this.#unusedItems.push(item!);
        return itemExist;
    }

    getUsed(index: number): T | undefined {
        return this.#usedItems.get(index);
    }

    getCountUsedItems(): number {
        return this.#usedItems.getSize();
    }

    getCountUnusedItems(): number {
        return this.#unusedItems.length;
    }

    getCountAllItems(): number {
        return this.#usedItems.getSize() + this.#unusedItems.length;
    }

    forEachUsed(callback: (item: T, index: number) => void): void {
        this.#usedItems.forEach(callback);
    }

    copyUsedItemsTo(targetArray: T[]): void {
        this.#usedItems.copyTo(targetArray);
    }
}

export class DenseArray<T extends object> implements IDenseArray<T> {
    readonly #innerArray: T[] = [];
    readonly #indexInArray: symbol = Symbol('indexInArray');

    addLast(item: T | null | undefined): boolean {
        if(item && !this.contain(item)) {
            this.#setItemIndex(item, this.#innerArray.length);
            this.#innerArray.push(item);
            return true;
        }
        return false;
    }

    quickRemove(item: T | null | undefined): boolean {
        if(this.contain(item)) {
            const itemIndex = this.#getItemIndex(item!);
            const lastItem = this.#innerArray.at(-1);
            this.#setItemIndex(lastItem!, itemIndex);
            this.#innerArray[itemIndex] = lastItem!;
            this.#innerArray.pop();
            return true;
        }
        return false;
    }

    clear(): void {
        this.#innerArray.length = 0;
    }

    get(index: number): T | undefined {
        return this.#innerArray[index];
    }

    forEach(callback: (item: T, index: number) => void): void {
        for(let i = this.#innerArray.length - 1; i >= 0; i--) {
            callback(this.#innerArray[i], i);
        }
    }

    getSize(): number {
        return this.#innerArray.length;
    }

    contain(item: T | null | undefined): boolean {
        return item != null && this.#innerArray[this.#getItemIndex(item)] === item;
    }

    copyTo(targetArray: T[]): void {
        targetArray.push(...this.#innerArray);
    }


    #getItemIndex(item: T): number {
        return (item as IndexedObject)[this.#indexInArray];
    }

    #setItemIndex(item: T, index: number): void {
        (item as IndexedObject)[this.#indexInArray] = index;
    }
}
