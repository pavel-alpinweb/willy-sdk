import { Assets, Rectangle, Sprite, Texture } from 'pixi.js';
import type { IChunk, IGridStore } from '@/engine/GridStore';
import type { ISceneGraph } from '@/engine/SceneGraph';
import type { ISizeUnitsConverter } from '@/engine/SizeUnitsConverter';
import type { TileFrame, TileLayerData } from '@/engine/TiledParser';
import type { IPoolManager } from '@/engine/UnorderedPool';
import type { ObjectType } from '@/compositions/objectTypes';
import type { TileLayer } from '@/compositions/tileLayers';

export interface Tile {
    type: ObjectType;
    sprite: Sprite;
    x: number;
    y: number;
    layer: TileLayer;
}

export interface ITileLayerMeta {
    layerData: TileLayerData;
}

export type TileCreateCallback<
    TObj = unknown,
    TTile = unknown,
    TLayerMeta extends ITileLayerMeta = ITileLayerMeta,
> = (
    globalTileX: number,
    globalTileY: number,
    chunk: IChunk<TObj, TTile>,
    layerMeta: TLayerMeta,
    texture: Texture,
) => void;

export const tileLayersComposition = {
    createTileLayers<
        TObj = unknown,
        TTile = unknown,
        TLayerMeta extends ITileLayerMeta = ITileLayerMeta,
    >(
        layersMeta: readonly TLayerMeta[],
        gridStore: IGridStore<TObj, TTile>,
        sceneGraph: ISceneGraph,
        onCreateTile: TileCreateCallback<TObj, TTile, TLayerMeta>,
    ): void {
        const border = gridStore.getBorder();
        for (const chunk of gridStore.chunks) {
            chunk.tileSpritesContainer = sceneGraph.createTileChunkContainer(
                chunk.chunkX,
                chunk.chunkY,
                border,
            );

            for (const layerMeta of layersMeta) {
                tileLayersComposition.createTiledLayerInChunk(layerMeta, chunk, onCreateTile);
            }
        }
    },

    createTiledLayerInChunk<
        TObj = unknown,
        TTile = unknown,
        TLayerMeta extends ITileLayerMeta = ITileLayerMeta,
    >(
        layerMeta: TLayerMeta,
        chunk: IChunk<TObj, TTile>,
        onCreateTile: TileCreateCallback<TObj, TTile, TLayerMeta>,
    ): void {
        chunk.forEachTileCoords((globalTileX, globalTileY) => {
            if (
                globalTileX < 0 ||
                globalTileX >= layerMeta.layerData.widthInTile ||
                globalTileY < 0 ||
                globalTileY >= layerMeta.layerData.heightInTile
            ) {
                return;
            }

            const gid = layerMeta.layerData.tiles[globalTileX + globalTileY * layerMeta.layerData.widthInTile];
            if (gid == null) return;

            const frameData = layerMeta.layerData.frames[gid];
            if (!frameData) return;

            const texture = tileLayersComposition.getOrCreateTiledFrameTexture(frameData);
            onCreateTile(globalTileX, globalTileY, chunk, layerMeta, texture);
        });
    },

    getOrCreateTiledFrameTexture(frameData: TileFrame): Texture {
        const cacheKey = `${frameData.tilesetName}_${frameData.tileTextureLeft}_${frameData.tileTextureTop}_${frameData.tileTextureWidth}_${frameData.tileTextureHeight}`;
        let texture = Assets.cache.get<Texture | undefined>(cacheKey);
        if (!texture) {
            const tilesetTexture = Assets.get<Texture | undefined>(frameData.tilesetName);
            if (!tilesetTexture) {
                throw new Error(`Tileset texture "${frameData.tilesetName}" is not loaded.`);
            }
            const frame = new Rectangle(
                frameData.tileTextureLeft,
                frameData.tileTextureTop,
                frameData.tileTextureWidth,
                frameData.tileTextureHeight,
            );
            texture = new Texture({ source: tilesetTexture.source, frame });
            Assets.cache.set(cacheKey, texture);
        }
        return texture;
    },

    createTile<TObj = unknown>(
        globalTileX: number,
        globalTileY: number,
        tileType: ObjectType,
        layerName: TileLayer,
        texture: Texture,
        chunk: IChunk<TObj, Tile>,
        poolManager: IPoolManager,
        sizeUnitsConverter: ISizeUnitsConverter,
        sceneGraph: ISceneGraph,
    ): void {
        if (!chunk.tileSpritesContainer) {
            return;
        }

        const tile = poolManager.acquire<Tile>(tileType, () => ({
            type: tileType,
            sprite: new Sprite(),
            x: 0,
            y: 0,
            layer: layerName,
        }));
        tile.x = sizeUnitsConverter.leftPixelOfTile(globalTileX);
        tile.y = sizeUnitsConverter.topPixelOfTile(globalTileY);
        tile.layer = layerName;
        tile.sprite.texture = texture;

        const localTileX = globalTileX - chunk.tileLeft;
        const localTileY = globalTileY - chunk.tileTop;
        sceneGraph.addTileSprite(
            chunk.tileSpritesContainer,
            tile.sprite,
            localTileX,
            localTileY,
            sizeUnitsConverter,
        );
        chunk.setTile(localTileX, localTileY, layerName, tile);
    },
};
