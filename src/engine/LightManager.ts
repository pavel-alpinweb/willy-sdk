import { Assets, Container, defaultFilterVert, Filter, RenderTexture, Sprite, type ColorSource, type Renderer } from 'pixi.js';
import { type ICalendar, dayPhases } from './Calendar';
import { type IBorder } from './Border';
import { type ICamera } from './Camera';

export type DayPhase = (typeof dayPhases)[keyof typeof dayPhases];

export interface ILightManagerConfig {
    time: {
        morningPhaseTransitionFraction: number;
        afternoonPhaseTransitionFraction: number;
        eveningPhaseTransitionFraction: number;
        nightPhaseTransitionFraction: number;
    };
    shaders: {
        ambientLighting: { key: string };
        dungeonLighting: { key: string };
    };
    img: {
        pointLightTexture: { key: string };
    };
}

export interface ILightManager {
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

export class LightManager implements ILightManager {
    private readonly resolution: number;
    private viewportWidth: number;
    private viewportHeight: number;

    private readonly morningPhaseTransitionFraction: number;
    private readonly afternoonPhaseTransitionFraction: number;
    private readonly eveningPhaseTransitionFraction: number;
    private readonly nightPhaseTransitionFraction: number;

    private readonly ambientLightingShaderKey: string;
    private readonly dungeonLightingShaderKey: string;
    private readonly pointLightTextureKey: string;

    private lightPointContainer!: Container;
    private lightPointTexture!: RenderTexture;
    private ambientLightingShader!: Filter;
    private dungeonLightingShader!: Filter;

    constructor(
        viewportWidth: number,
        viewportHeight: number,
        resolution: number,
        targetContainer: Container,
        config: ILightManagerConfig
    ) {
        this.resolution = resolution;
        this.viewportWidth = viewportWidth;
        this.viewportHeight = viewportHeight;

        this.morningPhaseTransitionFraction = config.time.morningPhaseTransitionFraction;
        this.afternoonPhaseTransitionFraction = config.time.afternoonPhaseTransitionFraction;
        this.eveningPhaseTransitionFraction = config.time.eveningPhaseTransitionFraction;
        this.nightPhaseTransitionFraction = config.time.nightPhaseTransitionFraction;

        this.ambientLightingShaderKey = config.shaders.ambientLighting.key;
        this.dungeonLightingShaderKey = config.shaders.dungeonLighting.key;
        this.pointLightTextureKey = config.img.pointLightTexture.key;

        this.#prepareGlobalLighting(targetContainer);
    }

    public enableAmbientLighting(): void {
        this.ambientLightingShader.enabled = true;
    }

    public disableAmbientLighting(): void {
        this.ambientLightingShader.enabled = false;
        this.lightPointContainer?.removeChildren();
    }

    public enableDungeonLighting(): void {
        this.dungeonLightingShader.enabled = true;
    }

    public disableDungeonLighting(): void {
        this.dungeonLightingShader.enabled = false;
        this.lightPointContainer?.removeChildren();
    }

    public createLightPointSprite(radius: number, color: ColorSource): Sprite {
        const light = new Sprite(Assets.get(this.pointLightTextureKey));
        light.anchor.set(0.5, 0.5);
        light.blendMode = 'screen';
        light.width = radius * 2;
        light.height = radius * 2;
        light.tint = color;
        return light;
    }

    public registerLightPointSprite(lightPointSprite: Sprite | null | undefined): void {
        if (lightPointSprite) {
            this.lightPointContainer.addChild(lightPointSprite);
        }
    }

    public unregisterLightPointSprite(lightPointSprite: Sprite | null | undefined): void {
        if (lightPointSprite) {
            lightPointSprite.removeFromParent();
        }
    }

    public setLightPointPosition(lightPointSprite: Sprite, x: number, y: number, border: IBorder): void {
        const spriteX = border.localPixelXFromGlobalPixelX(x);
        const spriteY = border.localPixelYFromGlobalPixelY(y);
        lightPointSprite.position.set(spriteX, spriteY);
    }

