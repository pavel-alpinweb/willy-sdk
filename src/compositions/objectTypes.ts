export const ObjectTypes = Object.freeze({
    tombFloorTile: 'tombFloorTile',
    tombWallTile: 'tombWallTile',
})

export type ObjectType = (typeof ObjectTypes)[keyof typeof ObjectTypes]
