import { Color } from 'pixi.js'
import type { ParticleContainer3D } from '@pixi/3d'
import type { IParticle3DScope, IParticles3DManager } from '@/engine/Particles3DManager'
import type { IslandInstance } from './Island.composition'

/** Параметры поля облаков в gameplay.json → mainMenu.clouds. */
interface CloudsConfig {
    effectId: string
    color: string
    /** Смещение за секунду в единицах модели. Отрицательные значения меняют направление ветра. */
    wind: { x: number, z: number }
    /** Расстояние от центра острова до каждой стороны квадратного поля. */
    halfExtent: number
    /** Радиус свободного пространства вокруг острова и ширина плавного перехода. */
    clearRadius: number
    fadeDistance: number
    /** Суммарное количество облаков × число частиц должно помещаться в capacity эффекта. */
    particlesPerCloud: number
    layers: {
        count: number
        /** Высота относительно центра острова и случайное отклонение вверх или вниз. */
        height: number
        heightVariation: number
        /** Базовый диаметр клубка и непрозрачность одной частицы. */
        size: number
        alpha: number
    }[]
}

interface Cloud {
    x: number
    y: number
    z: number
    alpha: number
    puffs: { x: number, y: number, z: number, size: number, rotation: number }[]
}

export interface CloudsInstance {
    scope: IParticle3DScope
    batch: ParticleContainer3D
    clouds: Cloud[]
    color: number
    radius: number
}

function wrap(value: number, extent: number): number {
    return value - Math.floor((value + extent) / (2 * extent)) * 2 * extent
}

export const cloudsComposition = {
    createClouds(manager: IParticles3DManager, island: IslandInstance, config: CloudsConfig): CloudsInstance {
        const { layers, particlesPerCloud, halfExtent, fadeDistance } = config
        if (!(halfExtent > 0 && fadeDistance > 0 && particlesPerCloud > 0 && Number.isInteger(particlesPerCloud))
            || layers.some(layer => !Number.isInteger(layer.count) || layer.count < 0)) {
            throw new Error('Invalid cloud field dimensions or particle count.')
        }
        const color = new Color(config.color).toNumber()
        const scope = manager.createScope(island.view.root)
        try {
            const batch = scope.createBatch(config.effectId)
            const count = layers.reduce((total, layer) => total + layer.count, 0)
            if (count * particlesPerCloud > batch.capacity) {
                throw new Error(`Clouds require ${count * particlesPerCloud} particles, capacity is ${batch.capacity}.`)
            }

            const clouds: Cloud[] = []
            let radius = 0
            for (const layer of layers) {
                const maxHeight = Math.abs(layer.height) + layer.heightVariation
                radius = Math.max(radius, Math.hypot(halfExtent, maxHeight, halfExtent) + 3 * layer.size)
                for (let i = 0; i < layer.count; i++) {
                    // Равномерно распределяем облака вокруг острова с небольшим разбросом по углу.
                    const angle = (i + Math.random() * 0.6) * 2 * Math.PI / layer.count
                    const distance = config.clearRadius + fadeDistance
                        + Math.random() * (halfExtent - config.clearRadius - 2 * fadeDistance)
                    const size = layer.size * (0.75 + Math.random() * 0.5)
                    const puffs = Array.from({ length: particlesPerCloud }, () => {
                        // Крупные клубки в центре и мелкие по краям образуют вытянутую шапку.
                        const offset = Math.random() * 2 - 1
                        const fullness = 1 - Math.abs(offset)
                        return {
                            x: offset * size,
                            y: (fullness * Math.random() - 0.25) * size * 0.55,
                            z: (Math.random() - 0.5) * size,
                            size: size * (0.6 + fullness * 0.6 + Math.random() * 0.3),
                            rotation: Math.random() * Math.PI * 2,
                        }
                    })
                    clouds.push({
                        x: Math.cos(angle) * distance,
                        y: layer.height + (Math.random() * 2 - 1) * layer.heightVariation,
                        z: Math.sin(angle) * distance,
                        alpha: layer.alpha,
                        puffs,
                    })
                }
            }
            return { scope, batch, clouds, color, radius }
        } catch (error) {
            scope.destroy()
            throw error
        }
    },

    updateClouds(field: CloudsInstance, island: IslandInstance, config: CloudsConfig, deltaSeconds: number): void {
        const { wind, halfExtent, clearRadius, fadeDistance } = config
        const { center, view } = island
        const camera = view.camera.position
        let slot = 0
        for (const cloud of field.clouds) {
            cloud.x = wrap(cloud.x + wind.x * deltaSeconds, halfExtent)
            cloud.z = wrap(cloud.z + wind.z * deltaSeconds, halfExtent)
            const x = center.x + cloud.x
            const y = center.y + cloud.y
            const z = center.z + cloud.z
            // Растворяем облако перед переносом через край поля и при приближении к острову или камере.
            const edge = halfExtent - Math.max(Math.abs(cloud.x), Math.abs(cloud.z))
            const clearance = Math.hypot(cloud.x, cloud.z) - clearRadius
            const cameraDistance = Math.hypot(x - camera.x, y - camera.y, z - camera.z)
            const fade = Math.min(edge, clearance, cameraDistance - fadeDistance) / fadeDistance
            const alpha = cloud.alpha * Math.max(0, Math.min(1, fade))
            for (const puff of cloud.puffs) {
                field.batch.setParticleAt(
                    slot++, x + puff.x, y + puff.y, z + puff.z,
                    puff.size, puff.rotation, field.color, alpha,
                )
            }
        }
    },
}
