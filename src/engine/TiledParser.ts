import { Assets } from "pixi.js";

export interface TileFrame {
    tilesetName: string;
    tileTextureWidth: number;
    tileTextureHeight: number;
    tileTextureLeft: number;
    tileTextureTop: number;
}

export interface BaseLayerData {
    mapWidthInTile: number;
    mapHeightInTile: number;
    tileWidthInPixel: number;
    tileHeightInPixel: number;
    visible: boolean;
    frames: Record<number, TileFrame>;
}

export interface TileLayerData extends BaseLayerData {
    widthInTile: number;
    heightInTile: number;
    tiles: (number | null)[];
}

export interface TiledObjectData {
    gid: number | null;
    name: string;
    type: string;
    left: number;
    top: number;
    width: number;
    height: number;
    rotation: number;
    visible: boolean;
    [customProperty: string]: unknown;
}

export interface ObjLayerData extends BaseLayerData {
    objects: TiledObjectData[];
}

export interface GroupedObjLayerData extends ObjLayerData {
    objectsMap: Record<string, TiledObjectData[]>;
}

export interface TiledMapParser {
    getTileLayer(mapName: string, layerName: string): TileLayerData;
    getObjLayer(mapName: string, layerName: string): ObjLayerData;
    getObjLayerThenGroup(mapName: string, layerName: string, key: string): GroupedObjLayerData;
}

interface RawTiledProperty {
    name: string;
    type?: string;
    value: unknown;
}

interface RawTiledTileset {
    firstgid: number;
    tilecount: number;
    name: string;
    columns: number;
    tilewidth: number;
    tileheight: number;
    margin: number;
    spacing: number;
    source?: string;
}

interface RawTiledObject {
    gid?: number;
    name: string;
    type: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    visible: boolean;
    properties?: RawTiledProperty[];
}

interface RawTiledBaseLayer {
    name: string;
    visible: boolean;
    layers?: RawTiledLayer[];
}

interface RawTiledTileLayer extends RawTiledBaseLayer {
    type: "tilelayer";
    data: number[];
    width: number;
    height: number;
}

interface RawTiledObjectLayer extends RawTiledBaseLayer {
    type: "objectgroup";
    objects?: RawTiledObject[];
}

interface RawTiledOtherLayer extends RawTiledBaseLayer {
    type: "group" | "imagelayer";
}

type RawTiledLayer = RawTiledTileLayer | RawTiledObjectLayer | RawTiledOtherLayer;

interface RawTiledMap {
    width: number;
    height: number;
    tilewidth: number;
    tileheight: number;
    infinite?: boolean;
    tilesets: RawTiledTileset[];
    layers?: RawTiledLayer[];
}

type LayerCache = Record<string, Record<string, TileLayerData | ObjLayerData>>;

export class TiledParser implements TiledMapParser {
    private readonly cache: LayerCache;

    constructor() {
        this.cache = {};
    }

    getTileLayer(mapName: string, layerName: string): TileLayerData {
        return this.#getFromCacheOrExtractLayer(mapName, layerName, () => this.#extractTileLayerData(mapName, layerName));
    }

    getObjLayer(mapName: string, layerName: string): ObjLayerData {
        return this.#getFromCacheOrExtractLayer(mapName, layerName, () => this.#extractObjLayerData(mapName, layerName));
    }

    getObjLayerThenGroup(mapName: string, layerName: string, key: string): GroupedObjLayerData {
        const layer = this.getObjLayer(mapName, layerName);
        const objectsMap: Record<string, TiledObjectData[]> = {};
        layer.objects.forEach(obj => {
            const mapKey = String(obj[key]);
            const mapValue = objectsMap[mapKey];
            if (mapValue == null) objectsMap[mapKey] = [obj];
            else mapValue.push(obj);
        });
        return { ...layer, objectsMap };
    }

