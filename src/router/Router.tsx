import { MemoryRouter, Navigate, Route, Routes } from 'react-router'
import { GameScreen } from '@/screens/Game.screen'
import { MainMenuScreen } from '@/screens/MainMenu.screen'
import { ROUTES } from '@/router/routes'

export function Router() {
    return (
        <MemoryRouter initialEntries={[ROUTES.MAIN_MENU]}>
            <Routes>
                <Route path={ROUTES.MAIN_MENU} element={<MainMenuScreen />} />
                <Route path={ROUTES.GAME} element={<GameScreen />} />
                <Route path="*" element={<Navigate to={ROUTES.MAIN_MENU} replace />} />
            </Routes>
        </MemoryRouter>
    )
}
