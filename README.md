# Willy SDK

Build HTML5 browser games with TypeScript, PixiJS and React. Start with the included game, then customize its scenes, robot, inventory and interface.

[Willy SDK on itch.io](https://alpinweb.itch.io/willy-sdk) | [Source on GitHub](https://github.com/pavel-alpinweb/willy-sdk)

## Quick start

Use Node.js 22.13+ from the 22.x line or Node.js 24 LTS, with npm. Extract the source ZIP and open a terminal in the folder containing `package.json`, or clone the repository first.

```sh
git clone https://github.com/pavel-alpinweb/willy-sdk.git
cd willy-sdk
```

Install dependencies and start the game.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite (usually [localhost:5173](http://localhost:5173)). For a first change, edit `player.speed` in [gameplay.json](src/configs/gameplay.json), reload the game and try moving the robot.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Check TypeScript and build the game in `dist/` |
| `npm run preview` | Serve the latest production build locally |
| `npm run storybook` | Explore UI components and design tokens at [localhost:6006](http://localhost:6006) |
| `npm run build-storybook` | Export Storybook to `storybook-static/` |
| `npm run lint` | Check the code with ESLint |

## SDK modules

| Source | What you can change |
| --- | --- |
| [Engine](src/engine) | Game loop, camera, collisions, lighting, particles, audio and Tiled maps |
| [Scenes](src/scenes) and [compositions](src/compositions) | Menu, world, player, item drops and inventory behavior |
| [Screens](src/screens), [UI components](src/ui-components) and [styles](src/styles) | React screens, HUD, dialogs and SCSS theme |
| [Stores](src/store) | Player, inventory and daylight state shared with the UI |
| [Configs](src/configs) and [assets](src/static) | Gameplay settings, English and Russian text, models, sounds and maps |

## Tech stack

- **Game** - PixiJS, @pixi/3d, Matter.js, DragonBones, GSAP and Howler.js
- **Interface** - React, React Router, Zustand, Immer, i18next and Sass
- **Tooling** - TypeScript, Vite, Storybook, ESLint, Vitest and Playwright

## Build for itch.io

Run `npm run build`, then check the game with `npm run preview`. Zip the contents of `dist/` with `index.html` at the archive root.

## License

The SDK source code is available under the [MIT License](LICENSE). The floating island model and robot design are CC0. See [asset licenses](ASSETS_LICENSE.md) and [third-party notices](THIRD_PARTY_NOTICES.md) before redistributing the demo.

## Authors

- [Pavel Bezdornov](https://alpinweb.com)
- [Mark Bezdornov](https://www.linkedin.com/in/mark-bezdornov-50482b226/)
