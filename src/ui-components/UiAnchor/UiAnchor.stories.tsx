import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { useState } from 'react'
import { type AnchorPosition, UiAnchor } from './UiAnchor.component'
import { UiViewport } from '@/ui-components/UiViewport'

const meta: Meta<typeof UiAnchor> = {
    title: 'Layout/UiAnchor',
    component: UiAnchor,
    tags: ['autodocs'],
    parameters: {
        docs: {
            description: {
                component:
                    'Positioning anchor component for in-game HUD widgets inside UiViewport. Supports 9 anchor points, inwards-positive offsets, and pointer-events toggling.',
            },
        },
    },
    argTypes: {
        anchor: {
            control: 'select',
            options: [
                'top-left',
                'top-center',
                'top-right',
                'center-left',
                'center',
                'center-right',
                'bottom-left',
                'bottom-center',
                'bottom-right',
            ],
            description: 'Anchor point relative to UiViewport stage',
        },
        offsetX: {
            control: { type: 'number', step: 4 },
            description: 'Horizontal offset (positive = inwards)',
        },
        offsetY: {
            control: { type: 'number', step: 4 },
            description: 'Vertical offset (positive = inwards)',
        },
        interactive: {
            control: 'boolean',
            description: 'Enable or disable pointer events',
        },
    },
    args: {
        anchor: 'top-left',
        offsetX: 16,
        offsetY: 16,
        interactive: true,
    },
}

export default meta
type Story = StoryObj<typeof UiAnchor>

const Badge = ({ label, color = '#D99B47' }: { label: string; color?: string }) => (
    <div
        style={{
            padding: '6px 12px',
            background: color,
            color: '#1A120F',
            fontWeight: 'bold',
            fontSize: '12px',
            fontFamily: 'sans-serif',
            borderRadius: '6px',
            boxShadow: '0 2px 0 #1A120F',
            whiteSpace: 'nowrap',
        }}
    >
        {label}
    </div>
)

export const AllAnchors: Story = {
    render: () => {
        const positions: AnchorPosition[] = [
            'top-left',
            'top-center',
            'top-right',
            'center-left',
            'center',
            'center-right',
            'bottom-left',
            'bottom-center',
            'bottom-right',
        ]

        return (
            <div style={{ width: '100%', height: '480px' }}>
                <UiViewport mode="contain" aspectRatio={16 / 9}>
                    <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                    {positions.map((pos) => (
                        <UiAnchor key={pos} anchor={pos} offsetX={12} offsetY={12}>
                            <Badge label={pos} />
                        </UiAnchor>
                    ))}
                </UiViewport>
            </div>
        )
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const tl = canvas.getByTestId('willy-ui-anchor-top-left')
        const br = canvas.getByTestId('willy-ui-anchor-bottom-right')
        await expect(tl).toBeInTheDocument()
        await expect(br).toBeInTheDocument()
    },
}

export const Offsets: Story = {
    args: {
        anchor: 'top-left',
        offsetX: 40,
        offsetY: 30,
    },
    render: (args) => (
        <div style={{ width: '100%', height: '400px' }}>
            <UiViewport mode="contain" aspectRatio={16 / 9}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiAnchor {...args}>
                    <Badge label={`Offset: X=${args.offsetX} Y=${args.offsetY}`} />
                </UiAnchor>
            </UiViewport>
        </div>
    ),
}

export const PortraitGame: Story = {
    render: () => (
        <div style={{ width: '100%', height: '480px' }}>
            <UiViewport mode="contain" aspectRatio={9 / 16}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiAnchor anchor="top-left" offsetX={12} offsetY={12}>
                    <Badge label="Top Left" />
                </UiAnchor>
                <UiAnchor anchor="bottom-center" offsetY={16}>
                    <Badge label="Bottom HUD" color="#5E806B" />
                </UiAnchor>
            </UiViewport>
        </div>
    ),
}

