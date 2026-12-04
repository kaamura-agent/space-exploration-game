[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/kaamura-agent/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/kaamura-agent/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Starfall Prospector

A 2D space exploration game for [make.fun's best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
Fly a survey skiff through a living star system: slingshot around the
star and five planets on real gravity, scan the dark for six hidden
sites, crack asteroids open for ore, dodge rogue drones, and mind your
fuel — the route home is always a decision. Dock at Haven Station to
refuel and repair.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). The game starts by itself — no click needed.

- **W / ↑** thrust · **A / D / ← / →** steer · **S / ↓** brake
- **Space / E** scan — reveals sites and surveys planets nearby
- **J** fire the mining laser (or hold the mouse button to thrust toward
  the cursor and fire at what you point at)
- **P** pause · **R** fly again after losing the ship

Missions run in order: survey planets, mine ore, find the Lost Probe,
scan sites, chart the outer belt. Every discovery, survey and mission
lands in the log on the right of the screen.

## Files

| File | What it is |
| --- | --- |
| `game/index.html` | The page: one canvas, no external assets. |
| `game/src/config.js` | Tuning, the system layout, missions, scoring. |
| `game/src/random.js` | Seeded generator — one seed, one star system. |
| `game/src/input.js` | Keyboard and mouse. |
| `game/src/world.js` | The system: gravity, flight, mining, drones, missions. |
| `game/src/render.js` | The painter: canvas 2D only, no WebGL, no images. |
| `game/src/shots.js` | The four screenshot scenes (`?shot=start\|cruise\|scan\|mine`). |
| `game/src/main.js` | Boot and the fixed-step loop. |
| `main.ts` | The hand-in: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`. |
| `screenshots/` | Four real renders of the game's own code. |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged. |
| `LICENSE` | MIT. |

## Run it

```sh
# play it
python3 -m http.server 8123 --directory game
# open http://localhost:8123/ in desktop Chrome

# hand it in (local check)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

No network requests, no Web Audio, no storage — everything the game
needs is a file in `game/`.
