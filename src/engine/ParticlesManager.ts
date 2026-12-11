import {
    Assets,
    Bounds,
    Particle,
    ParticleContainer,
    Point,
    Texture,
    UPDATE_PRIORITY,
    type Container,
    type PointData,
    type Ticker,
} from 'pixi.js';
import { UnorderedPool } from './UnorderedPool';

type ParticleRange = number | { min: number; max: number };
type ParticleTransition = { start: number; end: number };

export interface ParticleEffectConfig {
    textureKey: string;
    lifetimeMs: ParticleRange;
    quantity?: number;
    emissionIntervalMs?: number;
    speedPxPerSec?: ParticleRange;
    angleDegrees?: ParticleRange;
    acceleration?: PointData;
    sizePx?: number;
    scale?: ParticleTransition;
    alpha?: ParticleTransition;
}

export type ParticleEffectsConfig = Record<string, ParticleEffectConfig>;

/** A point in the scope container, or an offset in an object's local coordinates. */
export type ParticleOrigin = PointData | { target: Container; offset?: PointData };

export interface ParticleEmitterOptions {
    /** Resamples the target each frame. The default captures its position at creation. */
    follow?: boolean;
    emitting?: boolean;
}

export interface ParticleEffectHandle {
    destroy(): void;
}

export interface ParticleEmitterHandle extends ParticleEffectHandle {
    /** Controls future emissions. Live particles keep aging. */
    setEmitting(emitting: boolean): void;
}

export interface ParticleScope {
    /** Emits a single burst at the supplied position. */
    play(effectId: string, origin: ParticleOrigin): ParticleEffectHandle;
    createEmitter(effectId: string, origin: ParticleOrigin, options?: ParticleEmitterOptions): ParticleEmitterHandle;
    destroy(): void;
}

export interface IParticlesManager {
    init(ticker: Ticker, effects?: ParticleEffectsConfig): void;
    createScope(container: Container): ParticleScope;
    pause(): void;
    resume(): void;
    destroy(): void;
}

interface ResolvedEffect {
    config: ParticleEffectConfig;
    texture: Texture;
    baseScale: number;
}

interface ParticleState {
    renderable: Particle;
    batch?: ParticleBatch;
    ageMs: number;
    lifetimeMs: number;
    velocityX: number;
    velocityY: number;
}

interface EffectInstance {
    effect: ResolvedEffect;
    particles: Set<ParticleState>;
    position: Point;
    previousPosition: Point;
    followTarget?: { target: Container; offset: PointData };
    hasPreviousPosition: boolean;
    intervalMs: number;
    untilNextEmissionMs: number;
    emitting: boolean;
    finished: boolean;
}

interface ScopeState {
    container: Container;
    instances: Set<EffectInstance>;
    batches: Set<ParticleBatch>;
}

class ParticleBatch extends ParticleContainer {
    readonly #bounds = new Bounds();

    constructor(texture: Texture) {
        super({
            texture,
            eventMode: 'none',
            dynamicProperties: { position: true, vertex: true, color: true },
        });
    }

    // Pixi's default particle bounds are empty. The scene's lighting filter needs the rendered extent.
    public override get bounds(): Bounds {
        return this.#bounds;
    }

    public updateParticleBounds(startIndex = 0): void {
        if (startIndex === 0) this.#bounds.clear();
        for (let index = startIndex; index < this.particleChildren.length; index++) {
            const { x, y, scaleX, scaleY, texture } = this.particleChildren[index];
            const halfWidth = texture.orig.width * scaleX / 2;
            const halfHeight = texture.orig.height * scaleY / 2;
            this.#bounds.addFrame(x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight);
        }
    }
}

const ZERO = { x: 0, y: 0 };
const DEFAULT_SCALE = { start: 1, end: 1 };
const DEFAULT_ALPHA = { start: 1, end: 0 };
const DEFAULT_ANGLE = { min: 0, max: 360 };
const MAX_PARTICLES = 2_000;

export class ParticlesManager implements IParticlesManager {
    #ticker: Ticker | null = null;
    #paused = false;
    #effects = new Map<string, ResolvedEffect>();
    #scopes = new Set<ScopeState>();
    #pool = new UnorderedPool<ParticleState>();

