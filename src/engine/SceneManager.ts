import { UPDATE_PRIORITY, type Ticker } from 'pixi.js';
import type { ITweenManager } from './TweenManager.ts';

export interface IScene {
    start(): void;
    stop(): void;
    update(ticker: Ticker): void;
}

export interface ISceneManager {
    startScene(newScene: IScene): void;
    restartScene(): void;
    stopCurrentScene(): void;
    pauseCurrentScene(): void;
    resumeCurrentScene(): void;
    requestSceneSwitch(newScene: IScene): void;
    isCurrentSceneExists(): boolean;
    isCurrentSceneRunning(): boolean;
    isCurrentScenePaused(): boolean;
    destroy(): void;
}

export class SceneManager implements ISceneManager {
    private currentScene: IScene | null = null;
    private nextScene: IScene | null = null;
    private ticker: Ticker | null = null;
    private tickerCallback: ((ticker: Ticker) => void) | null = null;

    private readonly tweens: ITweenManager;

    constructor(ticker: Ticker, tweens: ITweenManager) {
        this.tweens = tweens;
        this.ticker = ticker;
        this.tickerCallback = (t: Ticker) => {
            this.#tick(t);
        };
        this.ticker.add(this.tickerCallback, null, UPDATE_PRIORITY.NORMAL);
    }

    public startScene(newScene: IScene): void {
        if (!this.ticker) {
            throw new Error('SceneManager has been destroyed.');
        }

        if (this.currentScene) {
            throw new Error(`Fail to start new scene. Current scene hasn't been stopped.`);
        }

        this.currentScene = newScene;
        this.currentScene.start();
        this.ticker.start();
    }

    public restartScene(): void {
        const scene = this.#requireCurrentScene();
        this.stopCurrentScene();
        this.startScene(scene);
    }

    public stopCurrentScene(): void {
        if (this.currentScene) {
            const sceneToStop = this.currentScene;
            this.ticker?.stop();
            this.currentScene = null;
            this.nextScene = null;
            sceneToStop.stop();
            this.tweens.clear();
        }
    }

    public pauseCurrentScene(): void {
        this.#requireCurrentScene();
        this.ticker?.stop();
    }

    public resumeCurrentScene(): void {
        this.#requireCurrentScene();
        this.ticker?.start();
    }

    public requestSceneSwitch(newScene: IScene): void {
        this.#requireCurrentScene();
        this.nextScene = newScene;
        if (!this.ticker?.started) {
            this.#switchScene();
        }
    }

    public isCurrentSceneExists(): boolean {
        return this.currentScene !== null;
    }

    public isCurrentSceneRunning(): boolean {
        return this.isCurrentSceneExists() && Boolean(this.ticker?.started);
    }

    public isCurrentScenePaused(): boolean {
        return this.isCurrentSceneExists() && !this.ticker?.started;
    }

    public destroy(): void {
        this.stopCurrentScene();

        if (this.ticker && this.tickerCallback) {
            this.ticker.remove(this.tickerCallback);
            this.tickerCallback = null;
            this.ticker = null;
        }

        this.currentScene = null;
        this.nextScene = null;
    }


    #tick(ticker: Ticker): void {
        if (this.currentScene) this.tweens.update(ticker.deltaMS);
        this.currentScene?.update(ticker);
        this.#switchScene();
    }

    #switchScene(): void {
        if (this.nextScene) {
            const newScene = this.nextScene;
            this.stopCurrentScene();
            this.startScene(newScene);
        }
    }

    #requireCurrentScene(): IScene {
        if (!this.currentScene) {
            throw new Error(`Current scene doesn't exist.`);
        }
        return this.currentScene;
    }
}
