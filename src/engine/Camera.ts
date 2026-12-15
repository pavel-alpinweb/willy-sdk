import { type IVector, Vector } from './Vector';
import type { ITweenManager } from './TweenManager';
import * as MathUtil from './mathUtil';

export interface ICameraShakeOptions {
    amplitude: number;
    durationSec: number;
    ease?: string;
    onComplete?: () => void;
}

export interface ICameraZoomOptions {
    durationSec?: number;
    ease?: string;
}

export interface ICameraZoomZoneConfig extends ICameraZoomOptions {
    scale: number;
}

export interface ILowCaloriesShakeConfig extends ICameraShakeOptions {
    threshold: number;
}

export interface IAnimatedCameraConfig {
    followStiffness?: number;
    followDamping?: number;
    defaultZoomDurationSec?: number;
    defaultZoomEase?: string;
    defaultShakeEase?: string;
    deathShake?: ICameraShakeOptions;
    lowCaloriesShake?: ILowCaloriesShakeConfig;
    outOfMapZoom?: ICameraZoomZoneConfig;
}

export interface ICameraConfig extends IAnimatedCameraConfig {
    deadZoneLeftIndent: number;
    deadZoneRightIndent: number;
    deadZoneTopIndent: number;
    deadZoneBottomIndent: number;
    minScale: number;
    maxScale: number;
    defaultScale: number;
}

export interface ICamera {
    setBounds(left: number, top: number, width: number, height: number): ICamera;
    removeBounds(): ICamera;
    centerOn(targetGlobalPixelX: number, targetGlobalPixelY: number): ICamera;
    followIfOutOfDeadZone(targetGlobalPixelX: number, targetGlobalPixelY: number): ICamera;
    resize(viewportWidth: number, viewportHeight: number): ICamera;
    scaleTo(newScale: number): ICamera;
    scaleBy(scaleDelta: number): ICamera;
    getScale(): number;
    toViewportPixelX(globalPixelX: number): number;
    toViewportPixelY(globalPixelY: number): number;
    toGlobalPixelX(viewportPixelX: number): number;
    toGlobalPixelY(viewportPixelY: number): number;
}

export interface IAnimatedCamera extends ICamera {
    setBounds(left: number, top: number, width: number, height: number): IAnimatedCamera;
    removeBounds(): IAnimatedCamera;
    centerOn(targetGlobalPixelX: number, targetGlobalPixelY: number): IAnimatedCamera;
    followIfOutOfDeadZone(targetGlobalPixelX: number, targetGlobalPixelY: number): IAnimatedCamera;
    followSmoothly(targetGlobalPixelX: number, targetGlobalPixelY: number): IAnimatedCamera;
    resize(viewportWidth: number, viewportHeight: number): IAnimatedCamera;
    scaleTo(newScale: number): IAnimatedCamera;
    scaleBy(scaleDelta: number): IAnimatedCamera;
    zoomTo(targetScale: number, options?: ICameraZoomOptions): IAnimatedCamera;
    enterZoomZone(zoneId: string, targetScale: number, options?: ICameraZoomOptions): IAnimatedCamera;
    leaveZoomZone(zoneId: string, options?: ICameraZoomOptions): IAnimatedCamera;
    shake(options: ICameraShakeOptions): IAnimatedCamera;
    update(deltaMS: number): IAnimatedCamera;
    resetEffects(): IAnimatedCamera;
}

interface ICameraBounds {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
    readonly right: number;
    readonly bottom: number;
}

export class Camera implements ICamera {
    private readonly offsetVector: IVector;
    private targetGlobalPixelX: number = 0;
    private targetGlobalPixelY: number = 0;
    private readonly deadZoneLeftIndent: number;
    private readonly deadZoneRightIndent: number;
    private readonly deadZoneTopIndent: number;
    private readonly deadZoneBottomIndent: number;
    private deadZoneLeft: number = 0;
    private deadZoneRight: number = 0;
    private deadZoneTop: number = 0;
    private deadZoneBottom: number = 0;
    private readonly minScale: number;
    private readonly maxScale: number;
    private currentScale: number;
    private bounds: ICameraBounds | null = null;
    private viewportWidth!: number;
    private viewportHeight!: number;
    private scaledViewportWidth!: number;
    private scaledViewportHeight!: number;

