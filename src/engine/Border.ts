import type { ISizeUnitsConverter } from './SizeUnitsConverter';

export interface IBorder {
    readonly chunkTop: number;
    readonly chunkLeft: number;
    readonly chunkBottom: number;
    readonly chunkRight: number;
    readonly pixelTop: number;
    readonly pixelLeft: number;
    readonly pixelBottom: number;
    readonly pixelRight: number;

    copyThenShiftCenterToPixel(pixelX: number, pixelY: number): IBorder;
    localChunkXFromGlobalChunkX(globalChunkX: number): number;
    localChunkYFromGlobalChunkY(globalChunkY: number): number;
    localPixelXFromGlobalPixelX(globalPixelX: number): number;
    localPixelYFromGlobalPixelY(globalPixelY: number): number;
    localLeftPixelOfChunkFromGlobalChunkX(chunkX: number): number;
    localTopPixelOfChunkFromGlobalChunkY(chunkY: number): number;
    isPixelInBorder(globalPixelX: number, globalPixelY: number): boolean;
    isChunkInBorder(globalChunkX: number, globalChunkY: number): boolean;
    checkDistanceToBorder(globalPixelX: number, globalPixelY: number, distanceInChunks: number): boolean;
    getSizeUnitsConverter(): ISizeUnitsConverter;
}

export class Border implements IBorder {
    readonly chunkTop: number;
    readonly chunkLeft: number;
    readonly chunkBottom: number;
    readonly chunkRight: number;
    readonly pixelTop: number;
    readonly pixelLeft: number;
    readonly pixelBottom: number;
    readonly pixelRight: number;
    private readonly sizeUnitsConverter: ISizeUnitsConverter;

    constructor(sizeUnitsConverter: ISizeUnitsConverter, chunkLeft: number = 0, chunkTop: number = 0) {
        this.chunkTop = chunkTop;
        this.chunkLeft = chunkLeft;
        this.chunkBottom = chunkTop + sizeUnitsConverter.worldHeightInChunk;
        this.chunkRight = chunkLeft + sizeUnitsConverter.worldWidthInChunk;
        this.pixelTop = sizeUnitsConverter.topPixelOfChunk(this.chunkTop);
        this.pixelLeft = sizeUnitsConverter.leftPixelOfChunk(this.chunkLeft);
        this.pixelBottom = sizeUnitsConverter.topPixelOfChunk(this.chunkBottom);
        this.pixelRight = sizeUnitsConverter.leftPixelOfChunk(this.chunkRight);
        this.sizeUnitsConverter = sizeUnitsConverter;
    }

    copyThenShiftCenterToPixel(pixelX: number, pixelY: number): IBorder {
        const leftChunk = this.sizeUnitsConverter.leftChunkOfWorldFromPixelX(pixelX);
        const topChunk = this.sizeUnitsConverter.topChunkOfWorldFromPixelY(pixelY);
        return new Border(this.sizeUnitsConverter, leftChunk, topChunk);
    }

    localChunkXFromGlobalChunkX(globalChunkX: number): number {
        return globalChunkX - this.chunkLeft;
    }

    localChunkYFromGlobalChunkY(globalChunkY: number): number {
        return globalChunkY - this.chunkTop;
    }

    localPixelXFromGlobalPixelX(globalPixelX: number): number {
        return globalPixelX - this.pixelLeft;
    }

    localPixelYFromGlobalPixelY(globalPixelY: number): number {
        return globalPixelY - this.pixelTop;
    }

    localLeftPixelOfChunkFromGlobalChunkX(chunkX: number): number {
        const globalLeftPixelOfChunk = this.sizeUnitsConverter.leftPixelOfChunk(chunkX);
        return this.localPixelXFromGlobalPixelX(globalLeftPixelOfChunk);
    }

    localTopPixelOfChunkFromGlobalChunkY(chunkY: number): number {
        const globalTopPixelOfChunk = this.sizeUnitsConverter.topPixelOfChunk(chunkY);
        return this.localPixelYFromGlobalPixelY(globalTopPixelOfChunk);
    }

    isPixelInBorder(globalPixelX: number, globalPixelY: number): boolean {
        return globalPixelX >= this.pixelLeft
            && globalPixelX < this.pixelRight
            && globalPixelY >= this.pixelTop
            && globalPixelY < this.pixelBottom;
    }

    isChunkInBorder(globalChunkX: number, globalChunkY: number): boolean {
        return globalChunkY >= this.chunkTop
            && globalChunkY < this.chunkBottom
            && globalChunkX >= this.chunkLeft
            && globalChunkX < this.chunkRight;
    }

    checkDistanceToBorder(globalPixelX: number, globalPixelY: number, distanceInChunks: number): boolean {
        const horizontalDistanceInPixels = distanceInChunks * this.sizeUnitsConverter.chunkWidthInPixels();
        const verticalDistanceInPixels = distanceInChunks * this.sizeUnitsConverter.chunkHeightInPixels();
        return globalPixelX - this.pixelLeft < horizontalDistanceInPixels
            || this.pixelRight - globalPixelX < horizontalDistanceInPixels
            || globalPixelY - this.pixelTop < verticalDistanceInPixels
            || this.pixelBottom - globalPixelY < verticalDistanceInPixels;
    }

    getSizeUnitsConverter(): ISizeUnitsConverter {
        return this.sizeUnitsConverter;
    }
}