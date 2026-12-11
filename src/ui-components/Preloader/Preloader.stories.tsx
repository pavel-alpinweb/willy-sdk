import type { Meta, StoryObj } from '@storybook/react'
import { PreloaderComponent } from './Preloader.component'
import LogoSvg from '@/assets/img/logo/logo.svg?react'

const meta: Meta<typeof PreloaderComponent> = {
    title: 'Game Widgets/Preloader',
    component: PreloaderComponent,
    tags: ['autodocs'],
    parameters: {
        layout: 'fullscreen',
    },
    argTypes: {
        progress: {
            control: { type: 'range', min: 0, max: 1, step: 0.01 },
            description: 'Прогресс загрузки от 0 до 1',
        },
        isShowing: {
            control: 'boolean',
            description: 'Флаг отображения прелоадера',
        },
        label: {
            control: 'text',
            description: 'Текст подсказки загрузки',
        },
    },
    decorators: [
        (Story) => (
            <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
                <Story />
            </div>
        ),
    ],
}

export default meta
type Story = StoryObj<typeof PreloaderComponent>

export const Default: Story = {
    args: {
        progress: 0,
        isShowing: true,
        label: 'Loading...',
    },
}

export const InProgress: Story = {
    args: {
        progress: 0.45,
        isShowing: true,
        label: 'Loading assets...',
    },
}

export const AlmostComplete: Story = {
    args: {
        progress: 0.99,
        isShowing: true,
        label: 'Finalizing...',
    },
}

export const Complete: Story = {
    args: {
        progress: 1,
        isShowing: true,
        label: 'Preparing game...',
    },
}

export const Hidden: Story = {
    args: {
        progress: 1,
        isShowing: false,
        label: 'Ready!',
    },
}

export const WithLogo: Story = {
    args: {
        progress: 0.65,
        isShowing: true,
        label: 'Loading resources...',
        children: <LogoSvg />,
    },
}
