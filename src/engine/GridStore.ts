import { type Container } from 'pixi.js';
import { type IBorder } from './Border';
import { type ISizeUnitsConverter } from './SizeUnitsConverter';

export interface IShiftBorderResult<TObj = unknown, TTile = unknown> {
    newBorder: IBorder;
    oldBorder: IBorder;
    createdChunks: IChunk<TObj, TTile>[];
    removedChunks: IChunk<TObj, TTile>[];
    retainedChunks: IChunk<TObj, TTile>[];
}

export interface IGridStore<TObj = unknown, TTile = unknown> {
    readonly chunks: readonly IChunk<TObj, TTile>[];
    getChunk(chunkX: number, chunkY: number): IChunk<TObj, TTile> | null;
    getChunkByPixel(pixelX: number, pixelY: number): IChunk<TObj, TTile> | null;
    getTile(globalTileX: number, globalTileY: number, layerName: string): TTile | null;
    getTileByPixel(pixelX: number, pixelY: number, layerName: string): TTile | null;
    shiftCenterToPixel(pixelX: number, pixelY: number): IShiftBorderResult<TObj, TTile>;
    forEachChunkInChunkRadius(
        centerChunkX: number,
        centerChunkY: number,
        radiusInChunk: number,
        callback: (chunk: IChunk<TObj, TTile>) => void
    ): void;
    getBorder(): IBorder;
}

export interface IChunk<TObj = unknown, TTile = unknown> {
    readonly chunkY: number;
    readonly chunkX: number;
    readonly sizeInTile: number;
    readonly tileLeft: number;
    readonly tileTop: number;
    readonly pixelTop: number;
    readonly pixelLeft: number;
    readonly pixelBottom: number;
    readonly pixelRight: number;
    tileSpritesContainer?: Container;

    addObj(obj: TObj, objType: string): void;
    removeObj(obj: TObj, objType: string): void;
    countObjsByTypeInChunk(objType: string): number;
    forEachObj(callback: (obj: TObj, objType: string) => void): void;
    forEachObjWithType(objType: string, callback: (obj: TObj, objType: string) => void): void;
    getTile(localTileX: number, localTileY: number, layerName: string): TTile | undefined;
    setTile(localTileX: number, localTileY: number, layerName: string, tile: TTile): void;
    forEachTile(
        callback: (
            globalTileX: number,
            globalTileY: number,
            localTileX: number,
            localTileY: number,
            layerName: string,
            tile: TTile
        ) => void
    ): void;
    forEachTileCoords(
        callback: (globalTileX: number, globalTileY: number, localTileX: number, localTileY: number) => void
    ): void;
}

export class GridStore<TObj = unknown, TTile = unknown> implements IGridStore<TObj, TTile> {
    private border: IBorder;
    #chunks: IChunk<TObj, TTile>[] = [];

    constructor(border: IBorder) {
        this.border = border;
        this.#shiftToBorder(this.border);
    }

    public get chunks(): readonly IChunk<TObj, TTile>[] {
        return this.#chunks;
    }

    getChunk(chunkX: number, chunkY: number): IChunk<TObj, TTile> | null {
        if (!this.border.isChunkInBorder(chunkX, chunkY)) {
            return null;
        }

        const localChunkX = this.border.localChunkXFromGlobalChunkX(chunkX);
        const localChunkY = this.border.localChunkYFromGlobalChunkY(chunkY);
        const index = localChunkX + localChunkY * this.border.getSizeUnitsConverter().worldWidthInChunk;
        return this.#chunks[index] ?? null;
    }

    getChunkByPixel(pixelX: number, pixelY: number): IChunk<TObj, TTile> | null {
        const sizeUnitsConverter = this.border.getSizeUnitsConverter();
        const chunkX = sizeUnitsConverter.chunkXFromPixelX(pixelX);
        const chunkY = sizeUnitsConverter.chunkYFromPixelY(pixelY);
        return this.getChunk(chunkX, chunkY);
    }

    getTile(globalTileX: number, globalTileY: number, layerName: string): TTile | null {
        const sizeUnitsConverter = this.border.getSizeUnitsConverter();
        const chunkX = sizeUnitsConverter.chunkXFromTileX(globalTileX);
        const chunkY = sizeUnitsConverter.chunkYFromTileY(globalTileY);
        const chunk = this.getChunk(chunkX, chunkY);
        if (!chunk) {
            return null;
        }

        return chunk.getTile(globalTileX - chunk.tileLeft, globalTileY - chunk.tileTop, layerName) ?? null;
    }

    getTileByPixel(pixelX: number, pixelY: number, layerName: string): TTile | null {
        const chunk = this.getChunkByPixel(pixelX, pixelY);
        if (!chunk) {
            return null;
        }

        const sizeUnitsConverter = this.border.getSizeUnitsConverter();
        const localTileX = sizeUnitsConverter.tileXFromPixelX(pixelX - chunk.pixelLeft);
        const localTileY = sizeUnitsConverter.tileYFromPixelY(pixelY - chunk.pixelTop);
        return chunk.getTile(localTileX, localTileY, layerName) ?? null;
    }

    shiftCenterToPixel(pixelX: number, pixelY: number): IShiftBorderResult<TObj, TTile> {
        const newBorder = this.border.copyThenShiftCenterToPixel(pixelX, pixelY);
        return this.#shiftToBorder(newBorder);
    }

    forEachChunkInChunkRadius(
        centerChunkX: number,
        centerChunkY: number,
        radiusInChunk: number,
        callback: (chunk: IChunk<TObj, TTile>) => void
    ): void {
        for (let x = centerChunkX - radiusInChunk; x <= centerChunkX + radiusInChunk; x++) {
            for (let y = centerChunkY - radiusInChunk; y <= centerChunkY + radiusInChunk; y++) {
                const chunk = this.getChunk(x, y);
                if (chunk) {
                    callback(chunk);
                }
            }
        }
    }

