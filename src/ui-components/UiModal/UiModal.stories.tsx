import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { useState } from 'react'
import { UiModal } from './UiModal.component'
import { UiViewport } from '@/ui-components/UiViewport'
import { InventoryComponent } from '@/ui-components/Inventory'

const meta: Meta<typeof UiModal> = {
    title: 'Layout/UiModal',
    component: UiModal,
    tags: ['autodocs'],
    parameters: {
        docs: {
            description: {
                component:
                    'Managed modal dialog component for UiViewport. Provides backdrop isolation, keyboard Focus Trap, ESC/Backdrop closing, and scrollable content support.',
            },
        },
    },
    argTypes: {
        open: {
            control: 'boolean',
            description: 'Visibility of modal',
        },
        closeOnBackdrop: {
            control: 'boolean',
            description: 'Close when backdrop is clicked',
        },
        closeOnEscape: {
            control: 'boolean',
            description: 'Close when Escape key is pressed',
        },
        maxWidth: {
            control: 'text',
            description: 'Max dialog width (CSS)',
        },
        padding: {
            control: 'number',
            description: 'Padding around modal dialog in px',
        },
    },
    args: {
        open: true,
        closeOnBackdrop: true,
        closeOnEscape: true,
        maxWidth: '480px',
        padding: 16,
        onClose: fn(),
    },
}

export default meta
type Story = StoryObj<typeof UiModal>

const DemoModalBox = ({
                          title,
                          children,
                          onClose,
                      }: {
    title: string
    children?: React.ReactNode
    onClose?: () => void
}) => (
    <div
        style={{
            background: '#2C1F1A',
            border: '3px solid #D99B47',
            borderRadius: '12px',
            padding: '24px',
            color: '#F7E7CE',
            fontFamily: 'sans-serif',
            boxShadow: '0 4px 0 #1A120F',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
        }}
    >
        <h3 style={{ margin: 0, fontSize: '18px', color: '#D99B47' }}>{title}</h3>
        {children}
        {onClose && (
            <button
                type="button"
                onClick={onClose}
                data-testid="modal-close-btn"
                style={{
                    alignSelf: 'flex-end',
                    padding: '8px 16px',
                    background: '#B0372E',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                }}
            >
                Close
            </button>
        )}
    </div>
)

