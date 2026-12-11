import { useEffect, useRef, useState, type RefObject } from 'react'
import { Game, type IGameConfig } from '@/engine/Game.ts'

export interface UseGameOptions {
    stageRef: RefObject<HTMLElement | null>
    canvasRef: RefObject<HTMLCanvasElement | null>
    config: IGameConfig
    onReady?: (game: Game, signal: AbortSignal) => Promise<void> | void
}

export interface UseGameResult {
    gameRef: RefObject<Game | null>
    isReady: boolean
    progress: number
    error: Error | null
}

export function useGame({
                            stageRef,
                            canvasRef,
                            config,
                            onReady,
                        }: UseGameOptions): UseGameResult {
    const gameRef = useRef<Game | null>(null)
    const lifecyclePromiseRef = useRef<Promise<void>>(Promise.resolve())

    const [isReady, setIsReady] = useState(false)
    const [progress, setProgress] = useState(0)
    const [error, setError] = useState<Error | null>(null)

    const onReadyRef = useRef(onReady)
    onReadyRef.current = onReady

    const configRef = useRef(config)
    configRef.current = config

    useEffect(() => {
        let isDisposed = false
        let resizeObserver: ResizeObserver | null = null
        const abortController = new AbortController()
        const signal = abortController.signal

        setProgress(0)

        const initGame = async () => {
            const canvas = canvasRef.current
            const stage = stageRef.current

            if (!canvas || !stage || isDisposed || signal.aborted) {
                return
            }

            const game = new Game()

            try {
                await game.init({
                    container: stage,
                    canvas,
                    config: configRef.current,
                    signal,
                    onProgress: (p) => {
                        if (!isDisposed && !signal.aborted) {
                            setProgress(p)
                        }
                    },
                })
            } catch (err) {
                if (!isDisposed && !signal.aborted) {
                    const initError = err instanceof Error ? err : new Error(String(err))
                    setError(initError)
                    console.error('[useGame] Failed to initialize Game:', initError)
                }
                game.destroy()
                return
            }

            if (isDisposed || signal.aborted) {
                game.destroy()
                return
            }

            gameRef.current = game

            if (onReadyRef.current) {
                try {
                    await onReadyRef.current(game, signal)
                } catch (err) {
                    if (!signal.aborted && !isDisposed) {
                        const onReadyError = err instanceof Error ? err : new Error(String(err))
                        setError(onReadyError)
                        console.error('[useGame] Error in onReady callback:', onReadyError)
                    }
                    game.destroy()
                    gameRef.current = null
                    return
                }
            }

            if (isDisposed || signal.aborted) {
                game.destroy()
                gameRef.current = null
                return
            }

            setIsReady(true)

            resizeObserver = new ResizeObserver((entries) => {
                const entry = entries[0]
                if (!entry || isDisposed || signal.aborted || !game.app?.renderer) {
                    return
                }

                const width = Math.max(Math.floor(entry.contentRect.width), 1)
                const height = Math.max(Math.floor(entry.contentRect.height), 1)

                game.resize(width, height)
            })

            resizeObserver.observe(stage)
        }

        lifecyclePromiseRef.current = lifecyclePromiseRef.current.then(initGame)

        return () => {
            isDisposed = true
            abortController.abort()

            if (resizeObserver) {
                resizeObserver.disconnect()
                resizeObserver = null
            }

            lifecyclePromiseRef.current = lifecyclePromiseRef.current.then(async () => {
                const currentGame = gameRef.current
                if (currentGame) {
                    currentGame.destroy()
                    gameRef.current = null
                }
                setIsReady(false)
            })
        }
    }, [canvasRef, stageRef])

    return {
        gameRef,
        isReady,
        progress,
        error,
    }
}
