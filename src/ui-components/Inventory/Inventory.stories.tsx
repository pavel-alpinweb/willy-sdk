import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { InventoryComponent, type InventoryProps } from './Inventory.component.tsx';
import gameplay from '@/configs/gameplay.json';

const meta: Meta<typeof InventoryComponent> = {
    title: 'Game Widgets/InventoryComponent',
    component: InventoryComponent,
    tags: ['autodocs'],
    parameters: {
        docs: {
            description: {
                component:
                    'Mechanical Steampunk InventoryComponent HUD component. Features 4 item slots with food stacks, capacity progress bar, hotkeys (1-4), and Drag & Drop stack discarding.',
            },
        },
    },
    argTypes: {
        items: {
            control: 'object',
            description: 'Array of inventory items (supports food)',
        },
        onThrowStack: {
            action: 'throwStack',
            description: 'Emitted when a slot stack is dragged outside the inventory HUD',
        },
        onUseItem: {
            action: 'useItem',
            description: 'Emitted when a slot is tapped/clicked or its hotkey (1-4) is pressed',
        },
    },
    args: {
        items: [
            { name: 'food', amount: 4, maxStackSize: 5 },
            { name: 'food', amount: 2, maxStackSize: 5 },
        ],
        onThrowStack: fn(),
        onUseItem: fn(),
    },
}

export default meta
type Story = StoryObj<typeof InventoryComponent>

export const Default: Story = {
    args: {
        items: [
            { name: 'food', amount: 4, maxStackSize: 5 },
            { name: 'food', amount: 2, maxStackSize: 5 },
        ],
    },
}

export const SingleFoodStack: Story = {
    args: {
        items: [{ name: 'food', amount: 3, maxStackSize: 5 }],
    },
}

export const FullInventory: Story = {
    args: {
        items: [
            { name: 'food', amount: 5, maxStackSize: 5 },
            { name: 'food', amount: 5, maxStackSize: 5 },
            { name: 'food', amount: 5, maxStackSize: 5 },
            { name: 'food', amount: 5, maxStackSize: 5 },
        ],
    },
}

export const NearFullWarning: Story = {
    args: {
        items: [
            { name: 'food', amount: 5, maxStackSize: 5 },
            { name: 'food', amount: 5, maxStackSize: 5 },
            { name: 'food', amount: 4, maxStackSize: 5 },
            { name: 'food', amount: 3, maxStackSize: 5 },
        ],
    },
}

export const Empty: Story = {
    args: {
        items: [],
    },
}

function PickupDemo(props: InventoryProps) {
    const [count, setCount] = useState(0);
    const { maxSize, items: { food } } = gameplay.inventory;
    const { name, maxStackSize } = food;
    const items = Array.from({ length: Math.ceil(count / maxStackSize) }, (_, index) => ({ name, maxStackSize, amount: Math.min(maxStackSize, count - index * maxStackSize) }));

    return (
        <div style={{ display: 'grid', justifyItems: 'center', gap: 'var(--willy-space-4)' }}>
            <InventoryComponent {...props} items={items} />
            <div style={{ display: 'flex', gap: 'var(--willy-space-2)' }}>
                <button type="button" disabled={count >= maxSize * maxStackSize} onClick={() => setCount(count + 1)}>Подобрать банку</button>
                <button type="button" disabled={!count} onClick={() => setCount(0)}>Сбросить</button>
            </div>
        </div>
    );
}

export const PickupAnimations: Story = {
    name: 'Появление предмета и пополнение стека',
    render: (args) => <PickupDemo {...args} />,
    argTypes: { items: { control: false } },
    parameters: {
        docs: {
            description: {
                story: 'Подберите первую банку, чтобы увидеть появление иконки. Подберите вторую, чтобы увидеть пульсацию иконки и счётчика. Сброс очищает инвентарь для повторного просмотра.',
            },
        },
    },
};

export const WithHighlight: Story = {
    args: {
        items: [
            { name: 'food', amount: 1, maxStackSize: 5, isHighLight: true },
            { name: 'food', amount: 5, maxStackSize: 5, isHighLight: false },
        ],
    },
}

export const InteractiveUseItem: Story = {
    args: {
        items: [{ name: 'food', amount: 5, maxStackSize: 5 }],
    },
    play: async ({ canvasElement, args }) => {
        const canvas = within(canvasElement)
        const filledSlot = canvas.getByRole('button', { name: /food/i })

        await expect(filledSlot).toBeInTheDocument()
        await userEvent.click(filledSlot)
        await expect(args.onUseItem).toHaveBeenCalled()
    },
}

export const MobileLandscapeViewport: Story = {
    args: {
        items: [
            { name: 'food', amount: 5, maxStackSize: 5 },
            { name: 'food', amount: 2, maxStackSize: 5 },
        ],
    },
    parameters: {
        viewport: {
            defaultViewport: 'mobileLandscape',
        },
    },
}
