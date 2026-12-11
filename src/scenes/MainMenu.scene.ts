import type { Application, Ticker } from 'pixi.js'
import { islandComposition, type IslandInstance } from '@/compositions/Island.composition'
import type { IScene3DManager } from '@/engine/Scene3DManager'
import type { IScene } from '@/engine/SceneManager'
import gameplay from '@/configs/gameplay.json'

const { models3d, islandCamera } = gameplay.mainMenu

export class MainMenuScene implements IScene {
    private readonly app: Application
    private readonly manager: IScene3DManager
    private island: IslandInstance | null = null
    private elapsedSeconds = 0

    constructor(app: Application, manager: IScene3DManager) {
        this.app = app
        this.manager = manager
    }

    public start(): void {
        this.elapsedSeconds = 0
        this.island = islandComposition.createIsland(this.manager, models3d.floatingIsland.key, islandCamera)
        this.resize(this.app.screen.width, this.app.screen.height)
    }

    public update(ticker: Ticker): void {
        this.elapsedSeconds = (this.elapsedSeconds + ticker.deltaMS / 1000) % islandCamera.periodSeconds
        this.resize(this.app.screen.width, this.app.screen.height)
    }

    public resize(width: number, height: number): void {
        if (this.island) {
            islandComposition.updateCamera(this.island, islandCamera, this.elapsedSeconds, width / height)
        }
    }

    public stop(): void {
        if (this.island) {
            this.manager.removeView(this.island.view)
            this.island = null
        }
    }
}
