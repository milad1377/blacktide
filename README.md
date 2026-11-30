# Blacktide — Captain's Gambit

A pirate ship game. Sail your ship across the open sea, fire cannons along the arc, sink the enemy and haul the cargo.

## Play

Open `game/index.html` in a browser — no build step, no server needed. The game is a single-page Canvas 2D game with WebAudio sound.

## How it plays

- **Sail** your pirate ship through rolling seas
- **Fire cannons** along the firing arc at enemy ships
- **Sink the enemy** and **haul cargo** to win

## Files

- `game/index.html` — the game page (Canvas, loads `src/main.js`)
- `game/src/main.js` — game loop and entry point
- `game/src/sea.js` — the sea and waves
- `game/src/ships.js` — ship movement and rendering
- `game/src/combat.js` — cannon fire and hits
- `game/src/hud.js` — heads-up display
- `game/src/sound.js` — WebAudio sound effects
- `main.ts` — the make.fun hand-in program (Node 22, stdlib only): copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library (unchanged from the kit)

## Screenshots

See `screenshots/` in the [make.fun entry](https://make.fun/) (title screen, sailing, combat, treasure).

## License

MIT — see `LICENSE`.
