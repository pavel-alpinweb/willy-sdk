import { Ticker } from 'pixi.js';

export interface IScene {
    start(): void;
    update(ticker: Ticker): void;
    stop(): void;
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
    destroy(): void;
}

export class SceneManager implements ISceneManager {
    private currentScene: IScene | null = null;
    private nextScene: IScene | null = null;
    private readonly ticker: Ticker;

    constructor() {
        this.ticker = new Ticker();
        this.ticker.add(this.#updateCurrentScene, this);
        this.ticker.add(this.#switchScene, this, -1);
    }

    startScene(newScene: IScene): void {
        if (!this.currentScene) {
            this.currentScene = newScene;
            this.currentScene.start();
            this.ticker.start();
        }
    }

    stopCurrentScene(): void {
        if (this.currentScene) {
            this.ticker.stop();
            this.currentScene.stop();
            this.currentScene = null;
        }
    }

    pauseCurrentScene(): void {
        if (this.isCurrentSceneRunning()) {
            this.ticker.stop();
        }
    }

    resumeCurrentScene(): void {
        if (this.isCurrentScenePaused()) {
            this.ticker.start();
        }
    }

    requestSceneSwitch(newScene: IScene): void {
        this.nextScene = newScene;
    }

    isCurrentSceneExists(): boolean {
        return this.currentScene !== null;
    }

    isCurrentSceneRunning(): boolean {
        return this.currentScene !== null && this.ticker.started;
    }

    isCurrentScenePaused(): boolean {
        return this.currentScene !== null && !this.ticker.started;
    }

    destroy(): void {
        this.stopCurrentScene();
        this.ticker.destroy();
    }


    #updateCurrentScene(ticker: Ticker): void {
        this.currentScene?.update(ticker);
    }

    #switchScene(): void {
        if (this.nextScene) {
            const newScene = this.nextScene;
            this.nextScene = null;
            this.stopCurrentScene();
            this.startScene(newScene);
        }
    }
}