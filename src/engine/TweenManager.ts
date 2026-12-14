import { gsap } from 'gsap';

export interface ITweenManager {
    update(deltaMS: number): void;
    to(target: object, vars: gsap.TweenVars): gsap.core.Tween;
    fromTo(target: object, from: gsap.TweenVars, to: gsap.TweenVars): gsap.core.Tween;
    timeline(vars?: gsap.TimelineVars): gsap.core.Timeline;
    kill(target: object): void;
    pauseAll(): void;
    resumeAll(): void;
    clear(): void;
    destroy(): void;
}

export class TweenManager implements ITweenManager {
    private readonly root = gsap.timeline({ paused: true, autoRemoveChildren: true, smoothChildTiming: true });
    private paused = false;
    private destroyed = false;

    public update(deltaMS: number): void {
        if (this.destroyed || this.paused || deltaMS <= 0) return;
        this.root.totalTime(this.root.time() + deltaMS / 1000);
    }

    public to(target: object, vars: gsap.TweenVars): gsap.core.Tween {
        this.assertAlive();
        return this.attach(gsap.to(target, vars));
    }

    public fromTo(target: object, from: gsap.TweenVars, to: gsap.TweenVars): gsap.core.Tween {
        this.assertAlive();
        return this.attach(gsap.fromTo(target, from, to));
    }

    public timeline(vars?: gsap.TimelineVars): gsap.core.Timeline {
        this.assertAlive();
        return this.attach(gsap.timeline(vars));
    }

    public kill(target: object): void {
        // Cancel the entire effect, including callbacks queued after the target's tween.
        for (const tween of this.root.getTweensOf(target)) {
            let effect: gsap.core.Animation = tween;
            while (effect.parent && effect.parent !== this.root) effect = effect.parent;
            if (effect.parent === this.root) effect.kill();
        }
    }

    public pauseAll(): void {
        this.paused = true;
    }

    public resumeAll(): void {
        this.paused = false;
    }

    public clear(): void {
        this.root.clear();
        this.resumeAll();
    }

    public destroy(): void {
        if (this.destroyed) return;
        this.destroyed = true;
        this.root.clear();
        this.root.kill();
    }

    private attach<T extends gsap.core.Animation>(animation: T): T {
        if (!this.root.duration()) this.root.time(0);
        this.root.add(animation, this.root.time());
        return animation;
    }

    private assertAlive(): void {
        if (this.destroyed) throw new Error('TweenManager has been destroyed.');
    }
}
