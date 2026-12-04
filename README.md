[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/taufik52/starlight-prospector/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/taufik52/starlight-prospector/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# STARLIGHT PROSPECTOR

You are the pilot of the survey ship **Kestrel**, alone in the Helios system
with a full tank, a six-minute mission clock, and three Guild contracts to
fill. Chart six worlds, a derelict station and one signal that answers back.
Scan first, dock to harvest, watch the fuel gauge, and do not drift into the
corona of Helios Prime.

An entry for the [make.fun best-space-exploration-game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200):
a complete space exploration game in one screen, offline, no network
requests, plain Canvas 2D + synthesized WebAudio sound. No libraries vendored.

## How to play

| Control | Action |
|---|---|
| WASD / arrows | Thrust (Newtonian drift — plan your burns) |
| Space or click | Scan the neighbourhood (names what is near) |
| E | Dock / undock (harvest while docked) |
| F | Buy fuel at the Meridian station (10 cr for 25 fuel) |
| R | Call a rescue tow when out of fuel (40 cr) |
| P or Esc | Pause |
| M | Mute |
| Enter | Launch / fly again |

- **Fuel** burns while you thrust. Scoop it free at the gas giant Zephyrus,
  or buy it at the Meridian station.
- **Hull** takes damage from asteroid scrapes and the star's corona. Dock at
  Meridian to repair.
- **Contracts** complete the moment your cargo holds what they ask for.
  Finish all three before the mission clock runs out.
- **The Shimmer** pays a bonus to the first scan that finds it.

## The system

| Body | What is there |
|---|---|
| Helios Prime | The star. Its corona burns hull — keep clear. |
| Ferrum | Ferrite ore, 6 units |
| Glacies | Cryo-ice, 5 units |
| Verdania | Xenocrystals, 4 units |
| Zephyrus | Gas giant — free fuel scoop |
| Cinder | Magma shards, 3 units |
| Aurelia | Aurum, 3 units |
| SS Meridian | Derelict station — the Ancient Relic, fuel, repairs |
| The Shimmer | An anomaly that answers a scan with +50 cr |
| The belt | 26 asteroids, each holding 1 Ferrite — and a dent |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand it in (what the grader runs):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots live in `screenshots/` — one staged frame per scene, played
forward by the game's own autopilot (`game/src/shots.js`):

1. `1-start.jpg` — the title card
2. `2-cruise.jpg` — mid-flight, scanning near a world
3. `3-harvest.jpg` — docked and harvesting
4. `4-complete.jpg` — the mission-complete card

## Layout

- `game/index.html` — the page, one canvas
- `game/src/config.js` — every number that shapes the game
- `game/src/random.js` — the seeded generator (one seed, one system)
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — the simulation: thrust, fuel, scan, dock, contracts
- `game/src/render.js` — all canvas drawing, HUD, log and minimap
- `game/src/audio.js` — synthesized WebAudio effects, no audio files
- `game/src/shots.js` — the autopilot that stages the screenshots
- `game/src/main.js` — the loop, play mode and screenshot mode
- `main.ts` — the hand-in program (copies game/ + screenshots/, writes the dossier)
- `vendor/makefun-game.ts` — the kit's library, unchanged