    public init(ticker: Ticker, effects: ParticleEffectsConfig = {}): void {
        if (this.#ticker) throw new Error('ParticlesManager is already initialized.');

        const resolved = new Map<string, ResolvedEffect>();
        for (const [id, config] of Object.entries(effects)) {
            validateEffect(id, config);
            const texture = Assets.get<Texture | undefined>(config.textureKey);
            if (!(texture instanceof Texture) || texture.destroyed || !(texture.width > 0 && texture.height > 0)) {
                throw new Error(`Particle effect "${id}" requires a loaded texture "${config.textureKey}".`);
            }

            resolved.set(id, {
                config,
                texture,
                baseScale: config.sizePx === undefined ? 1 : config.sizePx / Math.max(texture.width, texture.height),
            });
        }

        this.#effects = resolved;
        this.#ticker = ticker;
        ticker.add(this.#tick, null, UPDATE_PRIORITY.NORMAL - 2);
    }

    public createScope(container: Container): ParticleScope {
        if (!this.#ticker) throw new Error('ParticlesManager must be initialized before creating a scope.');
        if (container.destroyed) throw new Error('Cannot create a particle scope in a destroyed container.');

        const scope: ScopeState = { container, instances: new Set(), batches: new Set() };
        this.#scopes.add(scope);
        return {
            play: (effectId, origin) => {
                const instance = this.#createInstance(scope, effectId, origin);
                if (!this.#paused) {
                    this.#emit(scope, instance, 1);
                    instance.finished = true;
                }
                return { destroy: () => this.#destroyInstance(scope, instance) };
            },
            createEmitter: (effectId, origin, options = {}) => {
                const instance = this.#createInstance(scope, effectId, origin, options);
                return {
                    setEmitting: (emitting) => {
                        if (instance.finished || instance.emitting === emitting) return;
                        instance.emitting = emitting;
                        instance.untilNextEmissionMs = 0;
                        instance.hasPreviousPosition = false;
                    },
                    destroy: () => this.#destroyInstance(scope, instance),
                };
            },
            destroy: () => this.#destroyScope(scope),
        };
    }

    public pause(): void {
        this.#paused = true;
    }

    public resume(): void {
        if (!this.#paused) return;
        for (const scope of this.#scopes) {
            for (const instance of scope.instances) instance.hasPreviousPosition = false;
        }
        this.#paused = false;
    }

    public destroy(): void {
        this.#ticker?.remove(this.#tick);
        this.#ticker = null;
        for (const scope of this.#scopes) this.#destroyScope(scope);
        this.#pool = new UnorderedPool<ParticleState>();
        this.#effects.clear();
        this.#paused = false;
    }

    #createInstance(
        scope: ScopeState,
        id: string,
        origin: ParticleOrigin,
        options?: ParticleEmitterOptions,
    ): EffectInstance {
        if (!this.#scopes.has(scope) || scope.container.destroyed) {
            throw new Error('Cannot play a particle effect in a destroyed scope.');
        }
        const effect = this.#effects.get(id);
        if (!effect) throw new Error(`Unknown particle effect "${id}".`);
        const intervalMs = options ? effect.config.emissionIntervalMs : 0;
        if (intervalMs === undefined) throw new Error(`Particle emitter "${id}" requires emissionIntervalMs.`);

        const position = new Point();
        let followTarget: EffectInstance['followTarget'];
        if ('target' in origin) {
            const { target, offset = ZERO } = origin;
            if (target.destroyed) throw new Error('Cannot emit particles from a destroyed object.');
            scope.container.toLocal(offset, target, position);
            if (options?.follow) followTarget = { target, offset: new Point(offset.x, offset.y) };
        } else {
            if (options?.follow) throw new Error('A following particle emitter requires an object target.');
            position.copyFrom(origin);
        }

        const instance: EffectInstance = {
            effect,
            particles: new Set(),
            position,
            previousPosition: new Point(),
            followTarget,
            hasPreviousPosition: false,
            intervalMs,
            untilNextEmissionMs: 0,
            emitting: options?.emitting ?? true,
            finished: false,
        };
        scope.instances.add(instance);
        return instance;
    }

    #tick = (ticker: Ticker): void => {
        const deltaMs = ticker.deltaMS;
        for (const scope of this.#scopes) {
            if (scope.container.destroyed) {
                this.#destroyScope(scope);
                continue;
            }
            if (this.#paused || !(deltaMs > 0) || !Number.isFinite(deltaMs)) continue;

            for (const instance of scope.instances) {
                this.#updateParticles(scope, instance, deltaMs);
                if (instance.followTarget?.target.destroyed) {
                    instance.followTarget = undefined;
                    instance.finished = true;
                }
                if (!instance.finished && instance.emitting) this.#updateEmission(scope, instance, deltaMs);
                if (instance.finished && instance.particles.size === 0) scope.instances.delete(instance);
            }
            for (const batch of scope.batches) batch.updateParticleBounds();
        }
    };

    #updateEmission(scope: ScopeState, instance: EffectInstance, deltaMs: number): void {
        if (instance.intervalMs === 0) {
            this.#emit(scope, instance, 1);
            instance.finished = true;
            return;
        }

        const follow = instance.followTarget;
        if (follow) scope.container.toLocal(follow.offset, follow.target, instance.position);

        const firstMs = instance.untilNextEmissionMs;
        const remainingMs = deltaMs - firstMs;
        if (remainingMs >= 0) {
            const emissions = Math.floor(remainingMs / instance.intervalMs) + 1;
            this.#emit(scope, instance, emissions, { firstMs, deltaMs });
            instance.untilNextEmissionMs = instance.intervalMs - remainingMs % instance.intervalMs;
        } else {
            instance.untilNextEmissionMs = -remainingMs;
        }

        instance.previousPosition.copyFrom(instance.position);
        instance.hasPreviousPosition = true;
    }

    #emit(
        scope: ScopeState,
        instance: EffectInstance,
        emissions: number,
        timing?: { firstMs: number; deltaMs: number },
    ): void {
        const { config, texture } = instance.effect;
        const quantity = config.quantity ?? 1;
        const count = Math.min(emissions * quantity, MAX_PARTICLES - this.#pool.getCountUsedItems());
        if (count === 0) return;

        const batch = this.#getBatch(scope, texture);
        const renderables: Particle[] = [];
        const from = instance.hasPreviousPosition ? instance.previousPosition : instance.position;
        for (let index = 0; index < count; index++) {
            const fraction = timing
                ? (timing.firstMs + Math.floor(index / quantity) * instance.intervalMs) / timing.deltaMs
                : 1;
            const particle = this.#pool.acquire(() => ({
                renderable: new Particle({ texture, anchorX: 0.5, anchorY: 0.5 }),
                ageMs: 0,
                lifetimeMs: 0,
                velocityX: 0,
                velocityY: 0,
            }));
            const { renderable } = particle;
            renderable.texture = texture;
            renderable.x = lerp(from.x, instance.position.x, fraction);
            renderable.y = lerp(from.y, instance.position.y, fraction);
            particle.batch = batch;
            const angle = sample(config.angleDegrees ?? DEFAULT_ANGLE) * Math.PI / 180;
            const speed = sample(config.speedPxPerSec ?? 0);
            particle.velocityX = Math.cos(angle) * speed;
            particle.velocityY = Math.sin(angle) * speed;
            particle.lifetimeMs = sample(config.lifetimeMs);
            particle.ageMs = 0;
            this.#applyAppearance(particle, instance.effect);
            instance.particles.add(particle);
            renderables.push(renderable);
        }
        const startIndex = batch.particleChildren.length;
        batch.addParticle(...renderables);
        batch.updateParticleBounds(startIndex);
    }

    #getBatch(scope: ScopeState, texture: Texture): ParticleBatch {
        // Batch only consecutive draws to preserve blending and scene order across textures.
        const lastChild = scope.container.children.at(-1);
        if (lastChild instanceof ParticleBatch && scope.batches.has(lastChild) && lastChild.texture.source === texture.source) {
            return lastChild;
        }

        const batch = new ParticleBatch(texture);
        scope.container.addChild(batch);
        scope.batches.add(batch);
        return batch;
    }

