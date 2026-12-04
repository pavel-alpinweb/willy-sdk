import { useEffect, useRef } from 'react'

export function useKeyDown(
    key: string,
    handler: (event: KeyboardEvent) => void,
): void {
    const handlerRef = useRef(handler)
    handlerRef.current = handler

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === key) {
                handlerRef.current(event)
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [key])
}
