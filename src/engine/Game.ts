import {UnorderedPool} from "@/engine/UnorderedPool.ts";
import {TiledParser} from "@/engine/TiledParser.ts";
import type {ILightManager} from "@/engine/LightManager.ts";
import type {ICollisionManager} from "@/engine/CollisionManager.ts";
import type {Container, Graphics, WebGLRenderer} from "pixi.js";

export interface IGame {
    config: Record<string, Record<string, unknown>>;
    allPools: Record<string, UnorderedPool<object>>;
    tiledParser: TiledParser;
    lightManager: ILightManager;
    collisionManager: ICollisionManager;

    view: {
        domContainer: HTMLElement;
        renderer: WebGLRenderer;
        stage: Container;
        allTileSpritesContainer: Container;
        objectsSpriteContainer: Container;
        debugPhysicsGraphics: Graphics;
        gameObjects: Container;
    }
}