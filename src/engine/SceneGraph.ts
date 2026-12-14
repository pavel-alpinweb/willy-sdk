import { Container, type ContainerChild } from 'pixi.js';
import type { IBorder } from './Border';
import type { ICamera } from './Camera';
import type { ISizeUnitsConverter } from './SizeUnitsConverter';

export interface ISceneGraph {
    readonly stage: Container;
    readonly gameObjects: Container;
    readonly allTileSpritesContainer: Container;
    readonly objectsSpriteContainer: Container;
    readonly debugLayer: Container;
    readonly overlayLayer: Container;

    createTileChunkContainer(chunkX: number, chunkY: number, border: IBorder): Container;
    destroyTileChunkContainer(container?: Container | null): void;
    setPositionOfTileChunkContainer(container: Container, chunkX: number, chunkY: number, border: IBorder): void;
    addTileSprite(
        chunkContainer: Container,
        sprite: ContainerChild,
        localTileX: number,
        localTileY: number,
        sizeUnitsConverter: ISizeUnitsConverter,
    ): void;
    addObjSprite(sprite: ContainerChild): void;
    setObjSpritePosition(
        sprite: ContainerChild,
        x: number,
        y: number,
        border: IBorder,
        zIndexOffset?: number,
    ): void;
    addWorldDebugGraphics(graphics: ContainerChild): void;
    addHud(displayObject: ContainerChild): void;
    applyCameraTransform(camera: ICamera, border: IBorder): void;
    clear(): void;
}

export class SceneGraph implements ISceneGraph {
    public readonly stage: Container;
    public readonly gameObjects: Container;
    public readonly allTileSpritesContainer: Container;
    public readonly objectsSpriteContainer: Container;
    public readonly debugLayer: Container;
    public readonly overlayLayer: Container;

    constructor() {
        this.stage = new Container();
        this.gameObjects = new Container();
        this.allTileSpritesContainer = new Container();
        this.objectsSpriteContainer = new Container();
        this.debugLayer = new Container();
        this.overlayLayer = new Container();

        this.gameObjects.addChild(
            this.allTileSpritesContainer,
            this.objectsSpriteContainer,
            this.debugLayer,
        );
        this.stage.addChild(this.gameObjects, this.overlayLayer);
    }

    public createTileChunkContainer(chunkX: number, chunkY: number, border: IBorder): Container {
        const container = new Container();
        container.cullable = true;
        this.setPositionOfTileChunkContainer(container, chunkX, chunkY, border);
        this.allTileSpritesContainer.addChild(container);
        return container;
    }

    public destroyTileChunkContainer(container?: Container | null): void {
        container?.removeFromParent();
        container?.destroy({ children: false });
    }

    public setPositionOfTileChunkContainer(
        container: Container,
        chunkX: number,
        chunkY: number,
        border: IBorder,
    ): void {
        const localLeftOfChunk = border.localLeftPixelOfChunkFromGlobalChunkX(chunkX);
        const localTopOfChunk = border.localTopPixelOfChunkFromGlobalChunkY(chunkY);
        container.position.set(localLeftOfChunk, localTopOfChunk);
    }

    public addTileSprite(
        chunkContainer: Container,
        sprite: ContainerChild,
        localTileX: number,
        localTileY: number,
        sizeUnitsConverter: ISizeUnitsConverter,
    ): void {
        const leftTilePixel = sizeUnitsConverter.leftPixelOfTile(localTileX);
        const topTilePixel = sizeUnitsConverter.topPixelOfTile(localTileY);
        sprite.setSize(sizeUnitsConverter.tileWidthInPixels(), sizeUnitsConverter.tileHeightInPixels());
        sprite.position.set(leftTilePixel, topTilePixel);
        chunkContainer.addChild(sprite);
    }

    public addObjSprite(sprite: ContainerChild): void {
        this.objectsSpriteContainer.addChild(sprite);
    }

    public setObjSpritePosition(
        sprite: ContainerChild,
        x: number,
        y: number,
        border: IBorder,
        zIndexOffset: number = 0,
    ): void {
        const localX = border.localPixelXFromGlobalPixelX(x);
        const localY = border.localPixelYFromGlobalPixelY(y);
        sprite.position.set(localX, localY);
        sprite.zIndex = y + zIndexOffset;
    }

    public addWorldDebugGraphics(graphics: ContainerChild): void {
        this.debugLayer.addChild(graphics);
    }

    public addHud(displayObject: ContainerChild): void {
        this.overlayLayer.addChild(displayObject);
    }

    public applyCameraTransform(camera: ICamera, border: IBorder): void {
        const stageX = camera.toViewportPixelX(border.pixelLeft);
        const stageY = camera.toViewportPixelY(border.pixelTop);
        this.gameObjects.position.set(stageX, stageY);
        this.gameObjects.scale.set(camera.getScale());
    }

    public clear(): void {
        this.allTileSpritesContainer.removeChildren();
        this.objectsSpriteContainer.removeChildren();
        this.overlayLayer.removeChildren();
        this.gameObjects.position.set(0, 0);
        this.gameObjects.scale.set(1, 1);
    }
}