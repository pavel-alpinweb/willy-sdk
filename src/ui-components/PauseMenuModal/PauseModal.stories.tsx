import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { PauseModalComponent } from './PauseModal.component.tsx'
import { UiViewport } from '@/ui-components/UiViewport'

const meta: Meta<typeof PauseModalComponent> = {
    title: 'Game Widgets/PauseMenuModal',
    component: PauseModalComponent,
    tags: ['autodocs'],
    parameters: {
        docs: {
            description: {
                component:
                    'Pause Menu modal dialogue built on top of UiModal. Provides Resume, Restart, and Main Menu actions with Escape and backdrop click dismiss support.',
            },
        },
    },
    argTypes: {
        isShow: {
            control: 'boolean',
            description: 'Modal visibility state',
        },
        onResume: {
            action: 'resume',
            description: 'Fired when Resume button is clicked, backdrop tapped, or Escape pressed',
        },
        onAgain: {
            action: 'again',
            description: 'Fired when Restart button is clicked',
        },
        onToMenu: {
            action: 'to-menu',
            description: 'Fired when Main Menu button is clicked',
        },
    },
    args: {
        isShow: true,
        onResume: fn(),
        onAgain: fn(),
        onToMenu: fn(),
    },
}

export default meta
type Story = StoryObj<typeof PauseModalComponent>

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

export const Default: Story = {
    render: (args) => ViewportDecorator(<PauseModalComponent {...args} />),
    play: async ({ canvasElement, args }) => {
        const canvas = within(canvasElement)
        const resumeBtn = canvas.getByTestId('pause-btn-resume')
        const againBtn = canvas.getByTestId('pause-btn-again')
        const menuBtn = canvas.getByTestId('pause-btn-menu')

        await expect(resumeBtn).toBeInTheDocument()
        await expect(againBtn).toBeInTheDocument()
        await expect(menuBtn).toBeInTheDocument()

        await userEvent.click(resumeBtn)
        await expect(args.onResume).toHaveBeenCalled()

        await userEvent.click(againBtn)
        await expect(args.onAgain).toHaveBeenCalled()

        await userEvent.click(menuBtn)
        await expect(args.onToMenu).toHaveBeenCalled()
    },
}

export const DismissViaEscape: Story = {
    render: (args) => ViewportDecorator(<PauseModalComponent {...args} />),
    play: async ({ args }) => {
        await userEvent.keyboard('{Escape}')
        await expect(args.onResume).toHaveBeenCalled()
    },
}

export const DismissViaBackdrop: Story = {
    render: (args) => ViewportDecorator(<PauseModalComponent {...args} />),
    play: async ({ canvasElement, args }) => {
        const canvas = within(canvasElement)
        const backdrop = canvas.getByTestId('willy-ui-modal-backdrop')
        await userEvent.click(backdrop)
        await expect(args.onResume).toHaveBeenCalled()
    },
}

export const PortraitViewport: Story = {
    render: (args) => (
        <div style={{ width: '100%', height: '520px', position: 'relative' }}>
            <UiViewport mode="contain" aspectRatio={9 / 16}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <PauseModalComponent {...args} />
            </UiViewport>
        </div>
    ),
}
