import { ParticleContainer3D, type Container3D, type ParticleContainer3DOptions } from '@pixi/3d';
import { Assets, Texture } from 'pixi.js';

export interface IParticle3DEffectConfig extends Pick<ParticleContainer3DOptions, 'space' | 'billboard' | 'blendMode'> {
    /** Ключ текстуры из секции img, загруженной при запуске Game. */
    textureKey: string;
    /** Максимальное количество частиц в одной группе. */
    capacity: number;
}

export type Particle3DEffectsConfig = Record<string, IParticle3DEffectConfig>;

export interface IParticle3DScope {
    /** Композиция задаёт частицы через setParticleAt. Менеджер сам вызывает upload перед отрисовкой. */
    createBatch(effectId: string): ParticleContainer3D;
    destroy(): void;
}

export interface IParticles3DManager {
    init(effects?: Particle3DEffectsConfig): void;
    createScope(parent: Container3D): IParticle3DScope;
    updateParticles(): void;
    destroy(): void;
}

type BatchOptions = Omit<IParticle3DEffectConfig, 'textureKey'> & { texture: Texture };

export class Particles3DManager implements IParticles3DManager {
    #effects: Map<string, BatchOptions> | null = null;
    readonly #scopes = new Map<IParticle3DScope, Set<ParticleContainer3D>>();

    public init(effects: Particle3DEffectsConfig = {}): void {
        if (this.#effects) throw new Error('Particles3DManager is already initialized.');

        const resolved = new Map<string, BatchOptions>();
        for (const [id, config] of Object.entries(effects)) {
            const { textureKey, capacity, ...options } = config;
            if (!Number.isSafeInteger(capacity) || capacity <= 0) {
                throw new Error(`3D particle effect "${id}" requires a positive integer capacity.`);
            }
            const texture = Assets.get<Texture | undefined>(textureKey);
            if (!(texture instanceof Texture) || texture.destroyed || !(texture.width > 0 && texture.height > 0)) {
                throw new Error(`3D particle effect "${id}" requires a loaded texture "${textureKey}".`);
            }
            resolved.set(id, { ...options, capacity, texture });
        }
        this.#effects = resolved;
    }

    public createScope(parent: Container3D): IParticle3DScope {
        if (!this.#effects) throw new Error('Particles3DManager must be initialized before creating a scope.');
        if (parent.destroyed) throw new Error('Cannot create a particle scope in a destroyed 3D container.');

        const batches = new Set<ParticleContainer3D>();
        const scope: IParticle3DScope = {
            createBatch: (effectId) => {
                if (!this.#scopes.has(scope) || parent.destroyed) {
                    throw new Error('Cannot create particles in a destroyed 3D scope.');
                }
                const options = this.#effects?.get(effectId);
                if (!options) throw new Error(`Unknown 3D particle effect "${effectId}".`);

                const batch = new ParticleContainer3D(options);
                batches.add(batch);
                batch.once('destroyed', () => batches.delete(batch));
                parent.addChild(batch);
                return batch;
            },
            destroy: () => {
                if (!this.#scopes.delete(scope)) return;
                parent.off('destroyed', scope.destroy);
                for (const batch of batches) batch.destroy();
                batches.clear();
            },
        };
        parent.once('destroyed', scope.destroy);
        this.#scopes.set(scope, batches);
        return scope;
    }

    public updateParticles(): void {
        for (const batches of this.#scopes.values()) {
            for (const batch of batches) batch.upload();
        }
    }

    public destroy(): void {
        for (const scope of this.#scopes.keys()) scope.destroy();
        this.#effects = null;
    }
}
