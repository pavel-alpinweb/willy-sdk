import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { HealthBarComponent } from './HealthBar.component.tsx'

const meta: Meta<typeof HealthBarComponent> = {
    title: 'Game Widgets/HealthBarComponent',
    component: HealthBarComponent,
    tags: ['autodocs'],
    parameters: {
        docs: {
            description: {
                component:
                    'Mechanical Steampunk Health Bar widget for entities/player. Switches dynamically between semantic tokens (success, warning, danger) based on percentage.',
            },
        },
    },
    argTypes: {
        currentHealth: {
            control: { type: 'range', min: 0, max: 100, step: 1 },
            description: 'Current health points value',
        },
        maxHealth: {
            control: { type: 'number', min: 1 },
            description: 'Maximum health capacity',
        },
        showValue: {
            control: 'boolean',
            description: 'Show numeric health counter',
        },
        label: {
            control: 'text',
            description: 'Accessible screen reader label',
        },
    },
    args: {
        currentHealth: 100,
        maxHealth: 100,
        showValue: false,
        label: 'Health',
    },
}

export default meta
type Story = StoryObj<typeof HealthBarComponent>

export const Full: Story = {
    args: {
        currentHealth: 100,
        maxHealth: 100,
    },
}

export const Optimal: Story = {
    args: {
        currentHealth: 75,
        maxHealth: 100,
    },
}

export const Half: Story = {
    args: {
        currentHealth: 50,
        maxHealth: 100,
    },
}

export const Low: Story = {
    args: {
        currentHealth: 20,
        maxHealth: 100,
    },
}

export const Empty: Story = {
    args: {
        currentHealth: 0,
        maxHealth: 100,
    },
}

export const WithValueDisplay: Story = {
    args: {
        currentHealth: 85,
        maxHealth: 100,
        showValue: true,
    },
}

export const AccessibilityAndInteraction: Story = {
    args: {
        currentHealth: 65,
        maxHealth: 100,
        label: 'Robot Durability',
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const progressbar = canvas.getByRole('progressbar', { name: /robot durability/i })

        await expect(progressbar).toBeInTheDocument()
        await expect(progressbar).toHaveAttribute('aria-valuenow', '65')
        await expect(progressbar).toHaveAttribute('aria-valuemin', '0')
        await expect(progressbar).toHaveAttribute('aria-valuemax', '100')
        await expect(progressbar).toHaveAttribute('aria-valuetext', '65%')
    },
}

export const MobileViewport: Story = {
    args: {
        currentHealth: 45,
        maxHealth: 100,
        showValue: true,
    },
    parameters: {
        viewport: {
            defaultViewport: 'mobile1',
        },
    },
}

export const MobileLandscapeViewport: Story = {
    args: {
        currentHealth: 80,
        maxHealth: 100,
        showValue: true,
    },
    parameters: {
        viewport: {
            defaultViewport: 'mobileLandscape',
        },
    },
}
