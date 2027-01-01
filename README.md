# Unbind

First-person angle-clearing and movement training in the browser.

## Run it

Needs Node.js 20.9 or newer.

```bash
npm install
npm run build
npm start
```

Open http://localhost:3000. Use `npm run dev` while editing code; it is slower, so judge movement with the built version.

## Check it

```bash
npm test
npm run typecheck
```

## Layout

- `src/engine`: movement, shooting, and timing. No React or Three.js imports.
- `src/render`: draws the engine state with Three.js. `render/dock` builds River Dock, including its textures and lighting, in code.
- `src/audio`: generated sound effects.
- `src/hud`: crosshair, speed, and shot feedback.
- `src/content/maps`: map data.
- `src/stores`: settings, saved in the browser.

Movement values live in `src/engine/movement/config.ts`, weapons in `src/engine/weapons/weapons.ts`, and the River Dock layout and enemy positions in `src/content/maps/riverDock.ts`.

River Dock, its weapons, characters, textures and sounds are original. There are no third-party art files.
