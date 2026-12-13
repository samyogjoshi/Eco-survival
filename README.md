# ECO SURVIVOR

First-person 3D climate-change survival game built with Vite + Three.js.
# 🌱 Eco Survivale

**Developed by Team SPVA**

## 🎮 About the Game

**Eco Survivale** is an educational environmental awareness game designed to help young people understand how their actions can affect nature and the environment.

In the game, players can explore a natural 3D world and perform different activities such as **cutting trees, starting campfires, and interacting with the environment**. These actions are not without consequences.

For example, if a player leaves a campfire unattended, it can contribute to **air pollution and other environmental problems**. Cutting trees can also have negative effects on the surrounding environment.

The main purpose of the game is to let players **experience the consequences of their actions** and understand the importance of making responsible choices.

## 🎯 Our Goal

The goal of **Eco Survivale** is to:

- 🌲 Increase environmental awareness among young people.
- 🌍 Show how human activities can affect nature.
- 🔥 Demonstrate the consequences of irresponsible actions.
- 🧠 Encourage players to think about the results of their decisions.
- ♻️ Promote responsible and environmentally friendly behavior.
- 🎮 Make environmental education more interactive and engaging.

## 🌎 Game Features

### 🌲 Tree Cutting
Players can cut trees in the game, allowing them to understand how actions such as deforestation can affect the environment.

### 🔥 Campfire System
Players can create campfires. If a campfire is left unattended, it can cause environmental consequences such as **air pollution**.

### 🌫️ Environmental Consequences
The game shows how different player actions can negatively affect the environment, helping players understand the connection between actions and consequences.

### 🌳 Interactive Environment
Players can explore a 3D natural world and interact with different elements of the environment.

### 🎮 Learn Through Gameplay
Instead of simply reading about environmental problems, players learn by **doing, experiencing, and observing the consequences** of their actions.

## 💡 Why Eco Survivale?

Environmental problems are often taught through books and classrooms. While this is important, **Eco Survivale** aims to make environmental education more engaging by allowing players to experience these concepts directly.

The game is based on a simple idea:

> **Every action has a consequence.**

A small decision in the game can affect the environment, just as our actions in real life can affect nature.

Through this experience, we hope young people become more aware of their responsibility toward the environment.

## 👥 Team SPVA

| Member | Contribution |
|---|---|
| **Pranash** | Mobile Integration & Development |
| **Samyog** | Environment & UI |
| **Aawaran** | Gameplay & Development |
| **Beibhav** | World Design & 3D |

## 🛠️ Team Contributions

**Pranash** worked on mobile integration and development, helping make the game suitable for mobile interaction.

**Samyog** worked on the environment and user interface, creating the visual environment and UI elements.

**Aawaran** focused on gameplay and development, implementing the gameplay systems and mechanics.

**Beibhav** worked on the 3D world and world design, creating the game's interactive natural environment.

## 🌱 Our Message

**Eco Survivale** is more than just a game. It is an interactive way to understand how our choices can affect the world around us.

We want players to think about their actions, understand their consequences, and become more responsible toward nature.

### 🌍 Think Before You Act.
### 🌱 Every Action Has an Impact.

**Team SPVA**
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