    constructor(viewportWidth: number, viewportHeight: number, cameraConfig: ICameraConfig) {
        this.offsetVector = new Vector();
        this.deadZoneLeftIndent = cameraConfig.deadZoneLeftIndent;
        this.deadZoneRightIndent = cameraConfig.deadZoneRightIndent;
        this.deadZoneTopIndent = cameraConfig.deadZoneTopIndent;
        this.deadZoneBottomIndent = cameraConfig.deadZoneBottomIndent;
        this.minScale = cameraConfig.minScale;
        this.maxScale = cameraConfig.maxScale;
        this.currentScale = cameraConfig.defaultScale;

        this.resize(viewportWidth, viewportHeight);
    }

    setBounds(left: number, top: number, width: number, height: number): this {
        this.bounds = { left, top, width, height, right: left + width, bottom: top + height };
        this.#applyBounds();
        return this;
    }

    removeBounds(): this {
        this.bounds = null;
        return this;
    }

    centerOn(targetGlobalPixelX: number, targetGlobalPixelY: number): this {
        this.targetGlobalPixelX = targetGlobalPixelX;
        this.targetGlobalPixelY = targetGlobalPixelY;
        const viewportCenterX = this.scaledViewportWidth * 0.5;
        const viewportCenterY = this.scaledViewportHeight * 0.5;
        this.offsetVector.set(viewportCenterX - targetGlobalPixelX, viewportCenterY - targetGlobalPixelY);
        this.#applyBounds();
        return this;
    }

    followIfOutOfDeadZone(targetGlobalPixelX: number, targetGlobalPixelY: number): this {
        this.targetGlobalPixelX = targetGlobalPixelX;
        this.targetGlobalPixelY = targetGlobalPixelY;

        const viewportX = targetGlobalPixelX + this.offsetVector.x;
        if (viewportX < this.deadZoneLeft) {
            this.offsetVector.x += this.deadZoneLeft - viewportX;
        } else if (viewportX > this.deadZoneRight) {
            this.offsetVector.x += this.deadZoneRight - viewportX;
        }

        const viewportY = targetGlobalPixelY + this.offsetVector.y;
        if (viewportY < this.deadZoneTop) {
            this.offsetVector.y += this.deadZoneTop - viewportY;
        } else if (viewportY > this.deadZoneBottom) {
            this.offsetVector.y += this.deadZoneBottom - viewportY;
        }

        this.#applyBounds();
        return this;
    }

    resize(viewportWidth: number, viewportHeight: number): this {
        const prevScaledWidth = this.scaledViewportWidth ?? viewportWidth / this.currentScale;
        const prevScaledHeight = this.scaledViewportHeight ?? viewportHeight / this.currentScale;

        this.viewportWidth = viewportWidth;
        this.viewportHeight = viewportHeight;
        this.scaledViewportWidth = viewportWidth / this.currentScale;
        this.scaledViewportHeight = viewportHeight / this.currentScale;

        this.deadZoneLeft = this.scaledViewportWidth * this.deadZoneLeftIndent;
        this.deadZoneRight = this.scaledViewportWidth - this.scaledViewportWidth * this.deadZoneRightIndent;
        this.deadZoneTop = this.scaledViewportHeight * this.deadZoneTopIndent;
        this.deadZoneBottom = this.scaledViewportHeight - this.scaledViewportHeight * this.deadZoneBottomIndent;

        const ratioX = (this.targetGlobalPixelX + this.offsetVector.x) / prevScaledWidth;
        const ratioY = (this.targetGlobalPixelY + this.offsetVector.y) / prevScaledHeight;
        this.offsetVector.x += (this.scaledViewportWidth - prevScaledWidth) * ratioX;
        this.offsetVector.y += (this.scaledViewportHeight - prevScaledHeight) * ratioY;

        this.followIfOutOfDeadZone(this.targetGlobalPixelX, this.targetGlobalPixelY);
        return this;
    }

