import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { useEffect } from 'react'
import { LanguageSwitcher } from './LanguageSwitcher'
import { changeLanguage } from '@/utils/localization.utils'

const meta: Meta<typeof LanguageSwitcher> = {
    title: 'Game Widgets/LanguageSwitcher',
    component: LanguageSwitcher,
    tags: ['autodocs'],
    parameters: {
        docs: {
            description: {
                component:
                    'Mechanical Steampunk language toggle button (RU/EN). Adheres to Willy design-system tokens and accessibility guidelines.',
            },
        },
    },
    argTypes: {
        disabled: {
            control: 'boolean',
            description: 'Disable the button',
        },
        currentLanguage: {
            control: 'radio',
            options: ['en', 'ru'],
            description: 'Explicit language mode for isolation',
        },
        onToggle: {
            action: 'toggled',
            description: 'Language toggle callback',
        },
    },
    args: {
        disabled: false,
        onToggle: fn(),
    },
}

export default meta
type Story = StoryObj<typeof LanguageSwitcher>

export const Default: Story = {
    render: (args) => <LanguageSwitcher {...args} />,
}

export const InEnglish: Story = {
    render: (args) => {
        useEffect(() => {
            void changeLanguage('en')
        }, [])

        return <LanguageSwitcher {...args} currentLanguage="en" />
    },
}

export const InRussian: Story = {
    render: (args) => {
        useEffect(() => {
            void changeLanguage('ru')
        }, [])

        return <LanguageSwitcher {...args} currentLanguage="ru" />
    },
}

export const Disabled: Story = {
    args: {
        disabled: true,
    },
}

export const InteractiveToggle: Story = {
    play: async ({ canvasElement, args }) => {
        const canvas = within(canvasElement)
        const button = canvas.getByRole('button', { name: /switch language|переключить язык/i })

        await expect(button).toBeInTheDocument()
        await expect(button).toBeEnabled()

        await userEvent.click(button)
        await expect(args.onToggle).toHaveBeenCalled()
    },
}

export const MobileViewport: Story = {
    parameters: {
        viewport: {
            defaultViewport: 'mobile1',
        },
    },
}

export const MobileLandscapeViewport: Story = {
    parameters: {
        viewport: {
            defaultViewport: 'mobileLandscape',
        },
    },
}
