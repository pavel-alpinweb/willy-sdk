import { Camera3D, type Model3D, type PointData3D, type View3D } from '@pixi/3d'
import type { IScene3DManager } from '@/engine/Scene3DManager'

export interface IslandCameraConfig {
    fovDegrees: number
    periodSeconds: number
    startAngleDegrees: number
    elevationDegrees: number
    tiltDegrees: number
    radiusXMultiplier: number
    radiusZMultiplier: number
}

export interface IslandInstance {
    view: View3D<Model3D>
    center: PointData3D
    boundsRadius: number
}

const RADIANS_PER_DEGREE = Math.PI / 180

export const islandComposition = {
    createIsland(manager: IScene3DManager, modelKey: string, cameraConfig: IslandCameraConfig): IslandInstance {
        const view = manager.showModel(modelKey, {
            camera: new Camera3D({ fov: cameraConfig.fovDegrees }),
        })
        const bounds = view.root.getLocalBounds()
        const size = bounds.getSize()

        return {
            view,
            center: bounds.getCenter(),
            boundsRadius: Math.hypot(size.x, size.y, size.z) / 2,
        }
    },

    updateCamera(
        island: IslandInstance,
        config: IslandCameraConfig,
        elapsedSeconds: number,
        aspect: number,
    ): void {
        const { center, boundsRadius, view } = island
        const { camera } = view
        const halfVerticalFov = config.fovDegrees * RADIANS_PER_DEGREE / 2
        const halfHorizontalFov = Math.atan(Math.tan(halfVerticalFov) * aspect)
        const framingDistance = boundsRadius / Math.sin(Math.min(halfVerticalFov, halfHorizontalFov))
        const angle = config.startAngleDegrees * RADIANS_PER_DEGREE + elapsedSeconds / config.periodSeconds * 2 * Math.PI
        const tilt = config.tiltDegrees * RADIANS_PER_DEGREE
        const elevation = config.elevationDegrees * RADIANS_PER_DEGREE
        const orbitX = Math.sin(angle) * framingDistance * config.radiusXMultiplier
        const orbitZ = Math.cos(angle) * framingDistance * config.radiusZMultiplier

        const x = orbitX
        const y = framingDistance * Math.tan(elevation) + orbitZ * Math.sin(tilt)
        const z = orbitZ * Math.cos(tilt)
        const distance = Math.hypot(x, y, z)

        camera.position.set(center.x + x, center.y + y, center.z + z)
        camera.lookAt(center)
        camera.near = Math.max(distance - boundsRadius * 1.1, 0.01)
        camera.far = distance + boundsRadius * 1.1
    },
}
