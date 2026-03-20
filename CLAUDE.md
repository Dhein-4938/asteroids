# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**VoidSweep** — a fully-featured browser-based roguelike campaign game built on an Asteroids chassis. Vanilla HTML/CSS/JavaScript + Canvas API. No frameworks, no build tools — open `index.html` and play.

Players navigate a 40-node procedural sector map as a licensed debris-removal contractor for VoidSweep Inc., uncovering a corporate conspiracy across 8+ lore transmissions while clearing asteroid fields for increasingly lucrative contracts.

## Running the game

No build step. Just open `index.html` in a browser:
```bash
# Quick local server (required for ES module imports)
python3 -m http.server 8000
# Then open http://localhost:8000
```

## Architecture

**Entry point:** `src/main.js` — state machine, canvas, audio context, and `requestAnimationFrame` loop.

**Game loop pattern:**
```
requestAnimationFrame(loop)
  update(dt) → state machine dispatch → updatePlaying/updateMap/updateShop/…
  draw()     → drawWorld() + drawHUD() (always via the active phase handler)
```

`dt = (timestamp - lastTimestamp) / 16.67` — normalizes to 60fps for frame-rate-independent movement.

**Pure logic layer (`src/engine.js`):**
- `createGameState()` — fresh gs factory
- `stepGame(gs, dt, input, audio)` — one game frame; returns `'level_clear'` | `'quarantine_fail'` | null
- `startLevel(gs, audio)` — spawn asteroids, reset per-level state
- `applyNodeTypeSetup(gs, nodeType)` — apply quarantine timer, ghost flicker, derelict hulks
- `serializeGS(gs)` / `deserializeGS(raw)` — campaign save/restore (Maps→arrays, Sets→arrays)
- `deepCloneGS(gs)` — headless simulator snapshot

**Key modules (23 source files):**
- `constants.js` — all tunable values; tweak here first
- `engine.js` — pure game logic (zero DOM/canvas/audio)
- `lore.js` — clearance system (C0–C4), transmission log, run counter
- `achievements.js` — 15 achievements, toast queue (`enqueueToast` for non-achievement toasts)
- `mapgen.js` — procedural 40-node grid generation
- `rng.js` — seeded RNG for reproducible runs
- `events.js` — event emitter (`emit` / `on`)
- `storage.js` — localStorage abstraction (browser + Node.js compatible)
- `audio.js` — Web Audio API synth (no audio files)
- `scores.js` / `daily.js` — high score and daily challenge persistence

**Entity classes:** `ship.js`, `asteroid.js`, `bullet.js`, `particle.js`, `ufo.js`, `hulk.js`, `resource.js`

**Screen modules (`src/screens/`):**
`hud.js`, `title.js`, `map.js`, `shop.js`, `debrief.js`, `contract.js`, `waystation.js`,
`pause.js`, `gameover.js`, `runSummary.js`, `transmission.js`, `driftBazaar.js`,
`blackHole.js`, `hqFinale.js`, `career.js`, `onboarding.js`

**Simulation harness:** `src/simulator.js` + `scripts/simulate.js` (Node.js headless runner)

## State machine phases

`title` → `onboarding` → `title` → `playing` ↔ `paused` → `dead` → `debrief` →
`contract` → `shop` → `map` → `waystation` / `black_hole` / `drift_bazaar` →
`transmission` → `run_summary` → `gameover` / `hq_finale`

## Currencies

| Currency   | Icon | Earn via           | Spend at              |
|------------|------|--------------------|-----------------------|
| Credits    | ₩    | Asteroid yield     | Shop, Waystation      |
| Nav Tokens | ◇    | Beacon nodes       | Black hole STP jump   |
| Scrip      | ▪    | Black market nodes | Drift Bazaar          |
| Fuel Chips | —    | Reserved Phase C   | Not yet implemented   |

Fuel Chips are hidden from Phase A UI (`hud.js`, `waystation.js`) but kept in `gs.currencies.fuelChips` for save-format compatibility.

## Campaign save format

Saves are written to `localStorage['voidweep_campaign_save']` as JSON. Key non-serializable types are flattened: `Map` → `[[key, val], …]`, `Set` → `[…items]`. Schema version is `1`. See `serializeGS` / `deserializeGS` in `engine.js`.

## localStorage keys

| Key | Purpose |
|-----|---------|
| `voidweep_campaign_save` | Active campaign save (cleared on run end) |
| `voidweep_onboarded` | First-run onboarding flag |
| `voidsweep_lifetime_contracts` | Persistent run counter for clearance promotion |
| `asteroids_clearance` | Current clearance tier (0–4) |
| `asteroids_achievements` | Unlocked achievement IDs |
| `voidsweep_transmission_seen` | Seen transmission IDs |
| `voidsweep_cleared_nodes` | Persistently cleared node IDs |
| `voidsweep_run_number` | Run counter for fog-of-war seeding |
| `asteroids_highscores` | Top-5 scores |

## Roadmap

- **Phase A (shipped):** Campaign save/resume, clearance fix, fuel chip cleanup, map tooltips + edge degradation, onboarding modal, GitHub Pages deploy
- **Phase B:** New Game+, run summary URL hash, additional transmissions (requires design doc first)
- **Phase C:** Cloud leaderboard, fuel chip hyperspace mechanic, net economy rebalance, mobile polish

## Deployment

Already deployed to GitHub Pages. To redeploy after changes:
```bash
git add . && git commit -m "your message"
git push
# GitHub Pages auto-deploys from main branch root
```
