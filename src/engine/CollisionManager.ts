import Matter from 'matter-js';
import { DenseArray } from './UnorderedPool';
import { Vector } from './Vector';

type IPositionAndOffset = {
    x: number;
    y: number;
    offset: Vector;
};

export interface IColliderBody<TOwner = unknown, TGroup extends string = string> extends Matter.Body {
    positionAndOffset: IPositionAndOffset;
    owner: TOwner;
    groupName?: TGroup;
}

export type CollisionHandler<TOwner1 = unknown, TOwner2 = unknown> = (
    owner1: TOwner1,
    owner2: TOwner2
) => void;

export interface ICollisionManager<TGroup extends string = string> {
    createCircleCollider<TOwner = unknown>(
        pixelX: number,
        pixelY: number,
        radius: number,
        anchorX: number,
        anchorY: number,
        owner: TOwner
    ): IColliderBody<TOwner, TGroup>;

    createRectCollider<TOwner = unknown>(
        pixelX: number,
        pixelY: number,
        width: number,
        height: number,
        anchorX: number,
        anchorY: number,
        owner: TOwner
    ): IColliderBody<TOwner, TGroup>;

    setPosition(body: IColliderBody<unknown, TGroup>, x: number, y: number): void;
    setPositionAndAngle(body: IColliderBody<unknown, TGroup>, x: number, y: number, angle: number): void;
    getWidth(body: IColliderBody<unknown, TGroup>): number;
    getHeight(body: IColliderBody<unknown, TGroup>): number;

    registerBody(body: IColliderBody<unknown, TGroup>, groupName: TGroup): void;
    unregisterBody(body: IColliderBody<unknown, TGroup>): void;
    unregisterAllBodies(): void;
    forEachRegisteredBody(callback: (body: IColliderBody<unknown, TGroup>) => void): void;

    registerHandler<TOwner1 = unknown, TOwner2 = unknown>(
        groupName1: TGroup,
        groupName2: TGroup,
        callback: CollisionHandler<TOwner1, TOwner2>
    ): void;
    unregisterAllHandlers(): void;

    handleCollisions(): void;
}

export class CollisionManager<TGroup extends string = string> implements ICollisionManager<TGroup> {
    private readonly collisionDetector: Matter.Detector;
    private readonly allPhysicsBodies: DenseArray<IColliderBody<unknown, TGroup>>;
    private physicsBodiesListWasChanged: boolean;
    private handlers: Record<string, Record<string, CollisionHandler<any, any> | null>>;

    constructor() {
        this.collisionDetector = Matter.Detector.create({});
        this.allPhysicsBodies = new DenseArray<IColliderBody<unknown, TGroup>>();
        this.physicsBodiesListWasChanged = false;
        this.handlers = {};
    }

    public createCircleCollider<TOwner = unknown>(
        pixelX: number,
        pixelY: number,
        radius: number,
        anchorX: number,
        anchorY: number,
        owner: TOwner
    ): IColliderBody<TOwner, TGroup> {
        const centerOffsetX = (0.5 - anchorX) * radius * 2;
        const centerOffsetY = (0.5 - anchorY) * radius * 2;

        const body = Matter.Bodies.circle(
            pixelX + centerOffsetX,
            pixelY + centerOffsetY,
            radius
        ) as IColliderBody<TOwner, TGroup>;

        body.positionAndOffset = {
            x: pixelX,
            y: pixelY,
            offset: new Vector(centerOffsetX, centerOffsetY),
        };
        body.owner = owner;

        return body;
    }

    public createRectCollider<TOwner = unknown>(
        pixelX: number,
        pixelY: number,
        width: number,
        height: number,
        anchorX: number,
        anchorY: number,
        owner: TOwner
    ): IColliderBody<TOwner, TGroup> {
        const centerOffsetX = (0.5 - anchorX) * width;
        const centerOffsetY = (0.5 - anchorY) * height;

        const body = Matter.Bodies.rectangle(
            pixelX + centerOffsetX,
            pixelY + centerOffsetY,
            width,
            height
        ) as IColliderBody<TOwner, TGroup>;

        body.positionAndOffset = {
            x: pixelX,
            y: pixelY,
            offset: new Vector(centerOffsetX, centerOffsetY),
        };
        body.owner = owner;

        return body;
    }

    public setPosition(body: IColliderBody<unknown, TGroup>, x: number, y: number): void {
        body.positionAndOffset.x = x + body.positionAndOffset.offset.x;
        body.positionAndOffset.y = y + body.positionAndOffset.offset.y;
        Matter.Body.setPosition(body, body.positionAndOffset);
    }

    public setPositionAndAngle(
        body: IColliderBody<unknown, TGroup>,
        x: number,
        y: number,
        angle: number
    ): void {
        Matter.Body.setAngle(body, angle);
        body.positionAndOffset.offset.rotateTo(angle).negate();

        this.setPosition(body, x, y);
    }

    public getWidth(body: IColliderBody<unknown, TGroup>): number {
        return body.bounds.max.x - body.bounds.min.x;
    }

    public getHeight(body: IColliderBody<unknown, TGroup>): number {
        return body.bounds.max.y - body.bounds.min.y;
    }

    public registerBody(body: IColliderBody<unknown, TGroup>, groupName: TGroup): void {
        const wasAdded = this.allPhysicsBodies.addLast(body);
        if (wasAdded) {
            body.groupName = groupName;
            this.physicsBodiesListWasChanged = true;
        }
    }

    public unregisterBody(body: IColliderBody<unknown, TGroup>): void {
        const wasRemoved = this.allPhysicsBodies.quickRemove(body);
        this.physicsBodiesListWasChanged ||= wasRemoved;
    }

    public unregisterAllBodies(): void {
        this.physicsBodiesListWasChanged ||= this.allPhysicsBodies.getSize() > 0;
        this.allPhysicsBodies.clear();
    }

    public forEachRegisteredBody(callback: (body: IColliderBody<unknown, TGroup>) => void): void {
        this.allPhysicsBodies.forEach(callback);
    }

    public registerHandler<TOwner1 = unknown, TOwner2 = unknown>(
        groupName1: TGroup,
        groupName2: TGroup,
        callback: CollisionHandler<TOwner1, TOwner2>
    ): void {
        if (this.handlers[groupName2]?.[groupName1]) {
            this.handlers[groupName2][groupName1] = null;
        }

        const groupHandlers = (this.handlers[groupName1] ??= {});
        groupHandlers[groupName2] = callback as CollisionHandler<any, any>;
    }

    public unregisterAllHandlers(): void {
        this.handlers = {};
    }

    public handleCollisions(): void {
        if (this.physicsBodiesListWasChanged) {
            const bodies: IColliderBody<unknown, TGroup>[] = [];
            this.allPhysicsBodies.copyTo(bodies);
            Matter.Detector.setBodies(this.collisionDetector, bodies);
            this.physicsBodiesListWasChanged = false;
        }

        Matter.Detector.collisions(this.collisionDetector).forEach((collision: Matter.Collision) => {
            const bodyA = collision.bodyA as IColliderBody<unknown, TGroup>;
            const bodyB = collision.bodyB as IColliderBody<unknown, TGroup>;

            if (!bodyA.groupName || !bodyB.groupName) {
                return;
            }

            const handlerAB = this.handlers[bodyA.groupName]?.[bodyB.groupName];
            if (handlerAB) {
                handlerAB(bodyA.owner, bodyB.owner);
                return;
            }

            const handlerBA = this.handlers[bodyB.groupName]?.[bodyA.groupName];
            if (handlerBA) {
                handlerBA(bodyB.owner, bodyA.owner);
            }
        });
    }
}