export const LandscapeGame: Story = {
    render: () => (
        <div style={{ width: '100%', height: '420px' }}>
            <UiViewport mode="contain" aspectRatio={16 / 9}>
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiAnchor anchor="top-right" offsetX={16} offsetY={16}>
                    <Badge label="Top Right Menu" />
                </UiAnchor>
                <UiAnchor anchor="bottom-left" offsetX={16} offsetY={16}>
                    <Badge label="Controls" color="#5E806B" />
                </UiAnchor>
            </UiViewport>
        </div>
    ),
}

export const EmbeddedGame: Story = {
    render: () => (
        <div style={{ width: '300px', height: '220px', margin: '0 auto' }}>
            <UiViewport mode="fill">
                <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                <UiAnchor anchor="top-left" offsetX={8} offsetY={8}>
                    <Badge label="Mini HUD" />
                </UiAnchor>
            </UiViewport>
        </div>
    ),
}

export const Interactive: Story = {
    render: () => {
        const handleClick = fn()

        return (
            <div style={{ width: '100%', height: '360px' }}>
                <UiViewport mode="contain" aspectRatio={16 / 9}>
                    <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                    <UiAnchor anchor="center" interactive={true}>
                        <button
                            type="button"
                            onClick={handleClick}
                            data-testid="interactive-btn"
                            style={{
                                padding: '10px 20px',
                                background: '#D99B47',
                                border: 'none',
                                borderRadius: '8px',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                            }}
                        >
                            Interactive Button
                        </button>
                    </UiAnchor>
                </UiViewport>
            </div>
        )
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const btn = canvas.getByTestId('interactive-btn')
        await expect(btn).toBeInTheDocument()
        await userEvent.click(btn)
    },
}

export const NonInteractive: Story = {
    render: () => {
        const [worldClicks, setWorldClicks] = useState(0)

        return (
            <div style={{ width: '100%', height: '360px' }}>
                <UiViewport mode="contain" aspectRatio={16 / 9}>
                    {/* Кликабельный игровой мир под якорем */}
                    <button
                        type="button"
                        onClick={() => setWorldClicks((c) => c + 1)}
                        data-testid="world-layer"
                        style={{
                            width: '100%',
                            height: '100%',
                            background: '#18212f',
                            border: 'none',
                            color: '#fff',
                            cursor: 'pointer',
                        }}
                    >
                        World Canvas (Clicks: {worldClicks}) — Click anywhere!
                    </button>
                    <UiAnchor anchor="center" interactive={false}>
                        <div
                            data-testid="non-interactive-badge"
                            style={{
                                padding: '14px 24px',
                                background: '#B0372E',
                                color: '#fff',
                                fontWeight: 'bold',
                                borderRadius: '8px',
                            }}
                        >
                            Non-Interactive HUD (Clicks pass through)
                        </div>
                    </UiAnchor>
                </UiViewport>
            </div>
        )
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const badge = canvas.getByTestId('non-interactive-badge')
        await expect(badge).toBeInTheDocument()
        // Клик прямо по плашке должен пройти в фоновую кнопку
        await userEvent.click(badge)
        const world = canvas.getByTestId('world-layer')
        await expect(world).toHaveTextContent(/Clicks: 1/)
    },
}

export const Resizable: Story = {
    render: () => {
        const [width, setWidth] = useState(500)

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <label style={{ color: '#fff' }}>
                    Width: {width}px
                    <input
                        type="range"
                        min={300}
                        max={800}
                        value={width}
                        onChange={(e) => setWidth(Number(e.target.value))}
                    />
                </label>
                <div style={{ width: `${width}px`, height: '320px', border: '2px solid #5E806B' }}>
                    <UiViewport mode="contain" aspectRatio={16 / 9}>
                        <div style={{ width: '100%', height: '100%', background: '#18212f' }} />
                        <UiAnchor anchor="top-right" offsetX={16} offsetY={16}>
                            <Badge label="Attached Top-Right" />
                        </UiAnchor>
                    </UiViewport>
                </div>
            </div>
        )
    },
}
