export const ObjectTypes = Object.freeze({
    player: 'player',
    tombFloorTile: 'tombFloorTile',
    tombWallTile: 'tombWallTile',
    food: 'food'
})

export type ObjectType = (typeof ObjectTypes)[keyof typeof ObjectTypes]