    #updateParticles(scope: ScopeState, instance: EffectInstance, deltaMs: number): void {
        const { x: accelerationX, y: accelerationY } = instance.effect.config.acceleration ?? ZERO;
        const seconds = deltaMs / 1000;
        let expired: ParticleState[] | undefined;
        for (const particle of instance.particles) {
            particle.ageMs += deltaMs;
            if (particle.ageMs >= particle.lifetimeMs || particle.batch?.destroyed) {
                (expired ??= []).push(particle);
                continue;
            }

            particle.renderable.x += (particle.velocityX + accelerationX * seconds / 2) * seconds;
            particle.renderable.y += (particle.velocityY + accelerationY * seconds / 2) * seconds;
            particle.velocityX += accelerationX * seconds;
            particle.velocityY += accelerationY * seconds;
            this.#applyAppearance(particle, instance.effect);
        }
        if (expired) this.#releaseParticles(scope, instance, expired);
    }

    #applyAppearance(particle: ParticleState, effect: ResolvedEffect): void {
        const progress = particle.ageMs / particle.lifetimeMs;
        const { scale = DEFAULT_SCALE, alpha = DEFAULT_ALPHA } = effect.config;
        const renderedScale = effect.baseScale * lerp(scale.start, scale.end, progress);
        particle.renderable.scaleX = renderedScale;
        particle.renderable.scaleY = renderedScale;
        particle.renderable.alpha = lerp(alpha.start, alpha.end, progress);
    }

    #releaseParticles(scope: ScopeState, instance: EffectInstance, particles: Iterable<ParticleState>): void {
        const removals = new Map<ParticleBatch, Particle[]>();
        for (const particle of particles) {
            const { batch } = particle;
            if (batch?.destroyed) {
                scope.batches.delete(batch);
            } else if (batch) {
                let renderables = removals.get(batch);
                if (!renderables) {
                    renderables = [];
                    removals.set(batch, renderables);
                }
                renderables.push(particle.renderable);
            }
            particle.batch = undefined;
            instance.particles.delete(particle);
            this.#pool.release(particle);
        }

        for (const [batch, renderables] of removals) {
            batch.removeParticle(...renderables);
            if (batch.particleChildren.length === 0) {
                scope.batches.delete(batch);
                batch.destroy();
            }
        }
    }

    #destroyInstance(scope: ScopeState, instance: EffectInstance): void {
        this.#releaseParticles(scope, instance, instance.particles);
        instance.followTarget = undefined;
        instance.finished = true;
        scope.instances.delete(instance);
    }

    #destroyScope(scope: ScopeState): void {
        for (const batch of scope.batches) {
            batch.particleChildren.length = 0;
            if (!batch.destroyed) batch.destroy();
        }
        for (const instance of scope.instances) this.#destroyInstance(scope, instance);
        this.#scopes.delete(scope);
    }
}