    scaleTo(newScale: number): this {
        this.currentScale = MathUtil.clamp(newScale, this.minScale, this.maxScale);
        this.resize(this.viewportWidth, this.viewportHeight);
        return this;
    }

    scaleBy(scaleDelta: number): this {
        return this.scaleTo(this.currentScale + scaleDelta);
    }

    getScale(): number {
        return this.currentScale;
    }

    toViewportPixelX(globalPixelX: number): number {
        return (globalPixelX + this.offsetVector.x) * this.currentScale;
    }

    toViewportPixelY(globalPixelY: number): number {
        return (globalPixelY + this.offsetVector.y) * this.currentScale;
    }

    toGlobalPixelX(viewportPixelX: number): number {
        return viewportPixelX / this.currentScale - this.offsetVector.x;
    }

    toGlobalPixelY(viewportPixelY: number): number {
        return viewportPixelY / this.currentScale - this.offsetVector.y;
    }


    #applyBounds(): void {
        if (!this.bounds) {
            return;
        }

        if (this.bounds.width <= this.scaledViewportWidth) {
            this.offsetVector.x = (this.scaledViewportWidth - this.bounds.width) / 2 - this.bounds.left;
        } else {
            this.offsetVector.x = MathUtil.clamp(
                this.offsetVector.x,
                this.scaledViewportWidth - this.bounds.right,
                -this.bounds.left
            );
        }

        if (this.bounds.height <= this.scaledViewportHeight) {
            this.offsetVector.y = (this.scaledViewportHeight - this.bounds.height) / 2 - this.bounds.top;
        } else {
            this.offsetVector.y = MathUtil.clamp(
                this.offsetVector.y,
                this.scaledViewportHeight - this.bounds.bottom,
                -this.bounds.top
            );
        }
    }
}

const DEFAULT_FOLLOW_STIFFNESS = 18;
const DEFAULT_FOLLOW_DAMPING = 4.5;
const DEFAULT_ZOOM_DURATION_SEC = 0.5;
const DEFAULT_ZOOM_EASE = 'power2.out';
const DEFAULT_SHAKE_EASE = 'power2.out';
const FOLLOW_SNAP_EPSILON_SQ = 0.0001;
const FOLLOW_VELOCITY_EPSILON_SQ = 0.01;
const MAX_SPRING_STEP_SEC = 0.05;

export class AnimatedCamera implements IAnimatedCamera {
    private readonly camera: ICamera;
    private readonly tweenManager: ITweenManager;
    private readonly followStiffness: number;
    private readonly followDamping: number;
    private readonly defaultZoomDurationSec: number;
    private readonly defaultZoomEase: string;
    private readonly defaultShakeEase: string;
    private readonly zoomState = { scale: 1 };
    private readonly shakeState = { intensity: 0 };
    private readonly activeZoomZones = new Map<string, number>();

    private baseScale: number;
    private followCurrentX: number = 0;
    private followCurrentY: number = 0;
    private followVelocityX: number = 0;
    private followVelocityY: number = 0;
    private followTargetX: number = 0;
    private followTargetY: number = 0;
    private hasFollowPoint: boolean = false;
    private smoothFollowActive: boolean = false;
    private shakeAmplitude: number = 0;
    private shakeOffsetX: number = 0;
    private shakeOffsetY: number = 0;

    constructor(camera: ICamera, tweenManager: ITweenManager, config?: IAnimatedCameraConfig) {
        this.camera = camera;
        this.tweenManager = tweenManager;
        this.followStiffness = config?.followStiffness ?? DEFAULT_FOLLOW_STIFFNESS;
        this.followDamping = config?.followDamping ?? DEFAULT_FOLLOW_DAMPING;
        this.defaultZoomDurationSec = config?.defaultZoomDurationSec ?? DEFAULT_ZOOM_DURATION_SEC;
        this.defaultZoomEase = config?.defaultZoomEase ?? DEFAULT_ZOOM_EASE;
        this.defaultShakeEase = config?.defaultShakeEase ?? DEFAULT_SHAKE_EASE;
        this.baseScale = camera.getScale();
        this.zoomState.scale = this.baseScale;
    }

    setBounds(left: number, top: number, width: number, height: number): this {
        this.camera.setBounds(left, top, width, height);
        return this;
    }

