# Carom

Carom is a neon, top-down paddle duel that runs entirely in the browser. Two paddles face each other across a dark field; a ball ricochets off the top and bottom walls and two fixed mid-field obstacles. Score by sending the ball behind your opponent. The signature mechanic is **spin**—hit the ball while your paddle is moving to curve its path.

## Play modes

- **SOLO**: Player one (left) versus the AI (right).
- **VERSUS**: Two local players share a keyboard.
- **HOW TO PLAY**: A quick guide to controls and the spin mechanic.

## Install dependencies

This project is a standard Node.js app. It uses `npm` and Vite.

```bash
npm ci
```

If you prefer `npm install`, run that after cloning; it will update `package-lock.json` if needed. The `npm ci` workflow is the one used by the deploy pipeline.

## Run in development

```bash
npm run dev
```

Vite starts a local dev server and serves the game. Open the printed URL in a Chromium-based browser.

## Build the static production site

```bash
npm run build
```

The complete static site is written to `dist/`, with `dist/index.html` as the entry point. You can preview it with:

```bash
npm run preview
```

Or serve `dist/` as the root of any static file server.

## Controls

Keyboard only.

### Menus / pause / match-over

- `↑` / `↓` or `W` / `S` — move selection
- `Enter` or `Space` — confirm
- `Esc` — go back

### In match

- Player one (left): `W` / `S` (or `↑` / `↓` in solo)
- Player two (right, versus only): `↑` / `↓`
- `Esc` or `P` — pause
- `M` — toggle audio mute

## Project structure

- `index.html` — entry HTML
- `src/` — TypeScript source
  - `game.ts` — state machine and main loop
  - `physics.ts` — fixed-timestep simulation, collisions, and spin
  - `renderer.ts` — Canvas 2D rendering
  - `input.ts` — keyboard input
  - `audio.ts` — synthesized Web Audio effects
  - `ai.ts` — right-paddle AI
  - `types.ts` — constants and shared types
  - `main.ts` — bootstrap
- `vite.config.ts` — Vite configuration
- `scripts/verify.mjs` — Playwright verification script that captures the proof screenshots and rally clip
- `proof/` — required proof artifacts (`title.png`, `gameplay.png`, `game-over.png`, `rally.mp4`)

## Technologies

- TypeScript
- Vite
- Canvas 2D
- Web Audio API
- Playwright (for build verification)

## Notes

- No backend, accounts, database, or network calls are required at runtime.
- No API keys or credentials are required to build, run, or play.
