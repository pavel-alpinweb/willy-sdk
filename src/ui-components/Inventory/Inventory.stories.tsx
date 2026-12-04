import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { InventoryComponent } from './Inventory.component.tsx'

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
