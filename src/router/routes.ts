export const ROUTES = {
    MAIN_MENU: '/',
    GAME: '/game',
} as const

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES]
