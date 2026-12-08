import {Assets, type ColorSource, Container, defaultFilterVert, Filter, type Renderer, RenderTexture, Sprite, type Texture} from 'pixi.js';
import { type IBorder } from './Border';
import { type DayPhase, dayPhases, type ICalendar } from './Calendar';
import { type ICamera } from './Camera';

export interface ILightManagerConfig {
    morningPhaseTransitionFraction: number;
    afternoonPhaseTransitionFraction: number;
    eveningPhaseTransitionFraction: number;
    nightPhaseTransitionFraction: number;
}

export interface ILightManager {
    prepareGlobalLighting(targetContainer: Container): void;
    enableAmbientLighting(): void;
    disableAmbientLighting(): void;
    enableDungeonLighting(): void;
    disableDungeonLighting(): void;
    createLightPointSprite(radius: number, color: ColorSource): Sprite;
    registerLightPointSprite(lightPointSprite: Sprite | null | undefined): void;
    unregisterLightPointSprite(lightPointSprite: Sprite | null | undefined): void;
    setLightPointPosition(lightPointSprite: Sprite, x: number, y: number, border: IBorder): void;
    updateLightPointContainerTransform(camera: ICamera, border: IBorder): void;
    resizePointLightingTexture(viewportWidth: number, viewportHeight: number): void;
    updateAmbientLighting(calendar: ICalendar, renderer: Renderer): void;
    updateDungeonLighting(renderer: Renderer): void;
}

interface ITimeUniforms {
    uIntensity: number;
    uDayPhase: number;
    uLocalLightStrength: number;
}

export class LightManager implements ILightManager {
    static readonly ambientLightingCode = 'ambientLightingCode';
    static readonly dungeonLightingCode = 'dungeonLightingCode';
    static readonly pointLightTexture = 'point_light_texture';

    static async loadShaders(): Promise<void> {
        await Assets.load({
            alias: LightManager.ambientLightingCode,
            src: 'shaders/ambient-and-point-lighting.glsl',
            parser: 'text'
        });
        await Assets.load({
            alias: LightManager.dungeonLightingCode,
            src: 'shaders/dungeon-and-point-lighting.glsl',
            parser: 'text'
        });
    }

    static async loadTextures(): Promise<void> {
        await Assets.load({ alias: LightManager.pointLightTexture, src: 'img/point_light_texture.png' });
    }

    private readonly resolution: number;
    private viewportWidth: number;
    private viewportHeight: number;
    private readonly morningPhaseTransitionFraction: number;
    private readonly afternoonPhaseTransitionFraction: number;
    private readonly eveningPhaseTransitionFraction: number;
    private readonly nightPhaseTransitionFraction: number;

    private lightPointContainer!: Container;
    private lightPointTexture!: RenderTexture;
    private ambientLightingShader!: Filter;
    private dungeonLightingShader!: Filter;

    constructor(
        viewportWidth: number,
        viewportHeight: number,
        resolution: number,
        lightManagerConfig: ILightManagerConfig
    ) {
        this.resolution = resolution;
        this.viewportWidth = viewportWidth;
        this.viewportHeight = viewportHeight;
        this.morningPhaseTransitionFraction = lightManagerConfig.morningPhaseTransitionFraction;
        this.afternoonPhaseTransitionFraction = lightManagerConfig.afternoonPhaseTransitionFraction;
        this.eveningPhaseTransitionFraction = lightManagerConfig.eveningPhaseTransitionFraction;
        this.nightPhaseTransitionFraction = lightManagerConfig.nightPhaseTransitionFraction;
    }

    prepareGlobalLighting(targetContainer: Container): void {
        this.lightPointContainer = new Container();

        this.lightPointTexture = RenderTexture.create({
            width: this.viewportWidth,
            height: this.viewportHeight,
            resolution: this.resolution,
            scaleMode: 'linear'
        });

        this.ambientLightingShader = Filter.from({
            gl: {
                fragment: Assets.get<string>(LightManager.ambientLightingCode),
                vertex: defaultFilterVert
            },
            resources: {
                timeUniforms: {
                    uIntensity: { value: 0.0, type: 'f32' },
                    uDayPhase: { value: 1, type: 'i32' },
                    uLocalLightStrength: { value: 0.0, type: 'f32' }
                },
                uLightPointTexture: this.lightPointTexture.source
            }
        });
        this.disableAmbientLighting();

        this.dungeonLightingShader = Filter.from({
            gl: {
                fragment: Assets.get<string>(LightManager.dungeonLightingCode),
                vertex: defaultFilterVert
            },
            resources: {
                dungeonUniforms: {
                    uLocalLightStrength: { value: 1.0, type: 'f32' }
                },
                uLightPointTexture: this.lightPointTexture.source
            }
        });
        this.disableDungeonLighting();

        const existingFilters = targetContainer.filters ?? [];
        targetContainer.filters = [...existingFilters, this.ambientLightingShader, this.dungeonLightingShader];
    }

