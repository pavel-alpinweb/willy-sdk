import type { Container } from 'pixi.js';
import type gameplay from '@/configs/gameplay.json';
import type { ITweenManager } from '@/engine/TweenManager.ts';

/**
 * Настройка анимаций предметов в src/configs/gameplay.json → itemEffects
 *
 * Общие параметры
 *   enabled — true включает эффект, false пропускает его. Без pickup предмет зачисляется сразу.
 *   duration — секунды на движение в одну сторону. Чем больше значение, тем медленнее движение.
 *   ease — как меняется скорость. sine.inOut плавно разгоняет и тормозит, power2.in ускоряет
 *     к концу, sine.out плавно тормозит, back.out(1.2) даёт пружинящий выход за конечный размер.
 *     Чем больше число в back.out(...), тем сильнее отскок.
 *   repeat (idle и stackIncrease) — дополнительные повторы. 0 — без повторов, -1 — бесконечно.
 *   yoyo — при true каждый второй проход идёт обратно. Для одного пульса задайте repeat = 1
 *     и yoyo = true. При duration = 0.1 увеличение и возврат вместе займут 0.2 секунды.
 *
 * idle — покачивание на карте, в том числе после выбрасывания
 *   offsetY — высота подъёма в пикселях игрового мира. 0 оставляет только наклон.
 *   rotation — наклон в градусах в каждую сторону. При 4 предмет качается от −4° до +4°.
 *   randomPhase — true запускает предметы с разных точек цикла, чтобы они качались вразнобой.
 *
 * pickup — полёт к инвентарю
 *   arcHeight — на сколько экранных пикселей середина дуги выше прямого пути. 0 — полёт по прямой.
 *   targetX — доля ширины экрана от левого края. 0.5 — центр.
 *   targetY — доля высоты экрана от верхнего края. 0.94 — на 6% выше нижнего края.
 *   endScale — размер при подлёте относительно начального. 0.4 оставляет 40% исходного размера.
 *   rotation — поворот за весь полёт в градусах. 360 — оборот по часовой стрелке, −360 — против.
 *
 * inventoryAppear — появление иконки в новой ячейке
 *   startScale — начальный размер иконки. 0.3 — 30% обычного размера.
 *   endScale — конечный размер иконки. 1 — обычный размер.
 *
 * stackIncrease — пульсация при добавлении предмета в существующий стек
 *   iconScale — до какого размера увеличивается иконка. 1.2 — на 20% больше обычного.
 *   counterScale — до какого размера увеличивается счётчик. 1.3 — на 30% больше обычного.
 */
export type ItemEffectsConfig = typeof gameplay.itemEffects;

export const itemEffectsComposition = {
    /** Запускает покачивание визуального элемента. Для возврата в исходную позу вызовите tween.revert(). */
    idle(tweens: ITweenManager, display: Container, config: ItemEffectsConfig['idle']): gsap.core.Tween | null {
        if (!config.enabled) return null;

        const { offsetY, rotation, duration, ease, repeat, yoyo, randomPhase } = config;
        const from = { y: display.y, angle: display.angle - rotation };
        const to = { y: display.y - offsetY, angle: display.angle + rotation, duration, ease, repeat, yoyo };
        const tween = tweens.fromTo(display, from, to);
        if (randomPhase) tween.totalTime(Math.random() * duration * (yoyo ? 2 : 1));
        return tween;
    },

    /** Объект уже находится в экранном слое. Размеры экрана заданы в координатах этого слоя. */
    pickup(tweens: ITweenManager, display: Container, screen: { width: number; height: number }, config: ItemEffectsConfig['pickup'], onComplete: () => void): gsap.core.Tween | null {
        if (!config.enabled) {
            onComplete();
            return null;
        }

        const { duration, ease, arcHeight, targetX, targetY, endScale, rotation } = config;
        const startY = display.y;
        const deltaY = screen.height * targetY - startY;
        const { x: scaleX, y: scaleY } = display.scale;
        const x = screen.width * targetX;
        const angle = display.angle + rotation;

        function onUpdate(this: gsap.core.Tween): void {
            const t = this.ratio;
            const scale = 1 + (endScale - 1) * t;
            display.y = startY + deltaY * t - 4 * arcHeight * t * (1 - t);
            display.scale.set(scaleX * scale, scaleY * scale);
        }

        return tweens.to(display, { x, angle, duration, ease, onUpdate, onComplete });
    },

    inventoryAppear(tweens: Pick<ITweenManager, 'fromTo'>, icon: HTMLElement, config: ItemEffectsConfig['inventoryAppear']): gsap.core.Tween | null {
        if (!config.enabled) return null;

        const { startScale, endScale, duration, ease } = config;
        return tweens.fromTo(icon, { scale: startScale }, { scale: endScale, duration, ease });
    },

    stackIncrease(tweens: Pick<ITweenManager, 'timeline'>, icon: HTMLElement, counter: HTMLElement, config: ItemEffectsConfig['stackIncrease']): gsap.core.Timeline | null {
        if (!config.enabled) return null;

        const { duration, ease, repeat, yoyo, iconScale, counterScale } = config;
        const timeline = tweens.timeline({ defaults: { duration, ease, repeat, yoyo } });
        timeline.fromTo(icon, { scale: 1 }, { scale: iconScale }, 0);
        timeline.fromTo(counter, { scale: 1 }, { scale: counterScale }, 0);
        return timeline;
    },
};
