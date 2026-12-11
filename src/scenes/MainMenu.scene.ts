import type { Application, Ticker } from 'pixi.js'
import { cloudsComposition, type CloudsInstance } from '@/compositions/Clouds.composition'
import type { IParticles3DManager } from '@/engine/Particles3DManager'
import { islandComposition, type IslandInstance } from '@/compositions/Island.composition'
import type { IScene3DManager } from '@/engine/Scene3DManager'
import type { IScene } from '@/engine/SceneManager'
import gameplay from '@/configs/gameplay.json'

const { models3d, islandCamera, islandLighting, islandMaterials } = gameplay.mainMenu

export class MainMenuScene implements IScene {
    private readonly app: Application
    private readonly manager: IScene3DManager
    private readonly particles: IParticles3DManager
    private clouds: CloudsInstance | null = null
    private island: IslandInstance | null = null
    private elapsedSeconds = 0

    constructor(app: Application, manager: IScene3DManager, particles: IParticles3DManager) {
        this.app = app
        this.manager = manager
        this.particles = particles
    }

    public start(): void {
        this.elapsedSeconds = 0
        const theme = getComputedStyle(this.app.canvas)
        const themeColor = (token: string) => theme.getPropertyValue(token).trim()
        const colors = new Map(Object.entries(islandMaterials).map(([name, token]) => [name, themeColor(token)]))
        const { hemisphere, sun, house } = islandLighting
        const camera = islandComposition.createCamera(islandCamera)
        this.island = islandComposition.createIsland(this.manager, models3d.floatingIsland.key, camera, colors)
        islandComposition.setupGlobalLighting(this.island, {
            hemisphere: {
                skyColor: themeColor(hemisphere.skyColor),
                groundColor: themeColor(hemisphere.groundColor),
                intensity: hemisphere.intensity,
            },
            sun: { ...sun, color: themeColor(sun.color) },
        })
        islandComposition.addHouseLights(this.island, { ...house, color: themeColor(house.color) })
        this.clouds = cloudsComposition.createClouds(this.particles, this.island, gameplay.mainMenu.clouds)
        this.resize(this.app.screen.width, this.app.screen.height)
    }

    public update(ticker: Ticker): void {
        this.elapsedSeconds = (this.elapsedSeconds + ticker.deltaMS / 1000) % islandCamera.periodSeconds
        this.updateView(this.app.screen.width, this.app.screen.height, ticker.deltaMS / 1000)
    }

    public resize(width: number, height: number): void {
        this.updateView(width, height, 0)
    }

    private updateView(width: number, height: number, deltaSeconds: number): void {
        if (!this.island || !this.clouds) return
        islandComposition.updateCamera(this.island, islandCamera, this.elapsedSeconds, width / height, this.clouds.radius)
        cloudsComposition.updateClouds(this.clouds, this.island, gameplay.mainMenu.clouds, deltaSeconds)
        if (deltaSeconds === 0) this.particles.updateParticles()
    }

    public stop(): void {
        this.clouds?.scope.destroy()
        this.clouds = null
        if (this.island) {
            this.manager.removeView(this.island.view)
            this.island = null
        }
    }
}
