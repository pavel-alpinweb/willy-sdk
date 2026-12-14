import { Assets, type Container } from 'pixi.js';
import { View3D, type Model3D, type Scene3DSource, type View3DFromOptions } from '@pixi/3d';

export interface IScene3DManager {
    /** Mount a model registered under this key in Game's models3d config. */
    showModel(
        key: string,
        options?: Omit<View3DFromOptions, 'autoUpdate'>,
    ): View3D<Model3D>;
    removeView(view: View3D<Model3D>): void;
    clear(): void;
    destroy(): void;
}

export class Scene3DManager implements IScene3DManager {
    readonly #stage: Container;
    readonly #overlay: Container;
    readonly #modelKeys: ReadonlySet<string>;
    readonly #views = new Set<View3D<Model3D>>();
    #destroyed = false;

    constructor(stage: Container, overlay: Container, modelKeys: Iterable<string>) {
        this.#stage = stage;
        this.#overlay = overlay;
        this.#modelKeys = new Set(modelKeys);
    }

    public showModel(
        key: string,
        options?: Omit<View3DFromOptions, 'autoUpdate'>,
    ): View3D<Model3D> {
        if (this.#destroyed) {
            throw new Error('Scene3DManager has been destroyed.');
        }
        if (!this.#modelKeys.has(key)) {
            throw new Error(`Unknown 3D model key "${key}".`);
        }
        const source = Assets.get<Scene3DSource>(key);
        if (!source) {
            throw new Error(`3D model "${key}" is missing from the asset cache.`);
        }

        const view = View3D.from(source, {
            autoResize: true,
            ...options,
            // The owning scene can advance clips from IScene.update on Game's ticker.
            autoUpdate: false,
        });
        this.#stage.addChildAt(view, this.#stage.getChildIndex(this.#overlay));
        this.#views.add(view);
        return view;
    }

    public removeView(view: View3D<Model3D>): void {
        if (this.#views.delete(view) && !view.destroyed) {
            // The source stays in Assets because other views may share it.
            view.destroy({ children: true });
        }
    }

    public clear(): void {
        for (const view of this.#views) this.removeView(view);
    }

    public destroy(): void {
        this.#destroyed = true;
        this.clear();
    }
}
