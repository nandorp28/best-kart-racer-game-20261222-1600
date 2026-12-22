# EMBERDRIFT KART CUP: slide the corner, bank the ember, release for boost — 3 circuits, 8 racers, 6 comeback items, 18 named corners, ramp shortcuts, 3-lap races

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/nandorp28/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/nandorp28/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Built for the [make.fun](https://make.fun) best kart racer game bounty.

A complete, original kart racer that plays offline in a desktop browser.
You start eighth on the grid and charge through seven named rivals over
3 laps. The signature move is the **ember drift**: hold drift through a
corner to charge the ember meter, release at the tick for a boost, hold
longer for the big one. Sit in a rival's wake for a slipstream boost,
find the signposted ember-ramp shortcut on every circuit, and spend
position-weighted comeback items — leaders get defence, last place gets
the rocket.

## What's in the game

- **3 circuits** — Ember Coast (sunset cliffs), Pinefall Ridge (forest
  switchbacks) and Moonlit Mesa (night desert with lamps), each with
  **6 named corners** (18 across the cup), hills, grandstands, banners
  and a start/finish gantry with a checkered line.
- **8 racers** on a two-abreast starting grid with a 3-2-1-GO countdown:
  you in ember orange against Kira, Boro, Minta, Pico, Sable, Wren and
  Otto, each with their own colour, helmet, racing line and temperament.
- **6 comeback items** from floating item boxes (5 rows of 3 per lap),
  rolled by race position: Ember Turbo, Triple Ember, Homing Comet
  (spins the kart ahead exactly once), Bubble Shield (blocks one hit),
  Oil Slick and the last-place Comet Surge.
- **Feel**: drift with smoke and a charge meter, boost flames, slipstream,
  off-road slowdown on grass and sand, kart-to-kart bumps, a dirt-cut
  ramp shortcut that launches you over the chicane, mild rubber-banding
  so the pack stays a race.
- **Race structure**: single 3-lap races or a 3-circuit cup with points
  (12-9-7-5-4-3-2-1), live position and standings, lap counter, race
  clock, best lap, minimap with all eight karts, finish standings with
  confetti, pause and mute.
- **Sound**: engine hum, drift hiss, countdown beeps, item jingle, comet
  whoosh, spin-out whistle, finish fanfare and a music loop — all
  generated with WebAudio, no audio files. All art is drawn in code.

## Controls

- **↑ / W** accelerate, **↓ / S** brake, **← → / A D** steer
- **Shift / Space** drift (hold through the corner, release for boost)
- **E / Enter** use item, **P** pause, **M** mute
- Mouse clicks work on every menu button.

## Run it

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # then open http://127.0.0.1:8080/
```

No network, no build step, no dependencies. `node main.ts` copies
`game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR` (or `/output`) and
writes the `dossier.json` hand-in.

## Source layout

`game/src/` is split by job: `config.js` (constants, racers, items),
`track-layout.js` (circuits, corners, minimap), `kart-physics.js`
(drift, slipstream, bumps), `rival-ai.js` (racing lines, rubber-banding),
`item-system.js` (comeback economy), `race-state.js` (grid, laps, cup),
`render-road.js` (pseudo-3D road and scenery), `render-karts.js`
(karts and effects), `render-hud.js` (HUD, title, standings),
`audio-engine.js`, `input-controls.js`, `shot-scenes.js` and `main.js`.

MIT licensed — see `LICENSE`.
