import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { useRef, useState } from 'react'
import {UiViewport, type ViewportMode} from './UiViewport.component'
import { UiAnchor } from '@/ui-components/UiAnchor'
import { UiModal } from '@/ui-components/UiModal'
import { HealthBarComponent } from '@/ui-components/HealthBar'
import { LanguageSwitcherComponent } from '@/ui-components/LanguageSwitcher'
import { TimeProgressComponent } from '@/ui-components/TimeProgress'
import { InventoryComponent } from '@/ui-components/Inventory'

const meta: Meta<typeof UiViewport> = {
    title: 'Layout/UiViewport',
    component: UiViewport,
    tags: ['autodocs'],
    parameters: {
        docs: {
            description: {
                component:
                    'Primary game viewport container. Supports fill and contain (letterboxing) modes, container queries and ref forwarding to the stage element.',
            },
        },
    },
    argTypes: {
        mode: {
            control: 'radio',
            options: ['fill', 'contain'],
            description: 'Scaling mode: fill parent or contain with letterboxing',
        },
        aspectRatio: {
            control: 'number',
            description: 'Aspect ratio (width / height) for contain mode',
        },
    },
    args: {
        mode: 'contain',
        aspectRatio: 16 / 9,
    },
}

export default meta
type Story = StoryObj<typeof UiViewport>

const MockWorldContent = ({ label = 'Game World' }: { label?: string }) => (
    <div
        style={{
            width: '100%',
            height: '100%',
            background: 'linear-gradient(135deg, #18212f 0%, #2a3b53 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#D99B47',
            fontFamily: 'sans-serif',
            fontWeight: 800,
            fontSize: '18px',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            border: '2px dashed rgba(217, 155, 71, 0.4)',
            boxSizing: 'border-box',
        }}
    >
        {label}
    </div>
)

export const Fill: Story = {
    args: {
        mode: 'fill',
    },
    render: (args) => (
        <div style={{ width: '100%', height: '400px', background: '#0a0a0c' }}>
            <UiViewport {...args}>
                <MockWorldContent label="Fill Viewport (100% Parent)" />
            </UiViewport>
        </div>
    ),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const viewport = canvas.getByTestId('willy-ui-viewport')
        const stage = canvas.getByTestId('willy-ui-viewport-stage')

        await expect(viewport).toBeInTheDocument()
        await expect(viewport).toHaveClass('willy-ui-viewport--fill')
        await expect(stage).toBeInTheDocument()
    },
}

export const Landscape: Story = {
    args: {
        mode: 'contain',
        aspectRatio: 16 / 9,
    },
    render: (args) => (
        <div style={{ width: '100%', height: '450px', background: '#0a0a0c' }}>
            <UiViewport {...args}>
                <MockWorldContent label="Landscape 16:9 Aspect Ratio" />
            </UiViewport>
        </div>
    ),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const stage = canvas.getByTestId('willy-ui-viewport-stage')
        await expect(stage).toBeInTheDocument()
        const rect = stage.getBoundingClientRect()
        const ratio = rect.width / rect.height
        await expect(Math.abs(ratio - 16 / 9)).toBeLessThan(0.08)
    },
}

export const Portrait: Story = {
    args: {
        mode: 'contain',
        aspectRatio: 9 / 16,
    },
    render: (args) => (
        <div style={{ width: '100%', height: '480px', background: '#0a0a0c' }}>
            <UiViewport {...args}>
                <MockWorldContent label="Portrait 9:16 Game" />
            </UiViewport>
        </div>
    ),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const stage = canvas.getByTestId('willy-ui-viewport-stage')
        await expect(stage).toBeInTheDocument()
        const rect = stage.getBoundingClientRect()
        const ratio = rect.width / rect.height
        await expect(Math.abs(ratio - 9 / 16)).toBeLessThan(0.08)
    },
}

export const Classic: Story = {
    args: {
        mode: 'contain',
        aspectRatio: 4 / 3,
    },
    render: (args) => (
        <div style={{ width: '100%', height: '400px', background: '#0a0a0c' }}>
            <UiViewport {...args}>
                <MockWorldContent label="Classic 4:3 Aspect Ratio" />
            </UiViewport>
        </div>
    ),
}

export const Square: Story = {
    args: {
        mode: 'contain',
        aspectRatio: 1,
    },
    render: (args) => (
        <div style={{ width: '100%', height: '400px', background: '#0a0a0c' }}>
            <UiViewport {...args}>
                <MockWorldContent label="Square 1:1 Aspect Ratio" />
            </UiViewport>
        </div>
    ),
}

export const Embedded: Story = {
    args: {
        mode: 'contain',
        aspectRatio: 16 / 9,
    },
    render: (args) => (
        <div
            style={{
                width: '320px',
                height: '240px',
                border: '4px solid #5E806B',
                boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                margin: '0 auto',
            }}
        >
            <UiViewport {...args}>
                <MockWorldContent label="Embedded 320x240" />
            </UiViewport>
        </div>
    ),
}

