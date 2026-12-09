export interface ISizeUnitsConverterConfig {
    tileWidth: number;
    tileHeight: number;
    chunkSizeInTile: number;
    worldWidthInChunk: number;
    worldHeightInChunk: number;
}

export interface ISizeUnitsConverter {
    readonly tileWidth: number;
    readonly tileHeight: number;
    readonly chunkSizeInTile: number;
    readonly worldWidthInChunk: number;
    readonly worldHeightInChunk: number;

    worldWidthInPixels(): number;
    worldHeightInPixels(): number;
    chunkWidthInPixels(): number;
    chunkHeightInPixels(): number;
    tileWidthInPixels(): number;
    tileHeightInPixels(): number;

    chunkAreaInTiles(): number;
    worldAreaInChunks(): number;

    chunkXFromTileX(tileX: number): number;
    chunkYFromTileY(tileY: number): number;
    chunkXFromPixelX(pixelX: number): number;
    chunkYFromPixelY(pixelY: number): number;
    tileXFromPixelX(pixelX: number): number;
    tileYFromPixelY(pixelY: number): number;

    leftTileOfChunk(chunkX: number): number;
    topTileOfChunk(chunkY: number): number;
    leftPixelOfChunk(chunkX: number): number;
    topPixelOfChunk(chunkY: number): number;
    rightPixelOfChunk(chunkX: number): number;
    bottomPixelOfChunk(chunkY: number): number;
    leftPixelOfTile(tileX: number): number;
    topPixelOfTile(tileY: number): number;
    centerPixelXOfTile(tileX: number): number;
    centerPixelYOfTile(tileY: number): number;
    leftChunkOfWorldFromPixelX(pixelX: number): number;
    topChunkOfWorldFromPixelY(pixelY: number): number;
}

export class SizeUnitsConverter implements ISizeUnitsConverter {
    public readonly tileWidth: number;
    public readonly tileHeight: number;
    public readonly chunkSizeInTile: number;
    public readonly worldWidthInChunk: number;
    public readonly worldHeightInChunk: number;

    constructor(sizeUnitsConverterConfig: ISizeUnitsConverterConfig) {
        this.tileWidth = sizeUnitsConverterConfig.tileWidth;
        this.tileHeight = sizeUnitsConverterConfig.tileHeight;
        this.chunkSizeInTile = sizeUnitsConverterConfig.chunkSizeInTile;
        this.worldWidthInChunk = sizeUnitsConverterConfig.worldWidthInChunk;
        this.worldHeightInChunk = sizeUnitsConverterConfig.worldHeightInChunk;
    }

    worldWidthInPixels(): number {
        return this.chunkWidthInPixels() * this.worldWidthInChunk;
    }

    worldHeightInPixels(): number {
        return this.chunkHeightInPixels() * this.worldHeightInChunk;
    }

    chunkWidthInPixels(): number {
        return this.chunkSizeInTile * this.tileWidth;
    }

    chunkHeightInPixels(): number {
        return this.chunkSizeInTile * this.tileHeight;
    }

    tileWidthInPixels(): number {
        return this.tileWidth;
    }

    tileHeightInPixels(): number {
        return this.tileHeight;
    }

    chunkAreaInTiles(): number {
        return this.chunkSizeInTile * this.chunkSizeInTile;
    }

    worldAreaInChunks(): number {
        return this.worldWidthInChunk * this.worldHeightInChunk;
    }

    chunkXFromTileX(tileX: number): number {
        return Math.floor(tileX / this.chunkSizeInTile);
    }

    chunkYFromTileY(tileY: number): number {
        return Math.floor(tileY / this.chunkSizeInTile);
    }

    chunkXFromPixelX(pixelX: number): number {
        return Math.floor(pixelX / this.chunkWidthInPixels());
    }

    chunkYFromPixelY(pixelY: number): number {
        return Math.floor(pixelY / this.chunkHeightInPixels());
    }

    tileXFromPixelX(pixelX: number): number {
        return Math.floor(pixelX / this.tileWidth);
    }

    tileYFromPixelY(pixelY: number): number {
        return Math.floor(pixelY / this.tileHeight);
    }

    leftTileOfChunk(chunkX: number): number {
        return chunkX * this.chunkSizeInTile;
    }

    topTileOfChunk(chunkY: number): number {
        return chunkY * this.chunkSizeInTile;
    }

    leftPixelOfChunk(chunkX: number): number {
        return chunkX * this.chunkWidthInPixels();
    }

    topPixelOfChunk(chunkY: number): number {
        return chunkY * this.chunkHeightInPixels();
    }

    rightPixelOfChunk(chunkX: number): number {
        return this.leftPixelOfChunk(chunkX) + this.chunkWidthInPixels();
    }

    bottomPixelOfChunk(chunkY: number): number {
        return this.topPixelOfChunk(chunkY) + this.chunkHeightInPixels();
    }

    leftPixelOfTile(tileX: number): number {
        return tileX * this.tileWidth;
    }

    topPixelOfTile(tileY: number): number {
        return tileY * this.tileHeight;
    }

    centerPixelXOfTile(tileX: number): number {
        return tileX * this.tileWidth + this.tileWidth / 2;
    }

    centerPixelYOfTile(tileY: number): number {
        return tileY * this.tileHeight + this.tileHeight / 2;
    }

    leftChunkOfWorldFromPixelX(pixelX: number): number {
        const chunkX = this.chunkXFromPixelX(pixelX);
        return chunkX - Math.floor(this.worldWidthInChunk / 2);
    }

    topChunkOfWorldFromPixelY(pixelY: number): number {
        const chunkY = this.chunkYFromPixelY(pixelY);
        return chunkY - Math.floor(this.worldHeightInChunk / 2);
    }
}