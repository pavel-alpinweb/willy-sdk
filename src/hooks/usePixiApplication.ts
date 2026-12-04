import { useEffect, useRef, type RefObject } from 'react'
import { Application, type ApplicationOptions } from 'pixi.js'

export interface PixiSessionDisposer {
    dispose: () => void | Promise<void>
}

export interface UsePixiApplicationOptions<TSession extends PixiSessionDisposer = PixiSessionDisposer> {
    stageRef: RefObject<HTMLElement | null>
    canvasRef: RefObject<HTMLCanvasElement | null>
    onReady: (
        app: Application,
        signal: AbortSignal,
    ) => Promise<TSession | null | undefined> | TSession | null | undefined
    onResize?: (app: Application, width: number, height: number, session: TSession | null) => void
    options?: Partial<ApplicationOptions>
}

export interface UsePixiApplicationResult<TSession extends PixiSessionDisposer = PixiSessionDisposer> {
    appRef: RefObject<Application | null>
    sessionRef: RefObject<TSession | null>
}

export function usePixiApplication<TSession extends PixiSessionDisposer = PixiSessionDisposer>({
                                                                                                   stageRef,
                                                                                                   canvasRef,
                                                                                                   onReady,
                                                                                                   onResize,
                                                                                                   options,
                                                                                               }: UsePixiApplicationOptions<TSession>): UsePixiApplicationResult<TSession> {
    const appRef = useRef<Application | null>(null)
    const sessionRef = useRef<TSession | null>(null)
    const lifecyclePromiseRef = useRef<Promise<void>>(Promise.resolve())

    // Храним актуальные ссылки на callbacks и options для исключения перезапуска эффекта
    const onReadyRef = useRef(onReady)
    onReadyRef.current = onReady

    const onResizeRef = useRef(onResize)
    onResizeRef.current = onResize

    const optionsRef = useRef(options)
    optionsRef.current = options

    useEffect(() => {
        let isDisposed = false
        let resizeObserver: ResizeObserver | null = null
        const abortController = new AbortController()
        const signal = abortController.signal

        const initPixi = async () => {
            const canvas = canvasRef.current
            const stage = stageRef.current

            if (!canvas || !stage || isDisposed || signal.aborted) {
                return
            }

            const initialWidth = Math.max(stage.clientWidth || window.innerWidth, 1)
            const initialHeight = Math.max(stage.clientHeight || window.innerHeight, 1)

            const app = new Application()

            try {
                await app.init({
                    canvas,
                    width: initialWidth,
                    height: initialHeight,
                    background: 0x18212f,
                    preference: 'webgl',
                    antialias: true,
                    autoDensity: true,
                    resolution: window.devicePixelRatio || 1,
                    ...optionsRef.current,
                })
            } catch (error) {
                if (!isDisposed && !signal.aborted) {
                    console.error('[usePixiApplication] Failed to initialize PixiJS application:', error)
                }
                return
            }

            if (isDisposed || signal.aborted) {
                app.destroy({ removeView: false }, { children: true })
                return
            }

            appRef.current = app

            let session: TSession | null = null
            try {
                const result = await onReadyRef.current(app, signal)
                session = result ?? null
            } catch (error) {
                if (!signal.aborted && !isDisposed) {
                    console.error('[usePixiApplication] Error in onReady callback:', error)
                }
            }

            if (isDisposed || signal.aborted) {
                if (session && typeof session.dispose === 'function') {
                    try {
                        await session.dispose()
                    } catch (disposeError) {
                        console.error('[usePixiApplication] Error disposing session after abort:', disposeError)
                    }
                }
                app.destroy({ removeView: false }, { children: true })
                appRef.current = null
                return
            }

            sessionRef.current = session

            resizeObserver = new ResizeObserver((entries) => {
                const entry = entries[0]
                if (!entry || isDisposed || signal.aborted || !app.renderer) {
                    return
                }

                const width = Math.max(Math.floor(entry.contentRect.width), 1)
                const height = Math.max(Math.floor(entry.contentRect.height), 1)

                app.renderer.resize(width, height)

                if (onResizeRef.current) {
                    onResizeRef.current(app, width, height, sessionRef.current)
                }
            })

            resizeObserver.observe(stage)
        }

        lifecyclePromiseRef.current = lifecyclePromiseRef.current.then(initPixi)

        return () => {
            isDisposed = true
            abortController.abort()

            if (resizeObserver) {
                resizeObserver.disconnect()
                resizeObserver = null
            }

            lifecyclePromiseRef.current = lifecyclePromiseRef.current.then(async () => {
                const currentSession = sessionRef.current
                if (currentSession && typeof currentSession.dispose === 'function') {
                    try {
                        await currentSession.dispose()
                    } catch (error) {
                        console.error('[usePixiApplication] Error during session disposal:', error)
                    }
                }
                sessionRef.current = null

                const currentApp = appRef.current
                if (currentApp) {
                    currentApp.destroy({ removeView: false }, { children: true })
                    appRef.current = null
                }
            })
        }
    }, [canvasRef, stageRef])

    return {
        appRef,
        sessionRef,
    }
}