export const Resizable: Story = {
    render: () => {
        const [width, setWidth] = useState(600)
        const [height, setHeight] = useState(360)

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
                    <label style={{ color: '#fff', fontSize: '14px', fontFamily: 'sans-serif' }}>
                        Parent Width: {width}px
                        <input
                            type="range"
                            min={300}
                            max={900}
                            value={width}
                            onChange={(e) => setWidth(Number(e.target.value))}
                            style={{ display: 'block' }}
                        />
                    </label>
                    <label style={{ color: '#fff', fontSize: '14px', fontFamily: 'sans-serif' }}>
                        Parent Height: {height}px
                        <input
                            type="range"
                            min={200}
                            max={600}
                            value={height}
                            onChange={(e) => setHeight(Number(e.target.value))}
                            style={{ display: 'block' }}
                        />
                    </label>
                </div>
                <div
                    style={{
                        width: `${width}px`,
                        height: `${height}px`,
                        border: '2px solid #D99B47',
                        transition: 'width 0.1s, height 0.1s',
                    }}
                >
                    <UiViewport mode="contain" aspectRatio={16 / 9}>
                        <MockWorldContent label={`Viewport inside ${width}x${height}`} />
                    </UiViewport>
                </div>
            </div>
        )
    },
}

export const Fullscreen: Story = {
    render: () => {
        const containerRef = useRef<HTMLDivElement>(null)

        const handleToggleFullscreen = () => {
            if (!containerRef.current) return
            if (!document.fullscreenElement) {
                containerRef.current.requestFullscreen().catch((err) => {
                    console.warn('Fullscreen request denied in current context:', err)
                })
            } else {
                void document.exitFullscreen()
            }
        }

        return (
            <div
                ref={containerRef}
                style={{
                    position: 'relative',
                    width: '100%',
                    height: '420px',
                    background: '#000',
                }}
            >
                <UiViewport mode="contain" aspectRatio={16 / 9}>
                    <MockWorldContent label="Fullscreen Demo Viewport" />
                </UiViewport>
                <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    style={{
                        position: 'absolute',
                        top: '12px',
                        right: '12px',
                        zIndex: 100,
                        padding: '8px 12px',
                        background: '#D99B47',
                        color: '#1A120F',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                    }}
                >
                    Toggle Fullscreen
                </button>
            </div>
        )
    },
}

export const ContainerQueries: Story = {
    render: () => (
        <div style={{ width: '100%', height: '420px' }}>
            <UiViewport mode="contain" aspectRatio={16 / 9}>
                <div
                    style={{
                        width: '100%',
                        height: '100%',
                        background: '#18212f',
                        padding: '24px',
                        boxSizing: 'border-box',
                    }}
                >
                    <div
                        style={{
                            padding: '16px',
                            background: '#D99B47',
                            color: '#1A120F',
                            fontWeight: 'bold',
                            borderRadius: '8px',
                        }}
                    >
                        Adaptive Container Query Widget (Stage is container-type: inline-size)
                    </div>
                </div>
            </UiViewport>
        </div>
    ),
}

export const GameLayout: Story = {
    render: () => {
        const [isModalOpen, setModalOpen] = useState(false)
        const [mode, setMode] = useState<ViewportMode>('contain')
        const [aspectRatio, setAspectRatio] = useState(16 / 9)

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={() => setMode(mode === 'contain' ? 'fill' : 'contain')}
                        style={{ padding: '6px 12px', cursor: 'pointer' }}
                    >
                        Toggle Mode: {mode}
                    </button>
                    <button
                        type="button"
                        onClick={() => setAspectRatio(aspectRatio === 16 / 9 ? 9 / 16 : 16 / 9)}
                        style={{ padding: '6px 12px', cursor: 'pointer' }}
                    >
                        Aspect: {aspectRatio === 16 / 9 ? '16:9' : '9:16'}
                    </button>
                    <button
                        type="button"
                        onClick={() => setModalOpen(true)}
                        style={{ padding: '6px 12px', cursor: 'pointer', background: '#D99B47' }}
                    >
                        Open Modal (InventoryComponent)
                    </button>
                </div>

                <div
                    style={{
                        width: '100%',
                        height: '520px',
                        border: '2px solid #5E806B',
                        position: 'relative',
                    }}
                >
                    <UiViewport mode={mode} aspectRatio={aspectRatio}>
                        <MockWorldContent label="Game Canvas World Layer (z-index: 0)" />

                        {/* HUD Anchors */}
                        <UiAnchor anchor="top-left" offsetX={12} offsetY={12}>
                            <HealthBarComponent currentHealth={75} showValue />
                        </UiAnchor>

                        <UiAnchor anchor="top-center" offsetY={10}>
                            <TimeProgressComponent allTime={60} remainingTime={42} />
                        </UiAnchor>

                        <UiAnchor anchor="top-right" offsetX={12} offsetY={12}>
                            <LanguageSwitcherComponent />
                        </UiAnchor>

                        <UiAnchor anchor="bottom-center" offsetY={12}>
                            <InventoryComponent items={[{ name: 'food', amount: 4, maxStackSize: 5 }]} />
                        </UiAnchor>

                        {/* Modal Layer */}
                        <UiModal
                            open={isModalOpen}
                            onClose={() => setModalOpen(false)}
                            ariaLabel="Modal InventoryComponent Dialog"
                        >
                            <div
                                style={{
                                    background: '#2C1F1A',
                                    padding: '20px',
                                    borderRadius: '12px',
                                    border: '2px solid #D99B47',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '12px',
                                    alignItems: 'center',
                                }}
                            >
                                <h3 style={{ margin: 0, color: '#F7E7CE' }}>Player Backpack</h3>
                                <InventoryComponent
                                    items={[
                                        { name: 'food', amount: 5, maxStackSize: 5 },
                                        { name: 'food', amount: 2, maxStackSize: 5 },
                                    ]}
                                />
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    style={{
                                        padding: '8px 16px',
                                        background: '#B0372E',
                                        color: '#fff',
                                        border: 'none',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    Close Backpack
                                </button>
                            </div>
                        </UiModal>
                    </UiViewport>
                </div>
            </div>
        )
    },
}