function sample(range: ParticleRange): number {
    return typeof range === 'number' ? range : lerp(range.min, range.max, Math.random());
}

function lerp(start: number, end: number, progress: number): number {
    return start * (1 - progress) + end * progress;
}

function validateEffect(id: string, config: ParticleEffectConfig): void {
    if (!config || typeof config.textureKey !== 'string' || !config.textureKey.trim()) {
        throw new Error(`Particle effect "${id}" requires textureKey.`);
    }
    const { lifetimeMs, quantity, emissionIntervalMs, speedPxPerSec, angleDegrees, acceleration, sizePx, scale, alpha } = config;
    const ranges = [
        ['lifetimeMs', lifetimeMs, Number.MIN_VALUE],
        ['speedPxPerSec', speedPxPerSec ?? 0, 0],
        ['angleDegrees', angleDegrees ?? 0, -Infinity],
    ] as const;
    for (const [field, range, minimum] of ranges) {
        const min = typeof range === 'number' ? range : range?.min;
        const max = typeof range === 'number' ? range : range?.max;
        if (min === undefined || max === undefined || min < minimum || max < min ||
            !Number.isFinite(min) || !Number.isFinite(max)) {
            throw new Error(`Particle effect "${id}" has invalid ${field}.`);
        }
    }
    if (quantity !== undefined && !(Number.isSafeInteger(quantity) && quantity > 0)) {
        throw new Error(`Particle effect "${id}" requires a positive integer quantity.`);
    }
    if (emissionIntervalMs !== undefined && !(Number.isFinite(emissionIntervalMs) && emissionIntervalMs >= 1)) {
        throw new Error(`Particle effect "${id}" requires emissionIntervalMs of at least 1.`);
    }
    if (sizePx !== undefined && !(Number.isFinite(sizePx) && sizePx > 0)) {
        throw new Error(`Particle effect "${id}" requires a positive sizePx.`);
    }
    if (acceleration && !(Number.isFinite(acceleration.x) && Number.isFinite(acceleration.y))) {
        throw new Error(`Particle effect "${id}" has invalid acceleration.`);
    }
    if (scale && ![scale.start, scale.end].every((value) => Number.isFinite(value) && value >= 0)) {
        throw new Error(`Particle effect "${id}" has invalid scale.`);
    }
    if (alpha && ![alpha.start, alpha.end].every((value) => value >= 0 && value <= 1)) {
        throw new Error(`Particle effect "${id}" has invalid alpha.`);
    }
}