    public updateLightPointContainerTransform(camera: ICamera, border: IBorder): void {
        const containerX = camera.toViewportPixelX(border.pixelLeft);
        const containerY = camera.toViewportPixelY(border.pixelTop);
        this.lightPointContainer.position.set(containerX, containerY);
        this.lightPointContainer.scale.set(camera.getScale());
    }

    public resizePointLightingTexture(viewportWidth: number, viewportHeight: number): void {
        this.viewportWidth = viewportWidth;
        this.viewportHeight = viewportHeight;
        this.lightPointTexture.resize(viewportWidth, viewportHeight, this.resolution);
    }

    public updateAmbientLighting(calendar: ICalendar, renderer: Renderer): void {
        this.#updateGlobalLightShader(calendar);
        const { uLocalLightStrength } = this.ambientLightingShader.resources.timeUniforms.uniforms as {
            uLocalLightStrength: number;
        };
        if (uLocalLightStrength > 0) {
            this.#renderPointLightingToTexture(renderer);
        }
    }

    public updateDungeonLighting(renderer: Renderer): void {
        this.#renderPointLightingToTexture(renderer);
    }

    #prepareGlobalLighting(targetContainer: Container): void {
        this.lightPointContainer = new Container();

        this.lightPointTexture = RenderTexture.create({
            width: this.viewportWidth,
            height: this.viewportHeight,
            resolution: this.resolution,
            scaleMode: 'linear',
        });

        this.ambientLightingShader = Filter.from({
            gl: {
                fragment: Assets.get(this.ambientLightingShaderKey),
                vertex: defaultFilterVert,
            },
            resources: {
                timeUniforms: {
                    uIntensity: { value: 0.0, type: 'f32' },
                    uDayPhase: { value: 1, type: 'i32' },
                    uLocalLightStrength: { value: 0.0, type: 'f32' },
                },
                uLightPointTexture: this.lightPointTexture.source,
            },
        });
        this.disableAmbientLighting();

        this.dungeonLightingShader = Filter.from({
            gl: {
                fragment: Assets.get(this.dungeonLightingShaderKey),
                vertex: defaultFilterVert,
            },
            resources: {
                dungeonUniforms: {
                    uLocalLightStrength: { value: 1.0, type: 'f32' },
                },
                uLightPointTexture: this.lightPointTexture.source,
            },
        });
        this.disableDungeonLighting();

        const existingFilters = targetContainer.filters
            ? Array.isArray(targetContainer.filters)
                ? targetContainer.filters
                : [targetContainer.filters]
            : [];

        targetContainer.filters = [
            ...existingFilters,
            this.ambientLightingShader,
            this.dungeonLightingShader,
        ];
    }

    #renderPointLightingToTexture(renderer: Renderer): void {
        renderer.render({
            container: this.lightPointContainer,
            target: this.lightPointTexture,
            clear: true,
        });
    }

    #calculateLocalLightStrength(currentPhase: DayPhase, intensity: number): number {
        if (currentPhase === dayPhases.evening) return intensity;
        if (currentPhase === dayPhases.night) return 1.0 - intensity;
        return 0;
    }

    #updateGlobalLightShader(calendar: ICalendar): void {
        const currentPhase = calendar.getCurrentPhase();
        const currentDayPhaseProgress = calendar.getCurrentPhaseProgress();
        const timeUniforms = this.ambientLightingShader.resources.timeUniforms.uniforms as {
            uIntensity: number;
            uDayPhase: number;
            uLocalLightStrength: number;
        };

        let transitionFraction = 0;
        switch (currentPhase) {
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

        timeUniforms.uIntensity = Math.max(
            0,
            (currentDayPhaseProgress - (1 - transitionFraction)) / transitionFraction
        );
        timeUniforms.uLocalLightStrength = this.#calculateLocalLightStrength(
            currentPhase,
            timeUniforms.uIntensity
        );
    }
}