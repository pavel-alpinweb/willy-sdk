import { Ticker } from 'pixi.js';

export interface IScene {
    start(): void;
    stop(): void;
    update(ticker: Ticker): void;
}

export interface ISceneManager {
    startScene(newScene: IScene): void;
    stopCurrentScene(): void;
    pauseCurrentScene(): void;
    resumeCurrentScene(): void;
    requestSceneSwitch(newScene: IScene): void;
    isCurrentSceneExists(): boolean;
    isCurrentSceneRunning(): boolean;
    isCurrentScenePaused(): boolean;
}

export class SceneManager implements ISceneManager {
    private currentScene: IScene | null = null;
    private nextScene: IScene | null = null;
    private readonly ticker: Ticker;

    constructor() {
        this.ticker = new Ticker();
        this.ticker.add((ticker: Ticker) => {
            this.#updateCurrentScene(ticker);
            this.#switchScene();
        });
    }

    public startScene(newScene: IScene): void {
        if (this.currentScene) {
            throw new Error(`Fail to start new scene. Current scene hasn't been stopped.`);
        }

        this.currentScene = newScene;
        this.currentScene.start();
        this.ticker.start();
    }

    public stopCurrentScene(): void {
        if (this.currentScene) {
            const currentScene = this.currentScene;
            this.ticker.stop();
            this.currentScene = null;
            this.nextScene = null;
            currentScene.stop();
        }
    }

    public pauseCurrentScene(): void {
        this.#assertCurrentSceneExists();
        if (this.ticker.started) {
            this.ticker.stop();
        }
    }

    public resumeCurrentScene(): void {
        this.#assertCurrentSceneExists();
        if (!this.ticker.started) {
            this.ticker.start();
        }
    }

    public requestSceneSwitch(newScene: IScene): void {
        this.#assertCurrentSceneExists();
        if (!this.ticker.started) {
            throw new Error(`Current scene is not running.`);
        }
        this.nextScene = newScene;
    }

    public isCurrentSceneExists(): boolean {
        return this.currentScene !== null;
    }

    public isCurrentSceneRunning(): boolean {
        return this.isCurrentSceneExists() && this.ticker.started;
    }

    public isCurrentScenePaused(): boolean {
        return this.isCurrentSceneExists() && !this.ticker.started;
    }

    #updateCurrentScene(ticker: Ticker): void {
        this.currentScene?.update(ticker);
    }

    #switchScene(): void {
        if (this.nextScene) {
            const newScene = this.nextScene;
            this.stopCurrentScene();
            this.startScene(newScene);
        }
    }

    #assertCurrentSceneExists(): void {
        if (!this.currentScene) {
            throw new Error(`Current scene doesn't exist.`);
        }
    }
}