import type { Meta, StoryObj } from '@storybook/react';
import './foundations.scss';

const meta: Meta = {
    title: 'Foundations/Shadows',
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
                <h1>Willy SDK Mechanical Depth</h1>
                <p>Solid mechanical depth: opaque planar offsets without blur, gradients, or soft shadows</p>
            </header>

            <section className="foundations-section">
                <h2>Interactive Push Buttons (Test Click & Active States)</h2>
                <div className="shadows-grid">
                    <button type="button" className="mechanical-button primary">
                        Primary Action
                    </button>
                    <button type="button" className="mechanical-button secondary">
                        Secondary Action
                    </button>
                    <button type="button" className="mechanical-button danger">
                        Danger Action
                    </button>
                    <button type="button" className="mechanical-button disabled" disabled>
                        Disabled State
                    </button>
                </div>
            </section>

            <section className="foundations-section">
                <h2>Simulated States</h2>
                <div className="shadows-grid">
                    <button type="button" className="mechanical-button primary" data-state="idle">
                        Idle State (+4px)
                    </button>
                    <button
                        type="button"
                        className="mechanical-button primary"
                        data-state="pressed"
                    >
                        Pressed (+1px)
                    </button>
                </div>
            </section>
        </div>
    ),
};