    removeBounds(): this {
        this.camera.removeBounds();
        return this;
    }

    centerOn(targetGlobalPixelX: number, targetGlobalPixelY: number): this {
        this.camera.centerOn(targetGlobalPixelX, targetGlobalPixelY);
        this.#snapFollowPoint(targetGlobalPixelX, targetGlobalPixelY);
        return this;
    }

    followIfOutOfDeadZone(targetGlobalPixelX: number, targetGlobalPixelY: number): this {
        this.camera.followIfOutOfDeadZone(targetGlobalPixelX, targetGlobalPixelY);
        this.#snapFollowPoint(targetGlobalPixelX, targetGlobalPixelY);
        return this;
    }

    followSmoothly(targetGlobalPixelX: number, targetGlobalPixelY: number): this {
        if (!this.hasFollowPoint) {
            this.#snapFollowPoint(targetGlobalPixelX, targetGlobalPixelY);
            this.camera.followIfOutOfDeadZone(targetGlobalPixelX, targetGlobalPixelY);
        }
        this.followTargetX = targetGlobalPixelX;
        this.followTargetY = targetGlobalPixelY;
        this.smoothFollowActive = true;
        return this;
    }

    resize(viewportWidth: number, viewportHeight: number): this {
        this.camera.resize(viewportWidth, viewportHeight);
        return this;
    }

    scaleTo(newScale: number): this {
        this.tweenManager.kill(this.zoomState);
        this.camera.scaleTo(newScale);
        if (this.activeZoomZones.size === 0) this.baseScale = this.camera.getScale();
        return this;
    }

    scaleBy(scaleDelta: number): this {
        return this.scaleTo(this.camera.getScale() + scaleDelta);
    }

    zoomTo(targetScale: number, options?: ICameraZoomOptions): this {
        this.baseScale = targetScale;
        if (this.activeZoomZones.size === 0) this.#animateZoomTo(targetScale, options);
        return this;
    }

