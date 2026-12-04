import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { GameResultsModalComponent } from './GameResultsModal.component.tsx'
import { UiViewport } from '@/ui-components/UiViewport'

const meta: Meta<typeof GameResultsModalComponent> = {
    title: 'Game Widgets/GameResultsModalComponent',
    component: GameResultsModalComponent,
    tags: ['autodocs'],
    parameters: {
        docs: {
            description: {
                component:
                    'Game Over / Victory modal dialogue built upon UiModal. Displays mechanical steampunk stamps, action buttons (Restart / Menu) with Enter hotkey support.',
            },
        },
    },
    argTypes: {
        isGameOver: {
            control: 'boolean',
            description: 'Modal open/closed state',
        },
        isWin: {
            control: 'boolean',
            description: 'Outcome type: Victory (true) or Defeat (false)',
        },
        message: {
            control: 'text',
            description: 'Optional custom status description',
        },
        onAgain: {
            action: 'again',
            description: 'Triggered by Play Again button or Enter key',
        },
        onToMenu: {
            action: 'to-menu',
            description: 'Triggered by Main Menu button',
        },
    },
    args: {
        isGameOver: true,
        isWin: false,
        onAgain: fn(),
        onToMenu: fn(),
    },
}

export default meta
type Story = StoryObj<typeof GameResultsModalComponent>

const ViewportDecorator = (children: React.ReactNode) => (
    <div style={{ width: '100%', height: '480px', position: 'relative' }}>
        <UiViewport mode="contain" aspectRatio={16 / 9}>
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    background: 'linear-gradient(135deg, #18212f 0%, #2a3b53 100%)',
                }}
            />
            {children}
        </UiViewport>
    </div>
)

export const Defeat: Story = {
    args: {
        isGameOver: true,
        isWin: false,
        message: 'The cold got the better of your robot unit. Steam boiler exhausted.',
    },
    render: (args) => ViewportDecorator(<GameResultsModalComponent {...args} />),
    play: async ({ canvasElement, args }) => {
        const canvas = within(canvasElement)
        const againBtn = canvas.getByTestId('game-results-btn-again')
        const menuBtn = canvas.getByTestId('game-results-btn-menu')

        await expect(againBtn).toBeInTheDocument()
        await expect(menuBtn).toBeInTheDocument()

        await userEvent.click(againBtn)
        await expect(args.onAgain).toHaveBeenCalled()

        await userEvent.click(menuBtn)
        await expect(args.onToMenu).toHaveBeenCalled()
    },
}

export const Victory: Story = {
    args: {
        isGameOver: true,
        isWin: true,
        message: 'Shift completed! Charlie Robot Factory restored to full operational capacity.',
    },
    render: (args) => ViewportDecorator(<GameResultsModalComponent {...args} />),
}

export const PortraitDefeat: Story = {
    args: {
        isGameOver: true,
        isWin: false,
    },
    render: (args) => (
        <div style={{ width: '100%', height: '520px', position: 'relative' }}>
            <UiViewport mode="contain" aspectRatio={9 / 16}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <GameResultsModalComponent {...args} />
            </UiViewport>
        </div>
    ),
}

export const EnterKeyHotKey: Story = {
    args: {
        isGameOver: true,
        isWin: false,
    },
    render: (args) => ViewportDecorator(<GameResultsModalComponent {...args} />),
    play: async ({ args }) => {
        await userEvent.keyboard('{Enter}')
        await expect(args.onAgain).toHaveBeenCalled()
    },
}
