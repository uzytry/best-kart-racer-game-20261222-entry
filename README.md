# Turbo Tumble Kart GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/uzytry/best-kart-racer-game-20261222-entry/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/uzytry/best-kart-racer-game-20261222-entry/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

A complete, original 8-kart pseudo-3D racer that runs offline in a desktop
browser from plain static files — no engine, no image or audio assets, no
network. You are **Pip**, starting 8th on the grid against Zola, Bram, Mika,
Noor, Felix, Runa and Otto. Three laps, item boxes, drift boosts, a dirt
shortcut inside the hairpin, and one very rude homing bee stand between you
and the top step of the podium. Every pixel — road, karts, grandstand,
balloons, cacti — is drawn in code on a 2D canvas, and every sound is
synthesized with WebAudio.

![Mid-pack on lap 2: item boxes ahead, Homing Bee ready, shield up](screenshots/1-race.jpg)
![The grid under the countdown lights — you start 8th](screenshots/2-grid.jpg)
![Final lap at Sunset Canyon, super drift charged](screenshots/3-drift.jpg)
![Champion: the podium and full classification](screenshots/4-finish.jpg)

## How to play

| Input | Action |
|---|---|
| `W` / `↑` | Drive |
| `S` / `↓` | Brake / reverse |
| `A` / `D` or `←` / `→` | Steer (centrifugal force pushes you wide — take the racing line) |
| `SHIFT` + steer | Drift: hold to charge, release for a mini-turbo (longer hold = super boost) |
| `SPACE` or mouse click | Use the held item |
| Hold mouse + move | Steer toward the pointer |
| `1` / `2` | Pick circuit on the menu |
| `R` / `M` | Restart race / back to menu |

## The race

- **Two circuits.** *Sunny Bay GP* — sea breeze, palms, a grandstand and
  balloons. *Sunset Canyon* — red rock, cacti and tighter switchbacks. Both
  have S-curves, hill climbs, boost pads, coin arcs and a **dirt shortcut**
  inside the hairpin: cut it and the off-road slow-down does not apply.
- **Eight karts, seven rivals.** Each AI has its own pace and favourite
  racing line, brakes for corners, swerves for item boxes, dodges oil and
  the kart ahead, and rubber-bands gently so the pack stays a race.
- **Items that create comebacks.** Drive through a `?` box: 🌶 Chili Boost,
  🫧 Bubble Shield (blocks exactly one hit), 🐝 Homing Bee (stings the kart
  ahead — they spin exactly once), 🛢 Oil Slick (dropped behind you), and
  ⭐ Golden Star (fast and untouchable). The further back you are, the
  stronger the draw.
- **Full race structure.** Title menu with a live demo race behind it,
  countdown lights on the grid, lap counter with final-lap bell, live
  position and standings tower, minimap with every kart, speedometer,
  drift meter, coin counter, finish banner and a confetti podium with the
  full classification.
- **Feel.** Drift smoke and charged-release boosts, boost flames and speed
  lines, kart tilt and bounce, off-road rumble slow-down, synthesized engine
  that follows your speed, countdown beeps and a finish fanfare.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html` in
desktop Chrome. No build step, no dependencies, no network requests.

## Layout

- `game/index.html` — the page (canvas + hint bar)
- `game/src/config.js` — racers, item table, circuits, constants
- `game/src/track.js` — circuit builder: segments, scenery, item rows, shortcut, minimap
- `game/src/race.js` — simulation: AI, items, drift, laps, ranking
- `game/src/render.js` — pseudo-3D renderer: road, sky, scenery, karts
- `game/src/hud.js` — HUD, menu, countdown, podium
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/main.js` — game shell and deterministic `?shot=` screenshot scenes
- `main.ts` — make.fun hand-in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game (`shots.json` lists the scenes)

MIT licensed. Original names, art, items and circuits throughout.
