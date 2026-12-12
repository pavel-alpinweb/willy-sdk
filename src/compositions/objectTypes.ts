export const ObjectTypes = Object.freeze({
    player: 'player',
    tombFloorTile: 'tombFloorTile',
    tombWallTile: 'tombWallTile',
})

export type ObjectType = (typeof ObjectTypes)[keyof typeof ObjectTypes]
