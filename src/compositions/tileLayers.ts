export const TileLayers = Object.freeze({
    ground: 'ground',
    wall: 'wall',
})

export type TileLayer = (typeof TileLayers)[keyof typeof TileLayers]
