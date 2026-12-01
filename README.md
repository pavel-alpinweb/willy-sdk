
# Willy SDK

Willy SDK is a modern, modular starter toolkit designed for building browser-based HTML5 games for platforms like itch.io, Yandex Games, and Playgama.

It combines a high-performance 2D rendering pipeline with reactive UI screens, skeletal animation runtime support, and isolated in-memory routing.

---

## Tech Stack

- **Renderer:** [PixiJS 8](https://pixijs.com/) (WebGL 2D rendering engine)
- **Skeletal Animations:** [pixi-dragonbones-runtime](https://github.com/h1ve2/pixi-dragonbones-runtime) (DragonBones 5.5+ runtime for PixiJS v8)
- **UI & Screens:** [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **State Management:** [Zustand](https://github.com/pmndrs/zustand) (Vanilla) + [Immer](https://immerjs.github.io/immer/) (logic decoupled from React)
- **Navigation:** [React Router](https://reactrouter.com/) using `MemoryRouter` (URL and hash isolation for iframe hosting)
- **Localization:** [i18next](https://www.i18next.com/) + [react-i18next](https://react.i18next.com/)
- **Styles:** [SCSS](https://sass-lang.com/) with BEM methodology
- **Build Tool:** [Vite](https://vite.dev/)

---

## Project Structure

- `src/`
    - `assets/` — Processed asset files
    - `compositions/` — Game logic and entities (`Player.composition.ts`)
    - `configs/` — Game configurations and dictionaries (`localization.json`)
    - `localization/` — i18next instance and dictionary parsers (`i18n.ts`)
    - `router/` — Declarative `MemoryRouter` and route constants
    - `screens/` — React game screens (`MainMenu`, `Game`) and co-located SCSS
    - `static/` — Static public assets (`animations/worker/*`, icons, favicons)
    - `store/` — Reactive Vanilla Zustand stores (`player.store.ts`)
    - `utils/` — Helper utilities (localization helpers, etc.)
    - `App.tsx` — Root application component and router entry point
    - `index.scss` — Global reset, layout, and base styles
    - `main.tsx` — Application entry point
- `index.html` — HTML shell
- `package.json` — Project dependencies and scripts
- `tsconfig.json` — TypeScript configuration
- `vite.config.ts` — Vite configuration (`base: './'`, `publicDir: 'src/static'`)

---

## Available Scripts

In the project directory, you can run:

### `npm run dev`
Runs the development server with Hot Module Replacement (HMR).
Open the printed local URL (e.g., `http://localhost:5173`) in your browser.

### `npm run build`
Type-checks with TypeScript (`tsc -b`) and bundles the application for production using Vite into the `dist/` directory with relative paths.

### `npm run preview`
Locally previews the production build generated in `dist/`.

### `npm run lint`
Runs ESLint across the codebase to ensure code quality and style standards.
