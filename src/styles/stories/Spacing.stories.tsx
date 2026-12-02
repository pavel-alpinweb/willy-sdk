import type { Meta, StoryObj } from '@storybook/react';
import './foundations.scss';

const meta: Meta = {
    title: 'Foundations/Spacing',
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
                <h1>Willy SDK Spacing Scale</h1>
                <p>Fixed geometric scale: 4, 8, 12, 16, 24, 32, 48, 64 px</p>
            </header>

            <section className="foundations-section">
                <h2>Tokens & Measurements</h2>
                {[
                    { token: '--willy-space-1', px: 4 },
                    { token: '--willy-space-2', px: 8 },
                    { token: '--willy-space-3', px: 12 },
                    { token: '--willy-space-4', px: 16 },
                    { token: '--willy-space-6', px: 24 },
                    { token: '--willy-space-8', px: 32 },
                    { token: '--willy-space-12', px: 48 },
                    { token: '--willy-space-16', px: 64 },
                ].map((item) => (
                    <div key={item.token} className="spacing-row">
                        <span className="spacing-label">{item.px}px</span>
                        <span className="spacing-label" style={{ width: '160px' }}>{item.token}</span>
                        <div
                            className="spacing-bar"
                            style={{ width: `var(${item.token})` }}
                        />
                    </div>
                ))}
            </section>
        </div>
    ),
};
