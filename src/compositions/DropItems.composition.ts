import {Assets, Sprite} from 'pixi.js';
import type {IPoolManager} from "@/engine/UnorderedPool.ts";
import type {IColliderBody, ICollisionManager} from "@/engine/CollisionManager.ts";
import type {ObjLayerData} from "@/engine/TiledParser.ts";
import type {IGame, IGameConfig} from "@/engine/Game.ts";
import {type ObjectType, ObjectTypes} from "@/compositions/objectTypes.ts";
import type {ISceneGraph} from "@/engine/SceneGraph.ts";
import type {IBorder} from "@/engine/Border.ts";
import type {IPlayerInstance, IPlayerInventory} from "@/compositions/Player.composition.ts";
import type {IEventManager} from "@/engine/events.ts";
import {inventoryComposition} from "@/compositions/Inventory.composition.ts";

export const THROW_STACK_EVENT = 'ThrowStack';

export interface ThrowStackEvent {
    stackIndex: number;
}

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
            const x = foodMeta.left * scaleX + displayWidth / 2;
            const y = foodMeta.top * scaleY + displayHeight;
            createFood(x, y, poolManager, collisionManager, sceneGraph, border, config);
        });
    },

    takeFood(food: DropItemInstance, player: IPlayerInstance, game: IGame, config: IGameConfig): void {
        const wasAdded = inventoryComposition.increaseItem(player.inventory, config.inventory.items.food.name, config);
        if (wasAdded) game.releaseObj(food);
    },

    throwStack(inventory: IPlayerInventory, stackIndex: number, player: IPlayerInstance, poolManager: IPoolManager, collisionManager: ICollisionManager, sceneGraph: ISceneGraph, border: IBorder, config: IGameConfig): void {
        const inventoryItem = inventoryComposition.getItem(inventory, stackIndex);
        if (!inventoryItem) return;

        const { name, amount } = inventoryItem;
        inventoryComposition.throwStack(inventory, stackIndex);

        const dropDistance = 100; // Расстояние перед игроком
        const scatterRadius = 30; // Сила разброса (хаотичность)
        const directionX = player.display.scale.x >= 0 ? 1 : -1;

        for (let i = 0; i < amount; i++) {
            const randomOffsetX = (Math.random() - 0.5) * scatterRadius;
            const randomOffsetY = (Math.random() - 0.5) * scatterRadius;

            // Итоговые координаты: позиция игрока + сдвиг вперед + случайный разброс
            const dropX = player.x + directionX * dropDistance + randomOffsetX;
            const dropY = player.y + randomOffsetY;

            if (name === config.inventory.items.food.name) createFood(dropX, dropY, poolManager, collisionManager, sceneGraph, border, config);
        }
    },

    throwStackIfEvent(inventory: IPlayerInventory, player: IPlayerInstance, eventManager: IEventManager<string>, inboxName: string, poolManager: IPoolManager, collisionManager: ICollisionManager, sceneGraph: ISceneGraph, border: IBorder, config: IGameConfig): boolean {
        const event = eventManager.pullEvent<ThrowStackEvent>(inboxName, THROW_STACK_EVENT);
        if (!event) return false;

        this.throwStack(inventory, event.stackIndex, player, poolManager, collisionManager, sceneGraph, border, config);
        return true;
    }
};

function createFood(x: number, y: number, poolManager: IPoolManager, collisionManager: ICollisionManager, sceneGraph: ISceneGraph, border: IBorder, config: IGameConfig): void {
    const { displayWidth, displayHeight } = config.inventory.items.food;

    const food = poolManager.acquire<DropItemInstance>(ObjectTypes.food, () => {
        const display = new Sprite(Assets.get(config.img.food.key));
        display.anchor.set(0.5, 1);
        display.setSize(displayWidth, displayHeight);

        const result = { type: ObjectTypes.food, x: 0, y: 0, display } as DropItemInstance;
        result.body = collisionManager.createRectCollider(0, 0, displayWidth, displayHeight, 0.5, 1, result);
        return result;
    });
    food.x = x;
    food.y = y;
    sceneGraph.setObjSpritePosition(food.display, food.x, food.y, border);
    collisionManager.setPosition(food.body, food.x, food.y);

    sceneGraph.addObjSprite(food.display);
    collisionManager.registerBody(food.body, ObjectTypes.food);
}