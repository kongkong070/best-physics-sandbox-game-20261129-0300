# Gravity Yard — Physics Sandbox

[![Gravity Yard](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kongkong070/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kongkong070/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game that runs offline in a desktop browser from static
files. Build towers, bridges, domino runs and pyramids out of crates, planks,
balls, steel wheels and fragile glass — then knock them down with bombs,
grab-and-throw, or by flipping gravity upside down.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request, no library: the physics engine
(`game/src/physics.js`) is written from scratch — circles and oriented boxes,
SAT collision, impulse resolution with friction and restitution, stacking.

## Tools

| Tool | Key | What it does |
| --- | --- | --- |
| Ball | `1` / `B` | Bouncy rubber ball |
| Crate | `2` / `X` | Wooden crate, stacks well |
| Plank | `3` / `P` | Long wooden plank |
| Wheel | `4` / `W` | Heavy steel wheel, rolls and crushes |
| Glass | `5` / `G` | Fragile pane — shatters on hard impact |
| Grab | `6` / `V` | Pick bodies up and throw them |
| Bomb | `7` / `E` | Radial explosion |
| Erase | `8` / `Del` | Remove a body |

Presets build a tower, a plank bridge, a domino run or a crate pyramid in one
click. `Space` flips gravity, `C` clears the yard.

## The challenge

Press **▶ Challenge**: a gold-topped tower appears far from the green
**★ GOLD ZONE ★**. Knock the gold crates into the zone — each one that comes
to rest inside scores 100 points. Glass shatters, wheels crush, bombs scatter:
find the cheapest way to land both crates.

## Layout

- `game/index.html` — page, toolbar, HUD
- `game/style.css` — layout and toolbar styling
- `game/src/physics.js` — rigid-body engine (vectors, contacts, solver)
- `game/src/world.js` — materials, presets, challenge, explosions, particles
- `game/src/render.js` — canvas drawing: yard, materials, ghost preview
- `game/src/input.js` — mouse tools, keyboard shortcuts, grab spring
- `game/src/main.js` — fixed-step loop, HUD, demo scenes for screenshots
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 3 real renders of the game in Chrome

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
