import { useLayoutEffect, useRef, useState } from 'react';
import { Container } from 'pixi.js';
import preview from '../../../.storybook/preview';
import gameplay from '@/configs/gameplay.json';
import { itemEffectsComposition } from '@/compositions/ItemEffects.composition';
import { TweenManager } from '@/engine/TweenManager';
import { InventoryComponent } from '@/ui-components/Inventory';
import './foundations.scss';

const meta = preview.meta({
    title: 'Foundations/Motion',
    parameters: {
        layout: 'fullscreen',
    },
});

export default meta;
const { idle, pickup, inventoryAppear, stackIncrease } = gameplay.itemEffects;
const { food } = gameplay.inventory.items;

function GameplayDemo() {
    const image = useRef<HTMLImageElement>(null);
    const pose = useRef({ x: 0, y: 0, angle: 0 });
    const [flying, setFlying] = useState(false);
    const [collected, setCollected] = useState(false);

    useLayoutEffect(() => {
        const element = image.current;
        const stage = element?.parentElement;
        if (!element || !stage || collected) return;

        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        const tweens = new TweenManager();
        const display = new Container();
        const screen = { width: stage.clientWidth, height: stage.clientHeight };
        if (!flying) pose.current = { x: screen.width * 0.2, y: screen.height * 0.65, angle: 0 };
        display.position.set(pose.current.x, pose.current.y);
        display.angle = pose.current.angle;
        let frame = 0;
        let last = performance.now();
        const draw = () => {
            element.style.transform = `translate(${display.x}px, ${display.y}px) translate(-50%, -100%) rotate(${display.angle}deg) scale(${display.scale.x})`;
        };
        const tick = (now: number) => {
            tweens.update(Math.max(0, now - last));
            last = now;
            draw();
            frame = requestAnimationFrame(tick);
        };
        const arrive = () => {
            setCollected(true);
            setFlying(false);
        };
        const play = () => {
            cancelAnimationFrame(frame);
            tweens.clear();
            if (reduced.matches) {
                if (flying) arrive();
                return;
            }
            if (flying) itemEffectsComposition.pickup(tweens, display, screen, pickup, arrive);
            else itemEffectsComposition.idle(tweens, display, idle);
            last = performance.now();
            frame = requestAnimationFrame(tick);
        };
        draw();
        play();
        reduced.addEventListener('change', play);
        return () => {
            pose.current = { x: display.x, y: display.y, angle: display.angle };
            reduced.removeEventListener('change', play);
            cancelAnimationFrame(frame);
            tweens.destroy();
            display.destroy();
        };
    }, [flying, collected]);

    return (
        <section className="foundations-section motion-row">
            <h2>Gameplay · Предметы на карте</h2>
            <div className="motion-meta">
                <span>Подъём {idle.offsetY} px · {idle.duration * 1000} мс · {idle.ease}</span>
                <span>Полёт {pickup.rotation}° · {pickup.duration * 1000} мс · {pickup.ease}</span>
            </div>
            <div className="motion-stage">
                <img ref={image} hidden={collected} src={`./${gameplay.img.food.filePath}`} alt="Банка масла" width={food.displayWidth} height={food.displayHeight} />
            </div>
            <InventoryComponent items={collected ? [{ name: food.name, amount: 1 }] : []} />
            <button type="button" disabled={flying} onClick={() => collected ? setCollected(false) : setFlying(true)}>{collected ? 'Вернуть на карту' : 'Подобрать банку'}</button>
        </section>
    );
}

function InventoryDemo() {
    const [count, setCount] = useState(0);
    const full = count >= food.maxStackSize;
    return (
        <section className="foundations-section motion-row">
            <h2>Expressive UI · Инвентарь</h2>
            <div className="motion-meta">
                <span>Появление · {inventoryAppear.duration * 1000} мс · {inventoryAppear.ease}</span>
                <span>Пульс · {stackIncrease.duration * 1000} мс × {stackIncrease.repeat + 1} · {stackIncrease.ease}</span>
            </div>
            <InventoryComponent items={count ? [{ name: food.name, amount: count }] : []} />
            <button type="button" onClick={() => setCount(full ? 0 : count + 1)}>{full ? 'Очистить ячейку' : count ? 'Пополнить стек' : 'Добавить предмет'}</button>
        </section>
    );
}

const MotionDemo = () => {
    const [playing, setPlaying] = useState(false);

    return (
        <div className="foundations-container motion-demo">
            <header className="foundations-header">
                <h1>Willy SDK Motion & Timing</h1>
                <p>Сравните отклик интерфейса, анимации инвентаря и движение предметов. При включённом уменьшении движения переходы в демо пропускаются.</p>
            </header>

            <section className="foundations-section">
                <h2>Mechanical UI · Стандартные переходы ease-out</h2>
                <button
                    type="button"
                    className="mechanical-button primary"
                    onClick={() => setPlaying((v) => !v)}
                >
                    {playing ? 'Вернуть в начало' : 'Сравнить скорости'}
                </button>
                {[
                    { name: 'Fast · Наведение и нажатие', duration: '100 мс', token: '--willy-duration-fast' },
                    { name: 'Normal · Панели и диалоги', duration: '180 мс', token: '--willy-duration-normal' },
                    { name: 'Slow · Смена сцены', duration: '300 мс', token: '--willy-duration-slow' },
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
            <div className="motion-examples">
                <InventoryDemo />
                <GameplayDemo />
            </div>
        </div>
    );
};

export const Default = meta.story({ render: () => <MotionDemo /> });