    #findLayerByPath(
        rawMap: RawTiledMap,
        layerPath: string,
        expectedType: "tilelayer"
    ): { layer: RawTiledTileLayer; visible: boolean };
    #findLayerByPath(
        rawMap: RawTiledMap,
        layerPath: string,
        expectedType: "objectgroup"
    ): { layer: RawTiledObjectLayer; visible: boolean };
    #findLayerByPath(
        rawMap: RawTiledMap,
        layerPath: string,
        expectedType: "tilelayer" | "objectgroup"
    ): { layer: RawTiledLayer; visible: boolean } {
        const pathSegments = layerPath.split('/');

        let currentLayer: RawTiledMap | RawTiledLayer | undefined = rawMap;
        let visible = true;
        for (const segmentName of pathSegments) {
            currentLayer = currentLayer.layers?.find(layer => layer.name === segmentName);
            if (!currentLayer) throw new Error(`Layer '${layerPath}' not found in map`);
            visible = visible && currentLayer.visible;
        }

        if (!("type" in currentLayer) || currentLayer.type !== expectedType) {
            const actualType = "type" in currentLayer ? currentLayer.type : "map";
            throw new Error(`Layer '${layerPath}' is not a ${expectedType} (actual type: '${actualType}')`);
        }

        return { layer: currentLayer, visible };
    }

    #findTilesetForGid(rawMap: RawTiledMap, gid: number): RawTiledTileset {
        const tileset = rawMap.tilesets.find(tileset => gid >= tileset.firstgid && gid < tileset.firstgid + tileset.tilecount);
        if(!tileset) throw new Error(`Tileset for gid '${gid}' not found`);
        return tileset;
    }

    #findFrameInTileset(rawMap: RawTiledMap, gid: number): TileFrame {
        const tileset = this.#findTilesetForGid(rawMap, gid);

        const localTileId = gid - tileset.firstgid;
        const col = localTileId % tileset.columns;
        const row = Math.floor(localTileId / tileset.columns);

        return {
            tilesetName: tileset.name,
            tileTextureWidth: tileset.tilewidth,
            tileTextureHeight: tileset.tileheight,
            tileTextureLeft: tileset.margin + col * (tileset.tilewidth + tileset.spacing),
            tileTextureTop: tileset.margin + row * (tileset.tileheight + tileset.spacing)
        };
    }

    #assignCustomProperties(target: TiledObjectData, properties?: RawTiledProperty[]): TiledObjectData {
        for(const prop of properties ?? []) {
            if(Object.hasOwn(target, prop.name)) throw new Error(`Custom property '${prop.name}' conflicts with reserved metadata field`);
            target[prop.name] = prop.value;
        }
        return target;
    }

    #getValidatedMap(mapName: string): RawTiledMap {
        const rawMap = Assets.get<RawTiledMap>(mapName);
        if(!rawMap) throw new Error(`Map '${mapName}' is not loaded`);
        if(typeof(rawMap) !== 'object') throw new Error(`Invalid Tiled map format for '${mapName}'`);
        if(rawMap.infinite) throw new Error(`Infinite maps are not supported (map '${mapName}')`);
        if(rawMap.tilesets.some(tileset => tileset.source)) throw new Error(`External tilesets are not supported`);
        return rawMap;
    }

    #cleanGid(gid: number): number {
        return gid & 0x1FFFFFFF;
    }

    #extractAllFrames(rawMap: RawTiledMap, gidArray: number[]): Record<number, TileFrame> {
        const frames: Record<number, TileFrame> = {};
        for(const rawGid of gidArray) {
            const gid = this.#cleanGid(rawGid);
            if(gid !== 0 && !frames[gid]) frames[gid] = this.#findFrameInTileset(rawMap, gid);
        }
        return frames;
    }

    #extractTileLayerData(mapName: string, layerName: string): TileLayerData {
        const rawMap = this.#getValidatedMap(mapName);
        const { layer, visible } = this.#findLayerByPath(rawMap, layerName, 'tilelayer');

        const cleanedGids = layer.data.map(gid => this.#cleanGid(gid));

        return {
            mapWidthInTile: rawMap.width,
            mapHeightInTile: rawMap.height,
            tileWidthInPixel: rawMap.tilewidth,
            tileHeightInPixel: rawMap.tileheight,
            widthInTile: layer.width,
            heightInTile: layer.height,
            visible,
            tiles: cleanedGids.map(gid => gid === 0 ? null : gid),
            frames: this.#extractAllFrames(rawMap, cleanedGids)
        };
    }

    #extractObjectData(rawObj: RawTiledObject): TiledObjectData {
        const isTiledObject = rawObj.gid != null;

        const objData: TiledObjectData = {
            gid: isTiledObject ? this.#cleanGid(rawObj.gid!) : null,
            name: rawObj.name,
            type: rawObj.type,
            left: rawObj.x,
            top: isTiledObject ? rawObj.y - rawObj.height : rawObj.y,
            width: rawObj.width,
            height: rawObj.height,
            rotation: rawObj.rotation,
            visible: rawObj.visible
        };

        return this.#assignCustomProperties(objData, rawObj.properties);
    }

    #extractObjLayerData(mapName: string, layerName: string): ObjLayerData {
        const rawMap = this.#getValidatedMap(mapName);
        const { layer, visible } = this.#findLayerByPath(rawMap, layerName, 'objectgroup');

        const objects = layer.objects?.map(rawObj => this.#extractObjectData(rawObj)) ?? [];

        return {
            mapWidthInTile: rawMap.width,
            mapHeightInTile: rawMap.height,
            tileWidthInPixel: rawMap.tilewidth,
            tileHeightInPixel: rawMap.tileheight,
            visible,
            objects,
            frames: this.#extractAllFrames(
                rawMap,
                objects.map(obj => obj.gid).filter((gid): gid is number => gid !== null)
            )
        };
    }

    #getFromCacheOrExtractLayer<T extends TileLayerData | ObjLayerData>(
        mapName: string,
        layerName: string,
        extractor: () => T
    ): T {
        let result = this.cache[mapName]?.[layerName] as T | undefined;
        if (!result) {
            result = extractor();
            this.cache[mapName] ??= {};
            this.cache[mapName][layerName] = result;
        }
        return result;
    }
}