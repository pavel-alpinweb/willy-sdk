import type { Meta, StoryObj } from '@storybook/react';
import './foundations.scss';

const meta: Meta = {
    title: 'Foundations/Typography',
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
                <h1>Willy SDK Typography Scale</h1>
                <p>Display and Body system fallback stacks with dual English & Russian support</p>
            </header>

            <section className="foundations-section">
                <h2>Type Hierarchy</h2>
                {[
                    { level: 'Display', size: '36px (2.25rem)', lh: '1.15', weight: '700', style: { fontSize: '2.25rem', lineHeight: 1.15, fontWeight: 700 } },
                    { level: 'Heading 1', size: '28px (1.75rem)', lh: '1.20', weight: '700', style: { fontSize: '1.75rem', lineHeight: 1.2, fontWeight: 700 } },
                    { level: 'Heading 2', size: '22px (1.375rem)', lh: '1.25', weight: '600', style: { fontSize: '1.375rem', lineHeight: 1.25, fontWeight: 600 } },
                    { level: 'Heading 3', size: '18px (1.125rem)', lh: '1.30', weight: '600', style: { fontSize: '1.125rem', lineHeight: 1.3, fontWeight: 600 } },
                    { level: 'Body', size: '16px (1rem)', lh: '1.45', weight: '400', style: { fontSize: '1rem', lineHeight: 1.45, fontWeight: 400 } },
                    { level: 'Small', size: '14px (0.875rem)', lh: '1.40', weight: '400', style: { fontSize: '0.875rem', lineHeight: 1.4, fontWeight: 400 } },
                    { level: 'Caption', size: '12px (0.75rem)', lh: '1.35', weight: '400', style: { fontSize: '0.75rem', lineHeight: 1.35, fontWeight: 400 } },
                ].map((item) => (
                    <div key={item.level} className="typography-row">
                        <div className="typography-meta">
                            {item.level} — {item.size} / LH {item.lh} / Weight {item.weight}
                        </div>
                        <div style={item.style}>
                            Robofactory Core: Charlie & Willy Online (Робофабрика: Чарли и Вилли)
                        </div>
                    </div>
                ))}
            </section>

            <section className="foundations-section">
                <h2>Tabular Numbers (Game HUD Counters)</h2>
                <div className="typography-row">
                    <div className="typography-meta">font-variant-numeric: tabular-nums</div>
                    <div style={{ fontSize: '1.375rem', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                        SCORE: 00948291 | COINS: 00042 | TIME: 02:45.89
                    </div>
                </div>
            </section>
        </div>
    ),
};
