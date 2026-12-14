import {Assets, Sprite} from 'pixi.js';
import type {IPoolManager} from "@/engine/UnorderedPool.ts";
import type {IColliderBody, ICollisionManager} from "@/engine/CollisionManager.ts";
import type {ObjLayerData} from "@/engine/TiledParser.ts";
import type {IGame, IGameConfig} from "@/engine/Game.ts";
import {type ObjectType, ObjectTypes} from "@/compositions/objectTypes.ts";
import type {ISceneGraph} from "@/engine/SceneGraph.ts";
import type {IBorder} from "@/engine/Border.ts";
import type {IPlayerInstance} from "@/compositions/Player.composition.ts";
import {inventoryComposition} from "@/compositions/Inventory.composition.ts";

export interface DropItemInstance {
    type: ObjectType;
    x: number;
    y: number;
    display: Sprite;
    body: IColliderBody<DropItemInstance>;
}

export const dropItemsComposition = {
    createAllFoods(poolManager: IPoolManager, collisionManager: ICollisionManager, foodLayer: ObjLayerData, scaleX: number, scaleY: number, sceneGraph: ISceneGraph, border: IBorder, config: IGameConfig) {
        const { displayWidth, displayHeight } = config.inventory.items.food;
        foodLayer.objects.forEach(foodMeta => {
            const food = poolManager.acquire<DropItemInstance>(ObjectTypes.food, () => {
                const display = new Sprite(Assets.get(config.img.food.key));
                display.anchor.set(0.5, 1);
                display.setSize(displayWidth, displayHeight);

                const result = { type: ObjectTypes.food, x: 0, y: 0, display } as DropItemInstance;
                result.body = collisionManager.createRectCollider(0, 0, displayWidth, displayHeight, 0.5, 1, result);
                return result;
            });
            food.x = foodMeta.left * scaleX + displayWidth / 2;
            food.y = foodMeta.top * scaleY + displayHeight;
            sceneGraph.setObjSpritePosition(food.display, food.x, food.y, border);
            collisionManager.setPosition(food.body, food.x, food.y);

            sceneGraph.addObjSprite(food.display);
            collisionManager.registerBody(food.body, ObjectTypes.food);
        });
    },

    takeFood(food: DropItemInstance, player: IPlayerInstance, game: IGame, config: IGameConfig): void {
        const wasAdded = inventoryComposition.increaseItem(player.inventory, config.inventory.items.food.name, config);
        if (wasAdded) game.releaseObj(food);
    }
};