export const Default: Story = {
    render: (args) => {
        const [isOpen, setIsOpen] = useState(args.open)

        return (
            <div style={{ width: '100%', height: '420px' }}>
                <UiViewport mode="contain" aspectRatio={16 / 9}>
                    <div
                        style={{
                            width: '100%',
                            height: '100%',
                            background: '#18212f',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => setIsOpen(true)}
                            data-testid="open-modal-btn"
                            style={{
                                padding: '10px 20px',
                                background: '#D99B47',
                                border: 'none',
                                borderRadius: '8px',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                            }}
                        >
                            Open Modal
                        </button>
                    </div>

                    <UiModal
                        {...args}
                        open={isOpen}
                        onClose={(reason) => {
                            args.onClose(reason)
                            setIsOpen(false)
                        }}
                        ariaLabel="Default Game Dialog"
                    >
                        <DemoModalBox
                            title="InventoryComponent Modal"
                            onClose={() => setIsOpen(false)}
                        >
                            <InventoryComponent
                                items={[
                                    { name: 'food', amount: 5, maxStackSize: 5 },
                                    { name: 'food', amount: 3, maxStackSize: 5 },
                                ]}
                            />
                        </DemoModalBox>
                    </UiModal>
                </UiViewport>
            </div>
        )
    },
    play: async ({ canvasElement, args }) => {
        const canvas = within(canvasElement)
        const dialog = canvas.getByRole('dialog', { name: /default game dialog/i })
        await expect(dialog).toBeInTheDocument()

        const closeBtn = canvas.getByTestId('modal-close-btn')
        await userEvent.click(closeBtn)
        await expect(args.onClose).toHaveBeenCalled()
    },
}

export const PortraitGame: Story = {
    render: (args) => (
        <div style={{ width: '100%', height: '480px' }}>
            <UiViewport mode="contain" aspectRatio={9 / 16}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiModal {...args} maxWidth="280px" ariaLabel="Portrait Modal">
                    <DemoModalBox title="Portrait Quest Dialog">
                        <p style={{ margin: 0, fontSize: '13px' }}>
                            Collect resources to repair Charlie robot factory.
                        </p>
                    </DemoModalBox>
                </UiModal>
            </UiViewport>
        </div>
    ),
}

export const LandscapeGame: Story = {
    render: (args) => (
        <div style={{ width: '100%', height: '420px' }}>
            <UiViewport mode="contain" aspectRatio={16 / 9}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiModal {...args} maxWidth="500px" ariaLabel="Landscape Modal">
                    <DemoModalBox title="Factory Operations">
                        <p style={{ margin: 0, fontSize: '14px' }}>
                            Steam pressure optimal. Shift duration: 8 hours.
                        </p>
                    </DemoModalBox>
                </UiModal>
            </UiViewport>
        </div>
    ),
}

export const EmbeddedGame: Story = {
    render: (args) => (
        <div style={{ width: '320px', height: '240px', margin: '0 auto' }}>
            <UiViewport mode="fill">
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiModal {...args} maxWidth="260px" padding={8} ariaLabel="Embedded Modal">
                    <DemoModalBox title="Mini Pause" />
                </UiModal>
            </UiViewport>
        </div>
    ),
}

export const LongContent: Story = {
    render: (args) => (
        <div style={{ width: '100%', height: '420px' }}>
            <UiViewport mode="contain" aspectRatio={16 / 9}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiModal {...args} maxWidth="460px" ariaLabel="Long Content Dialog">
                    <DemoModalBox title="Game Lore & Instructions">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {Array.from({ length: 12 }, (_, i) => (
                                <p key={i} style={{ margin: 0, fontSize: '13px' }}>
                                    Record #{i + 1}: Robot unit maintenance log report. Steam generator operational.
                                </p>
                            ))}
                        </div>
                    </DemoModalBox>
                </UiModal>
            </UiViewport>
        </div>
    ),
}

export const CloseOnBackdrop: Story = {
    args: {
        closeOnBackdrop: true,
    },
    render: (args) => (
        <div style={{ width: '100%', height: '400px' }}>
            <UiViewport mode="contain" aspectRatio={16 / 9}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiModal {...args} ariaLabel="Backdrop Close Test">
                    <DemoModalBox title="Click Backdrop to Close" />
                </UiModal>
            </UiViewport>
        </div>
    ),
    play: async ({ canvasElement, args }) => {
        const canvas = within(canvasElement)
        const backdrop = canvas.getByTestId('willy-ui-modal-backdrop')
        await userEvent.click(backdrop)
        await expect(args.onClose).toHaveBeenCalledWith('backdrop')
    },
}

export const CloseOnEscape: Story = {
    args: {
        closeOnEscape: true,
    },
    render: (args) => (
        <div style={{ width: '100%', height: '400px' }}>
            <UiViewport mode="contain" aspectRatio={16 / 9}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiModal {...args} ariaLabel="Escape Key Test">
                    <DemoModalBox title="Press ESC to close" />
                </UiModal>
            </UiViewport>
        </div>
    ),
    play: async ({ args }) => {
        await userEvent.keyboard('{Escape}')
        await expect(args.onClose).toHaveBeenCalledWith('escape')
    },
}

export const RequiredAction: Story = {
    args: {
        closeOnBackdrop: false,
        closeOnEscape: false,
    },
    render: (args) => (
        <div style={{ width: '100%', height: '400px' }}>
            <UiViewport mode="contain" aspectRatio={16 / 9}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiModal {...args} ariaLabel="Mandatory Reward Choice">
                    <DemoModalBox title="Game Over — Select Outcome">
                        <button
                            type="button"
                            onClick={() => args.onClose('escape')}
                            style={{ padding: '8px', cursor: 'pointer' }}
                        >
                            Accept & Restart
                        </button>
                    </DemoModalBox>
                </UiModal>
            </UiViewport>
        </div>
    ),
    play: async ({ canvasElement, args }) => {
        const canvas = within(canvasElement)
        const backdrop = canvas.getByTestId('willy-ui-modal-backdrop')
        await userEvent.click(backdrop)
        await userEvent.keyboard('{Escape}')
        // Проверяем, что onClose НЕ вызвался ни по клику на фон, ни по Escape
        await expect(args.onClose).not.toHaveBeenCalled()
    },
}

export const FocusManagement: Story = {
    render: (args) => (
        <div style={{ width: '100%', height: '400px' }}>
            <UiViewport mode="contain" aspectRatio={16 / 9}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiModal {...args} ariaLabel="Focus Trap Dialog">
                    <DemoModalBox title="Focus Trap Demo">
                        <button type="button" data-testid="trap-btn-1" style={{ padding: '8px' }}>
                            First Field
                        </button>
                        <button type="button" data-testid="trap-btn-2" style={{ padding: '8px' }}>
                            Second Field
                        </button>
                    </DemoModalBox>
                </UiModal>
            </UiViewport>
        </div>
    ),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const btn1 = canvas.getByTestId('trap-btn-1')
        const btn2 = canvas.getByTestId('trap-btn-2')

        await expect(btn1).toBeInTheDocument()
        await expect(btn2).toBeInTheDocument()
        btn1.focus()
        await expect(btn1).toHaveFocus()

        await userEvent.tab()
        await expect(btn2).toHaveFocus()

        // Проверяем возврат к первому элементу при нажатии Tab на последнем
        await userEvent.tab()
        await expect(btn1).toHaveFocus()
    },
}

export const Resizable: Story = {
    render: (args) => {
        const [width, setWidth] = useState(540)

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <label style={{ color: '#fff' }}>
                    Container Width: {width}px
                    <input
                        type="range"
                        min={320}
                        max={760}
                        value={width}
                        onChange={(e) => setWidth(Number(e.target.value))}
                    />
                </label>
                <div style={{ width: `${width}px`, height: '360px', border: '2px solid #5E806B' }}>
                    <UiViewport mode="contain" aspectRatio={16 / 9}>
                        <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                        <UiModal {...args} ariaLabel="Resizable Modal">
                            <DemoModalBox title="Adaptive Dialog" />
                        </UiModal>
                    </UiViewport>
                </div>
            </div>
        )
    },
}
