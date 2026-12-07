export interface IVector {
    x: number;
    y: number;
    set(x: number, y: number): IVector;
    scaleBy(value: number): IVector;
    getLength(): number;
    isZero(): boolean;
    add(vector: IVector): IVector;
    dot(vector: IVector): number;
    normalize(): IVector;
    negate(): IVector;
    rotateBy(angleInRadians: number): IVector;
    rotateTo(angleInRadians: number): IVector;
    getAngleInRadian(): number;
    clone(): IVector;
}

export class Vector implements IVector {
    public x: number;
    public y: number;

    constructor(x = 0, y = 0) {
        this.set(x, y);
    }

    set(x: number, y: number): IVector {
        this.x = x;
        this.y = y;
        return this;
    }

    scaleBy(value: number): IVector {
        this.x *= value;
        this.y *= value;
        return this;
    }

    getLength(): number {
        return Math.hypot(this.x, this.y);
    }

    isZero(): boolean {
        return this.x === 0 && this.y === 0;
    }

    add(vector: IVector): IVector {
        this.x += vector.x;
        this.y += vector.y;
        return this;
    }

    dot(vector: IVector): number {
        return this.x * vector.x + this.y * vector.y;
    }

    normalize(): IVector {
        if(this.isZero()) return this;

        const length = this.getLength();
        this.x /= length;
        this.y /= length;
        return this;
    }

    negate(): IVector {
        this.set(-this.x, -this.y);
        return this;
    }

    rotateBy(angleInRadians: number): IVector {
        const x = this.x;
        const y = this.y;
        const cos = Math.cos(angleInRadians);
        const sin = Math.sin(angleInRadians);
        this.set(x * cos - y * sin, x * sin + y * cos);
        return this;
    }

    rotateTo(angleInRadians: number): IVector {
        const length = this.getLength();
        const cos = Math.cos(angleInRadians);
        const sin = Math.sin(angleInRadians);
        this.set(cos * length, sin * length);
        return this;
    }

    getAngleInRadian(): number {
        return Math.atan2(this.y, this.x);
    }

    clone(): IVector {
        return new Vector(this.x, this.y);
    }
}