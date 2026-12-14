import { Camera3D, DirectionalLight, PointLight, type BaseMaterial3D, type Model3D, type PointData3D, type View3D } from '@pixi/3d'
import type { IScene3DManager } from '@/engine/Scene3DManager'

/**
 * Камера главного меню. Значения меняются в gameplay.json → mainMenu.islandCamera.
 * Чтобы приблизить остров на всём облёте, уменьши оба множителя радиуса.
 * Для более выраженного приближения и удаления увеличь разницу между ними.
 */
export interface IslandCameraConfig {
    /** Вертикальный угол обзора в градусах. Чем шире угол, тем сильнее перспектива. Дистанция подстраивается автоматически. */
    fovDegrees: number
    /** Время полного оборота в секундах. Увеличь с 36 до 72, чтобы замедлить полёт вдвое. Значение должно быть больше нуля. */
    periodSeconds: number
    /** Начальный ракурс в градусах. 0° — со стороны входа (+Z), 90° — со стороны +X, 180° — сзади. */
    startAngleDegrees: number
    /** Базовый угол подъёма в градусах. Чем он больше, тем лучше видны крыша и поверхность острова. */
    elevationDegrees: number
    /** Наклон орбиты в градусах. При 0° высота постоянна. Положительный угол поднимает камеру у входа и опускает сзади. */
    tiltDegrees: number
    /** Боковой радиус орбиты относительно базовой дистанции. Чем больше значение, тем мельче остров при виде сбоку. */
    radiusXMultiplier: number
    /** Продольный радиус орбиты. Увеличь его, чтобы отдалить камеру при виде спереди и сзади. */
    radiusZMultiplier: number
}

/**
 * Освещение настраивается в gameplay.json → mainMenu.islandLighting.
 * В полях цвета указывай имя переменной из src/styles/_theme.scss, например --willy-color-island-sun.
 */
export interface IslandLightingConfig {
    /** Рассеянный свет от окружения. Помогает сохранить детали в тени. */
    hemisphere: {
        /** Оттенок света на гранях, обращённых вверх. Цвет фона задаётся отдельно в mainMenu.background. */
        skyColor: string
        /** Оттенок отражённого света на нижних гранях скал и под свесами крыши. */
        groundColor: string
        /** Общая яркость заполнения. Увеличь, чтобы осветлить тени, уменьши для более контрастного рельефа. */
        intensity: number
    }
    /** Солнце остаётся на одной стороне острова во время облёта. */
    sun: {
        /** Оттенок прямого света на освещённой стороне. */
        color: string
        /** Яркость солнца. Чем она выше, тем сильнее выделяются освещённые грани. */
        intensity: number
        /** Направление от центра к солнцу. X задаёт сторону, +Y — высоту, +Z — сторону входа. Важны пропорции координат. */
        position: PointData3D
        /** Включает падающие тени от дома, деревьев и других деталей острова. */
        castShadow: boolean
    }
    house: {
        /** Общий оттенок подсветки дома. Свечение самих стёкол задаёт материал «Свет» в GLB. */
        color: string
        /**
         * entrance — вход и дорожка, lantern — фонарь под крышей.
         * frontWindow и rearWindow — окна на фасаде и сзади, eastDormer и westDormer — окна на крыше.
         */
        lights: Record<string, {
            /** Положение лампы в координатах GLB. Увеличь Y, чтобы поднять её, или Z, чтобы сдвинуть к фасаду. */
            position: PointData3D
            /** Яркость этой лампы. При 0 подсветка выключена. */
            intensity: number
            /** Дальность света в единицах модели. Увеличь для более широкого пятна. При 0 дальность не ограничена. */
            range: number
            /** Радиус самой лампы в единицах модели. Увеличь, чтобы приглушить пересвет рядом с источником. */
            radius: number
        }>
    }
}

export interface IslandInstance {
    view: View3D<Model3D>
    center: PointData3D
    boundsRadius: number
}

const RADIANS_PER_DEGREE = Math.PI / 180

export const islandComposition = {
    createCamera(config: IslandCameraConfig): Camera3D {
        return new Camera3D({ fov: config.fovDegrees })
    },

    createIsland(
        manager: IScene3DManager,
        modelKey: string,
        camera: Camera3D,
        colors: ReadonlyMap<string, string>,
    ): IslandInstance {
        const ownedMaterials: BaseMaterial3D[] = []
        const view = manager.showModel(modelKey, {
            materials: (source) => {
                const baseColor = source.label && colors.get(source.label)
                if (!baseColor) return source

                const material = source.clone({ baseColor })
                ownedMaterials.push(material)
                return material
            },
            camera,
            light: false,
        })
        view.once('destroyed', () => {
            for (const material of ownedMaterials) material.destroy()
        })
        const bounds = view.root.getLocalBounds()
        const size = bounds.getSize()
        return {
            view,
            center: bounds.getCenter(),
            boundsRadius: Math.hypot(size.x, size.y, size.z) / 2,
        }
    },

    setupGlobalLighting(island: IslandInstance, lighting: Pick<IslandLightingConfig, 'hemisphere' | 'sun'>): void {
        const { view, center } = island
        view.environment = { ...lighting.hemisphere }
        const { color, intensity, position, castShadow } = lighting.sun
        // Остров и солнце неподвижны, поэтому достаточно рассчитать падающие тени один раз.
        const sun = new DirectionalLight({ color, intensity, castShadow, shadow: { update: 'manual' } })
        view.root.addChild(sun)
        sun.position.set(center.x + position.x, center.y + position.y, center.z + position.z)
        sun.lookAt(center)
    },

    addHouseLights(island: IslandInstance, house: IslandLightingConfig['house']): void {
        for (const [label, lamp] of Object.entries(house.lights)) {
            const { position, ...options } = lamp
            const light = new PointLight({ label, color: house.color, ...options })
            light.position.copyFrom(position)
            island.view.root.addChild(light)
        }
    },

    updateCamera(
        island: IslandInstance,
        config: IslandCameraConfig,
        elapsedSeconds: number,
        aspect: number,
        sceneryRadius = 0,
    ): void {
        const { center, boundsRadius, view } = island
        const { camera } = view
        const halfVerticalFov = config.fovDegrees * RADIANS_PER_DEGREE / 2
        const halfHorizontalFov = Math.atan(Math.tan(halfVerticalFov) * aspect)
        // Подбираем дистанцию по более узкой стороне кадра, чтобы учесть и портретные экраны.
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
        // Облака расширяют видимую область, но не влияют на размер острова в кадре.
        const visibleRadius = Math.max(boundsRadius * 1.1, sceneryRadius)
        camera.near = Math.max(distance - visibleRadius, 0.01)
        camera.far = distance + visibleRadius
    },
}
