import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import './foundations.scss';

const meta: Meta = {
    title: 'Foundations/Motion',
    parameters: {
        layout: 'fullscreen',
    },
};

export default meta;
type Story = StoryObj;

const MotionDemo = () => {
    const [playing, setPlaying] = useState(false);

    return (
        <div className="foundations-container">
            <header className="foundations-header">
                <h1>Willy SDK Motion & Timing</h1>
                <p>Standardized durations, ease-out curve, and prefers-reduced-motion support</p>
            </header>

            <div style={{ marginBottom: 'var(--willy-space-4)' }}>
                <button
                    type="button"
                    className="mechanical-button primary"
                    onClick={() => setPlaying((v) => !v)}
                >
                    {playing ? 'Reset Motion' : 'Trigger Animations'}
                </button>
            </div>

            <section className="foundations-section">
                <h2>Animation Durations</h2>
                {[
                    { name: 'Fast (Mechanical snaps, hover)', duration: '100ms', token: '--willy-duration-fast' },
                    { name: 'Normal (Panel expands, dialogs)', duration: '180ms', token: '--willy-duration-normal' },
                    { name: 'Slow (Page transitions, scenes changes)', duration: '300ms', token: '--willy-duration-slow' },
                ].map((item) => (
                    <div key={item.token} className={`motion-row ${playing ? 'playing' : ''}`}>
                        <div className="motion-meta">
                            <span>{item.name}</span>
                            <span>{item.token} ({item.duration})</span>
                        </div>
                        <div className="motion-track" style={{ containerType: 'inline-size' }}>
                            <div
                                className="motion-box"
                                style={{
                                    transition: `transform var(${item.token}) var(--willy-ease-default)`,
                                }}
                            />
                        </div>
                    </div>
                ))}
            </section>
        </div>
    );
};

export const Default: Story = {
    render: () => <MotionDemo />,
};