    enterZoomZone(zoneId: string, targetScale: number, options?: ICameraZoomOptions): this {
        if (this.#isTopZoomZone(zoneId, targetScale)) return this;
        const prevTarget = this.#getActiveZoomTarget();
        this.activeZoomZones.delete(zoneId);
        this.activeZoomZones.set(zoneId, targetScale);
        if (targetScale !== prevTarget || this.camera.getScale() !== targetScale) this.#animateZoomTo(targetScale, options);
        return this;
    }

    leaveZoomZone(zoneId: string, options?: ICameraZoomOptions): this {
        if (!this.activeZoomZones.delete(zoneId)) return this;
        const nextTarget = this.#getActiveZoomTarget();
        this.#animateZoomTo(nextTarget, options);
        return this;
    }

    shake(options: ICameraShakeOptions): this {
        if (options.amplitude <= 0 || options.durationSec <= 0) {
            options.onComplete?.();
            return this;
        }
        const remainingAmplitude = this.shakeAmplitude * this.shakeState.intensity;
        this.tweenManager.kill(this.shakeState);
        this.shakeAmplitude = Math.max(options.amplitude, remainingAmplitude);
        this.shakeState.intensity = 1;
        const ease = options.ease ?? this.defaultShakeEase;
        const onUpdate = (): void => this.#updateShakeOffset();
        const onComplete = (): void => {
            this.#resetShakeOffset();
            options.onComplete?.();
        };
        this.tweenManager.to(this.shakeState, { intensity: 0, duration: options.durationSec, ease, onUpdate, onComplete });
        return this;
    }

    update(deltaMS: number): this {
        if (deltaMS <= 0 || !this.smoothFollowActive || !this.hasFollowPoint) return this;

        if (this.followStiffness <= 0) {
            this.followCurrentX = this.followTargetX;
            this.followCurrentY = this.followTargetY;
            this.followVelocityX = 0;
            this.followVelocityY = 0;
            this.camera.followIfOutOfDeadZone(this.followCurrentX, this.followCurrentY);
            return this;
        }

        const dt = Math.min(deltaMS / 1000, MAX_SPRING_STEP_SEC);
        const dx = this.followTargetX - this.followCurrentX;
        const dy = this.followTargetY - this.followCurrentY;
        const accelX = this.followStiffness * dx - this.followDamping * this.followVelocityX;
        const accelY = this.followStiffness * dy - this.followDamping * this.followVelocityY;

        this.followVelocityX += accelX * dt;
        this.followVelocityY += accelY * dt;
        this.followCurrentX += this.followVelocityX * dt;
        this.followCurrentY += this.followVelocityY * dt;

        const remX = this.followTargetX - this.followCurrentX;
        const remY = this.followTargetY - this.followCurrentY;
        const speedSq = this.followVelocityX * this.followVelocityX + this.followVelocityY * this.followVelocityY;
        if (remX * remX + remY * remY <= FOLLOW_SNAP_EPSILON_SQ && speedSq <= FOLLOW_VELOCITY_EPSILON_SQ) {
            this.followCurrentX = this.followTargetX;
            this.followCurrentY = this.followTargetY;
            this.followVelocityX = 0;
            this.followVelocityY = 0;
        }

        this.camera.followIfOutOfDeadZone(this.followCurrentX, this.followCurrentY);
        return this;
    }

    resetEffects(): this {
        this.tweenManager.kill(this.shakeState);
        this.tweenManager.kill(this.zoomState);
        this.#resetShakeOffset();
        this.activeZoomZones.clear();
        this.baseScale = this.camera.getScale();
        this.followVelocityX = 0;
        this.followVelocityY = 0;
        this.smoothFollowActive = false;
        return this;
    }

    getScale(): number {
        return this.camera.getScale();
    }

    toViewportPixelX(globalPixelX: number): number {
        return this.camera.toViewportPixelX(globalPixelX) + this.shakeOffsetX;
    }

    toViewportPixelY(globalPixelY: number): number {
        return this.camera.toViewportPixelY(globalPixelY) + this.shakeOffsetY;
    }

    toGlobalPixelX(viewportPixelX: number): number {
        return this.camera.toGlobalPixelX(viewportPixelX - this.shakeOffsetX);
    }

    toGlobalPixelY(viewportPixelY: number): number {
        return this.camera.toGlobalPixelY(viewportPixelY - this.shakeOffsetY);
    }

    #snapFollowPoint(x: number, y: number): void {
        this.followCurrentX = x;
        this.followCurrentY = y;
        this.followVelocityX = 0;
        this.followVelocityY = 0;
        this.followTargetX = x;
        this.followTargetY = y;
        this.hasFollowPoint = true;
        this.smoothFollowActive = false;
    }

    #isTopZoomZone(zoneId: string, targetScale: number): boolean {
        if (this.activeZoomZones.size === 0) return false;
        let lastKey = '';
        let lastScale = 0;
        for (const [key, scale] of this.activeZoomZones.entries()) {
            lastKey = key;
            lastScale = scale;
        }
        return lastKey === zoneId && lastScale === targetScale;
    }

    #getActiveZoomTarget(): number {
        let target = this.baseScale;
        for (const scale of this.activeZoomZones.values()) target = scale;
        return target;
    }

    #animateZoomTo(targetScale: number, options?: ICameraZoomOptions): void {
        this.tweenManager.kill(this.zoomState);
        const duration = options?.durationSec ?? this.defaultZoomDurationSec;
        if (duration <= 0) {
            this.camera.scaleTo(targetScale);
            return;
        }
        const ease = options?.ease ?? this.defaultZoomEase;
        this.zoomState.scale = this.camera.getScale();
        const onUpdate = (): void => { this.camera.scaleTo(this.zoomState.scale); };
        this.tweenManager.to(this.zoomState, { scale: targetScale, duration, ease, onUpdate });
    }

    #updateShakeOffset(): void {
        const strength = this.shakeAmplitude * this.shakeState.intensity * this.shakeState.intensity;
        const angle = Math.random() * Math.PI * 2;
        this.shakeOffsetX = Math.cos(angle) * strength;
        this.shakeOffsetY = Math.sin(angle) * strength;
    }

    #resetShakeOffset(): void {
        this.shakeAmplitude = 0;
        this.shakeState.intensity = 0;
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;
    }
}