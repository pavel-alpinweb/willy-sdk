import type { IInventoryItem, IPlayerInventory } from "@/compositions/Player.composition.ts";
import type { IGameConfig } from "@/engine/Game.ts";

export const inventoryComposition = {
    availableCapacity(inventory: IPlayerInventory, itemName: string, config: IGameConfig): number {
        const emptySlots = config.inventory.maxSize - inventory.items.length;
        let capacity = emptySlots * config.inventory.items[itemName].maxStackSize;
        for (const item of inventory.items) if (item.name === itemName) capacity += item.maxStackSize - item.amount;
        return capacity;
    },

    increaseItem(inventory: IPlayerInventory, itemName: string, config: IGameConfig): boolean {
        const inventoryItem: IInventoryItem | undefined = inventory.items.find(
            (item) => item.name === itemName && item.amount < item.maxStackSize,
        );

        if (inventoryItem) {
            inventoryItem.amount++;
        } else if (inventory.items.length < config.inventory.maxSize) {
            inventory.items.push({
                name: itemName,
                amount: 1,
                maxStackSize: config.inventory.items[itemName].maxStackSize,
            });
        } else {
            return false;
        }

        return true;
    },

    decreaseItem(inventory: IPlayerInventory, itemName: string): boolean {
        const inventoryItemIndex = inventory.items.findLastIndex(
            (item) => item.name === itemName && item.amount > 0,
        );
        if (inventoryItemIndex === -1) return false;

        const item = inventory.items[inventoryItemIndex];
        if (item.amount > 1) item.amount--;
        else inventory.items.splice(inventoryItemIndex, 1);

        return true;
    },

    throwStack(inventory: IPlayerInventory, stackIndex: number): number {
        if (stackIndex < 0 || stackIndex >= inventory.items.length) return 0;

        const removedItems = inventory.items.splice(stackIndex, 1);

        return removedItems.length > 0 ? removedItems[0].amount : 0;
    },

    getItem(inventory: IPlayerInventory, stackIndex: number): IInventoryItem | undefined {
        return inventory.items[stackIndex];
    },

    getItemAmount(inventory: IPlayerInventory, itemName: string): number {
        return inventory.items
            .filter((item) => item.name === itemName)
            .map((item) => item.amount)
            .reduce((a, b) => a + b, 0);
    },

    getInventoryFullness(inventory: IPlayerInventory, config: IGameConfig): number {
        const currentFullness = inventory.items.reduce(
            (sum, item) => sum + item.amount / item.maxStackSize,
            0,
        );
        return currentFullness / config.inventory.maxSize;
    },
};
