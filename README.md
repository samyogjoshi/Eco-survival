# ECO SURVIVOR

First-person 3D climate-change survival game built with Vite + Three.js.

## Commands

```bash
npm install   # install dependencies
npm run dev   # start dev server at http://localhost:5173
npm run build # production build to ./dist
npm run preview # preview production build locally
```

## Deploy to Netlify

1. Push this repo to GitHub/GitLab/Bitbucket
2. In Netlify: **New site → Import from Git**
3. Build command: `npm run build`
4. Publish directory: `dist`
4. Node version: 20 (configured in `netlify.toml`)
5. Deploy — works instantly with `base: './'`

## Controls

**Desktop**
- `WASD` — Move
- `Mouse` — Look (pointer lock)
- `E` — Interact
- `Q` / Left Click — Use Water Bucket
- `Esc` — Pause

**Mobile**
- Left joystick — Move
- Right side — Look
- On-screen buttons — Interact, Pause, Water Bucket

## Game Loop

`MENU → PLAYING ⇄ PAUSED → GAME_OVER → (RESTART → PLAYING | MENU)`

- Pause on tab blur / visibility change
- Restart fully resets all systems without page reload
- Target: 60 fps on mid-range mobile

## Architecture

```
src/
├── main.js          # Game loop, state machine, module integration
├── style.css        # All styles (mobile-first, safe-area aware)
└── ui/
    ├── controls.js  # Desktop + mobile input (PointerLock, virtual joystick)
    └── menu.js      # Accessible menu screens (Promise-based)
```

Teammate modules (not in this repo):
- `core/scene.js` — Three.js scene, camera, renderer
- `core/world.js` — Terrain, colliders, interactables
- `core/player.js` — Player controller, health, death
- `systems/interaction.js` — Interact, bucket mechanics
- `systems/fire.js` — Fire spread, extinguishing
- `systems/environment.js` — Temperature, weather
- `ui/hud.js` — Health, temperature, stats display