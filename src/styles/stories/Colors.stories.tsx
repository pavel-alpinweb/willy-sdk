import type { Meta, StoryObj } from '@storybook/react';
import './foundations.scss';

const meta: Meta = {
    title: 'Foundations/Colors',
    parameters: {
        layout: 'fullscreen',
    },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
    render: () => (
        <div className="foundations-container">
            <header className="foundations-header">
                <h1>Willy Palette & Semantic Colors</h1>
                <p>Industrial Steampunk — 6 Base Artistic Colors, Shades, and Semantic Mapping</p>
            </header>

            <section className="foundations-section">
                <h2>Semantic Tokens (Used by UI)</h2>
                <div className="color-grid">
                    {[
                        { name: 'Primary Action', token: '--willy-color-primary' },
                        { name: 'Primary Hover', token: '--willy-color-primary-hover' },
                        { name: 'Primary Shadow', token: '--willy-color-primary-shadow' },
                        { name: 'Secondary Action', token: '--willy-color-secondary' },
                        { name: 'Secondary Hover', token: '--willy-color-secondary-hover' },
                        { name: 'Secondary Shadow', token: '--willy-color-secondary-shadow' },
                        { name: 'Success State', token: '--willy-color-success' },
                        { name: 'Danger State', token: '--willy-color-danger' },
                        { name: 'Warning State', token: '--willy-color-warning' },
                        { name: 'Accent', token: '--willy-color-accent' },
                        { name: 'Background', token: '--willy-color-bg' },
                        { name: 'Surface', token: '--willy-color-surface' },
                        { name: 'Surface Raised', token: '--willy-color-surface-raised' },
                        { name: 'Surface Inset', token: '--willy-color-surface-inset' },
                        { name: 'Surface Panel', token: '--willy-color-surface-panel' },
                        { name: 'Text Primary', token: '--willy-color-text-primary' },
                        { name: 'Text Secondary', token: '--willy-color-text-secondary' },
                        { name: 'Text on Primary', token: '--willy-color-text-on-primary' },
                        { name: 'Disabled State', token: '--willy-color-disabled' },
                        { name: 'Focus Outline', token: '--willy-color-focus' },
                    ].map((item) => (
                        <div key={item.token} className="color-card">
                            <div
                                className="color-swatch"
                                style={{ backgroundColor: `var(${item.token})` }}
                            />
                            <div className="color-info">
                                <span className="color-name">{item.name}</span>
                                <span className="color-token">{item.token}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <section className="foundations-section">
                <h2>Base Artistic Colors (Original 6)</h2>
                <div className="color-grid">
                    {[
                        { name: 'Red', hex: '#B0372E', dark: '#7F2821', light: '#D16B61' },
                        { name: 'Green', hex: '#5E806B', dark: '#3D5647', light: '#8BA596' },
                        { name: 'Brass', hex: '#D99B47', dark: '#BB7B26', light: '#E8BE8A' },
                        { name: 'Copper', hex: '#B56F44', dark: '#814D2F', light: '#D39B79' },
                        { name: 'Brown', hex: '#7F4837', dark: '#563024', light: '#A87563' },
                        { name: 'Dark', hex: '#2C1F1A', dark: '#1B1310', light: '#49352D' },
                    ].map((item) => (
                        <div key={item.name} className="color-card">
                            <div className="color-swatch" style={{ backgroundColor: item.hex }} />
                            <div className="color-info">
                                <span className="color-name">{item.name}</span>
                                <span className="color-token">{item.hex}</span>
                                <div style={{ display: 'flex', gap: '4px', marginTop: '4px' }}>
                                    <div style={{ width: '16px', height: '16px', background: item.light }} title="Light" />
                                    <div style={{ width: '16px', height: '16px', background: item.hex }} title="Base" />
                                    <div style={{ width: '16px', height: '16px', background: item.dark }} title="Dark" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    ),
};
