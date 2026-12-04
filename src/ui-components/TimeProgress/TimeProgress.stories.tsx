import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { TimeProgressComponent } from './TimeProgress.component.tsx'

const meta: Meta<typeof TimeProgressComponent> = {
    title: 'Game Widgets/TimeProgressComponent',
    component: TimeProgressComponent,
    tags: ['autodocs'],
    parameters: {
        docs: {
            description: {
                component:
                    'Mechanical Steampunk Time Progress widget (Astrolabe clock). Displays remaining time as sun/moon orbiting a celestial 180° arc.',
            },
        },
    },
    argTypes: {
        allTime: {
            control: { type: 'number', min: 1 },
            description: 'Total duration in seconds/ms',
        },
        remainingTime: {
            control: { type: 'number', min: 0 },
            description: 'Remaining time in seconds/ms',
        },
        isNight: {
            control: 'boolean',
            description: 'Night mode toggle (switches from sun to moon and night colors)',
        },
    },
    args: {
        allTime: 60,
        remainingTime: 60,
        isNight: false,
    },
}

export default meta
type Story = StoryObj<typeof TimeProgressComponent>

export const DayFullTime: Story = {
    args: {
        allTime: 60,
        remainingTime: 60,
        isNight: false,
    },
}

export const DayHalfTime: Story = {
    args: {
        allTime: 60,
        remainingTime: 30,
        isNight: false,
    },
}

export const DayLowTime: Story = {
    args: {
        allTime: 60,
        remainingTime: 8,
        isNight: false,
    },
}

export const NightFullTime: Story = {
    args: {
        allTime: 60,
        remainingTime: 60,
        isNight: true,
    },
}

export const NightLowTime: Story = {
    args: {
        allTime: 60,
        remainingTime: 5,
        isNight: true,
    },
}

export const TimeOut: Story = {
    args: {
        allTime: 60,
        remainingTime: 0,
        isNight: false,
    },
}

export const AccessibilityAndAria: Story = {
    args: {
        allTime: 100,
        remainingTime: 75,
        isNight: false,
        label: 'Shift Time Remaining',
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const progressbar = canvas.getByRole('progressbar', { name: /shift time remaining/i })

        await expect(progressbar).toBeInTheDocument()
        await expect(progressbar).toHaveAttribute('aria-valuenow', '75')
        await expect(progressbar).toHaveAttribute('aria-valuemax', '100')
        await expect(progressbar).toHaveAttribute('aria-valuemin', '0')
        await expect(progressbar).toHaveAttribute('aria-valuetext', '75%')
    },
}

export const MobileLandscapeViewport: Story = {
    args: {
        allTime: 60,
        remainingTime: 45,
        isNight: false,
    },
    parameters: {
        viewport: {
            defaultViewport: 'mobileLandscape',
        },
    },
}