    getBorder(): IBorder {
        return this.border;
    }

    #shiftToBorder(newBorder: IBorder): IShiftBorderResult<TObj, TTile> {
        const allChunks: IChunk<TObj, TTile>[] = [];
        const createdChunks: IChunk<TObj, TTile>[] = [];
        const removedChunks: IChunk<TObj, TTile>[] = [];
        const retainedChunks: IChunk<TObj, TTile>[] = [];

        const sizeUnitsConverter = this.border.getSizeUnitsConverter();
        for (let y = 0; y < sizeUnitsConverter.worldHeightInChunk; y++) {
            for (let x = 0; x < sizeUnitsConverter.worldWidthInChunk; x++) {
                let chunk = this.getChunk(x + newBorder.chunkLeft, y + newBorder.chunkTop);
                if (!chunk) {
                    chunk = new Chunk<TObj, TTile>(
                        sizeUnitsConverter,
                        x + newBorder.chunkLeft,
                        y + newBorder.chunkTop
                    );
                    createdChunks.push(chunk);
                } else {
                    retainedChunks.push(chunk);
                }
                allChunks.push(chunk);
            }
        }

        const oldBorder = this.border;
        this.border = newBorder;

        for (const chunk of this.#chunks) {
            if (!newBorder.isChunkInBorder(chunk.chunkX, chunk.chunkY)) {
                removedChunks.push(chunk);
            }
        }

        this.#chunks = allChunks;

        return { newBorder, oldBorder, createdChunks, removedChunks, retainedChunks };
    }
}

export class Chunk<TObj = unknown, TTile = unknown> implements IChunk<TObj, TTile> {
    readonly chunkY: number;
    readonly chunkX: number;
    readonly sizeInTile: number;
    readonly tileLeft: number;
    readonly tileTop: number;
    readonly pixelTop: number;
    readonly pixelLeft: number;
    readonly pixelBottom: number;
    readonly pixelRight: number;
    public tileSpritesContainer?: Container;

    private readonly objectsByType: Record<string, TObj[]> = {};
    private readonly tiles: Array<Record<string, TTile> | undefined> = [];

    constructor(sizeUnitsConverter: ISizeUnitsConverter, chunkX: number, chunkY: number) {
        this.chunkY = chunkY;
        this.chunkX = chunkX;
        this.sizeInTile = sizeUnitsConverter.chunkSizeInTile;
        this.tileLeft = sizeUnitsConverter.leftTileOfChunk(chunkX);
        this.tileTop = sizeUnitsConverter.topTileOfChunk(chunkY);
        this.pixelTop = sizeUnitsConverter.topPixelOfChunk(chunkY);
        this.pixelLeft = sizeUnitsConverter.leftPixelOfChunk(chunkX);
        this.pixelBottom = sizeUnitsConverter.bottomPixelOfChunk(chunkY);
        this.pixelRight = sizeUnitsConverter.rightPixelOfChunk(chunkX);
    }

    addObj(obj: TObj, objType: string): void {
        const objects = (this.objectsByType[objType] ??= []);
        objects.push(obj);
    }

    removeObj(obj: TObj, objType: string): void {
        const array = this.objectsByType[objType];
        if (!array) {
            return;
        }

        const index = array.indexOf(obj);
        if (index > -1) {
            array.splice(index, 1);
        }
    }

    countObjsByTypeInChunk(objType: string): number {
        return this.objectsByType[objType]?.length ?? 0;
    }

    forEachObj(callback: (obj: TObj, objType: string) => void): void {
        for (const objType of Object.keys(this.objectsByType)) {
            this.forEachObjWithType(objType, callback);
        }
    }

    forEachObjWithType(objType: string, callback: (obj: TObj, objType: string) => void): void {
        const objects = (this.objectsByType[objType] ??= []);
        for (let i = objects.length - 1; i >= 0; --i) {
            callback(objects[i], objType);
        }
    }

    getTile(localTileX: number, localTileY: number, layerName: string): TTile | undefined {
        const index = this.#getTileContainerIndex(localTileX, localTileY);
        return this.tiles[index]?.[layerName];
    }

    setTile(localTileX: number, localTileY: number, layerName: string, tile: TTile): void {
        const index = this.#getTileContainerIndex(localTileX, localTileY);
        const tileContainer = (this.tiles[index] ??= {});
        tileContainer[layerName] = tile;
    }

    forEachTile(
        callback: (
            globalTileX: number,
            globalTileY: number,
            localTileX: number,
            localTileY: number,
            layerName: string,
            tile: TTile
        ) => void
    ): void {
        this.forEachTileCoords((globalTileX, globalTileY, localTileX, localTileY) => {
            const index = this.#getTileContainerIndex(localTileX, localTileY);
            const tileContainer = this.tiles[index];
            if (!tileContainer) {
                return;
            }

            for (const layerName of Object.keys(tileContainer)) {
                callback(globalTileX, globalTileY, localTileX, localTileY, layerName, tileContainer[layerName]);
            }
        });
    }

    forEachTileCoords(
        callback: (globalTileX: number, globalTileY: number, localTileX: number, localTileY: number) => void
    ): void {
        for (let y = 0; y < this.sizeInTile; y++) {
            for (let x = 0; x < this.sizeInTile; x++) {
                callback(this.tileLeft + x, this.tileTop + y, x, y);
            }
        }
    }

    #getTileContainerIndex(localTileX: number, localTileY: number): number {
        return localTileX + localTileY * this.sizeInTile;
    }
}