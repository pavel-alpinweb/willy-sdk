import type { Meta, StoryObj } from '@storybook/react';
import './foundations.scss';

const meta: Meta = {
    title: 'Foundations/Shapes',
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
                <h1>Willy SDK Shapes & Radii</h1>
                <p>Simple geometric silhouettes, moderate roundings: 4, 8, 12, 16 px & full pill</p>
            </header>

            <section className="foundations-section">
                <h2>Border Radii Scale</h2>
                <div className="shapes-grid">
                    {[
                        { label: 'sm (4px)', token: '--willy-radius-sm' },
                        { label: 'md (8px)', token: '--willy-radius-md' },
                        { label: 'lg (12px)', token: '--willy-radius-lg' },
                        { label: 'xl (16px)', token: '--willy-radius-xl' },
                        { label: 'full (round)', token: '--willy-radius-full' },
                    ].map((item) => (
                        <div key={item.token} className="shape-card">
                            <div
                                className="shape-preview"
                                style={{ borderRadius: `var(${item.token})` }}
                            />
                            <span className="shape-label">{item.label}</span>
                            <span className="shape-label">{item.token}</span>
                        </div>
                    ))}
                </div>
            </section>

            <section className="foundations-section">
                <h2>Interactive Sizing & Minimum Tap Targets</h2>
                <div className="shapes-grid">
                    {[
                        { label: 'Min Tap (44×44px)', width: 44, height: 44 },
                        { label: 'Height SM (44px)', width: 90, height: 44 },
                        { label: 'Height MD (48px)', width: 110, height: 48 },
                        { label: 'Height LG (56px)', width: 130, height: 56 },
                    ].map((item) => (
                        <div key={item.label} className="shape-card">
                            <div
                                style={{
                                    width: `${item.width}px`,
                                    height: `${item.height}px`,
                                    backgroundColor: 'var(--willy-color-primary)',
                                    borderRadius: 'var(--willy-radius-md)',
                                }}
                            />
                            <span className="shape-label">{item.label}</span>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    ),
};
