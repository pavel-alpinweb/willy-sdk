import {type IVector, Vector} from './Vector';
import * as MathUtil from './mathUtil';

export interface ICameraConfig {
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