    enableAmbientLighting(): void {
        this.ambientLightingShader.enabled = true;
    }

    disableAmbientLighting(): void {
        this.ambientLightingShader.enabled = false;
        this.lightPointContainer?.removeChildren();
    }

    enableDungeonLighting(): void {
        this.dungeonLightingShader.enabled = true;
    }

    disableDungeonLighting(): void {
        this.dungeonLightingShader.enabled = false;
        this.lightPointContainer?.removeChildren();
    }

    createLightPointSprite(radius: number, color: ColorSource): Sprite {
        const light = new Sprite(Assets.get<Texture>(LightManager.pointLightTexture));
        light.anchor.set(0.5, 0.5);
        light.blendMode = 'screen';
        light.width = radius * 2;
        light.height = radius * 2;
        light.tint = color;
        return light;
    }

    registerLightPointSprite(lightPointSprite: Sprite | null | undefined): void {
        if (lightPointSprite) {
            this.lightPointContainer.addChild(lightPointSprite);
        }
    }

    unregisterLightPointSprite(lightPointSprite: Sprite | null | undefined): void {
        if (lightPointSprite) {
            lightPointSprite.removeFromParent();
        }
    }

    setLightPointPosition(lightPointSprite: Sprite, x: number, y: number, border: IBorder): void {
        const spriteX = border.localPixelXFromGlobalPixelX(x);
        const spriteY = border.localPixelYFromGlobalPixelY(y);
        lightPointSprite.position.set(spriteX, spriteY);
    }

    updateLightPointContainerTransform(camera: ICamera, border: IBorder): void {
        const containerX = camera.toViewportPixelX(border.pixelLeft);
        const containerY = camera.toViewportPixelY(border.pixelTop);
        this.lightPointContainer.position.set(containerX, containerY);
        this.lightPointContainer.scale.set(camera.getScale());
    }

    resizePointLightingTexture(viewportWidth: number, viewportHeight: number): void {
        this.viewportWidth = viewportWidth;
        this.viewportHeight = viewportHeight;
        this.lightPointTexture.resize(viewportWidth, viewportHeight, this.resolution);
    }

    updateAmbientLighting(calendar: ICalendar, renderer: Renderer): void {
        this.#updateGlobalLightShader(calendar);
        const { uLocalLightStrength } = this.#getTimeUniforms();
        if (uLocalLightStrength > 0) {
            this.#renderPointLightingToTexture(renderer);
        }
    }

    updateDungeonLighting(renderer: Renderer): void {
        this.#renderPointLightingToTexture(renderer);
    }

    #getTimeUniforms(): ITimeUniforms {
        return (this.ambientLightingShader.resources.timeUniforms as { uniforms: ITimeUniforms }).uniforms;
    }

    #renderPointLightingToTexture(renderer: Renderer): void {
        renderer.render({
            container: this.lightPointContainer,
            target: this.lightPointTexture,
            clear: true
        });
    }

    #calculateLocalLightStrength(currentPhase: DayPhase, intensity: number): number {
        if (currentPhase === dayPhases.evening) return intensity;
        if (currentPhase === dayPhases.night) return 1.0 - intensity;
        return 0;
    }

    #updateGlobalLightShader(calendar: ICalendar): void {
        const currentDayPhaseProgress = calendar.getCurrentPhaseProgress();
        const timeUniforms = this.#getTimeUniforms();
        let transitionFraction = 0;
        switch (calendar.getCurrentPhase()) {
            case dayPhases.morning:
                timeUniforms.uDayPhase = 1;
                transitionFraction = this.morningPhaseTransitionFraction;
                break;
            case dayPhases.afternoon:
                timeUniforms.uDayPhase = 2;
                transitionFraction = this.afternoonPhaseTransitionFraction;
                break;
            case dayPhases.evening:
                timeUniforms.uDayPhase = 3;
                transitionFraction = this.eveningPhaseTransitionFraction;
                break;
            case dayPhases.night:
                timeUniforms.uDayPhase = 4;
                transitionFraction = this.nightPhaseTransitionFraction;
                break;
        }
        timeUniforms.uIntensity = Math.max(0, (currentDayPhaseProgress - (1 - transitionFraction)) / transitionFraction);
        timeUniforms.uLocalLightStrength = this.#calculateLocalLightStrength(
            calendar.getCurrentPhase(),
            timeUniforms.uIntensity
        );
    }
}
