import {UnorderedPool} from "@/engine/UnorderedPool.ts";
import {TiledParser} from "@/engine/TiledParser.ts";

export interface IGame {
    config: Record<string, Record<string, unknown>>;
    allPools: Record<string, UnorderedPool<object>>;
    tiledParser: TiledParser;

}