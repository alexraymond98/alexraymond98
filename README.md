# Task Force — WWII Naval Auto-Battler

A self-contained 2D top-down naval auto-battler. You command a WWII carrier task force: spend a point budget, place ships, assign carrier air wings, then watch both fleets fight under AI control.

No backend is required.

## Run locally

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173).

Production build:

```bash
npm run build
npm run preview
```

## How to play

1. Choose one of the three campaign levels.
2. **Deployment:** pick a ship card, then click a tile inside the highlighted zone. Stay within the point budget. Submarines cannot be placed on shallow water or reefs, and nobody can deploy onto islands.
3. Click a placed carrier and cycle its three squadron slots among Fighters, Dive Bombers, and Torpedo Bombers.
4. Press **Launch Battle**. Ships maneuver, target, launch aircraft, and fight from stats, counters, and terrain.
5. Use **1x/2x Speed**, watch the combat log and floating damage numbers, then **Retry** or **Next Level**.
6. Toggle **Dark Mode** for the slate/navy HUD.

## Levels

1. **Open Sea Skirmish** — deep-water fight. Destroyers hunt subs; cruisers break the line.
2. **Island Defense** — hold a friendly island with allied AA and coastal guns. Reefs block submarine flanking.
3. **Island Assault** — reduce a fortified enemy harbor. Pure submarine fleets cannot finish the island; bring cruisers and dive bombers.

## Code layout

- `src/units.js` — ship, aircraft, defense stats and global balance numbers
- `src/levels.js` — maps, terrain, objectives, budgets, enemy setups
- `src/engine.js` — battle simulation and AI
- `src/renderer.js` — canvas drawing
- `src/ui.js` — deployment, HUD, logs, theme, win/loss

Tweak combat numbers in `src/units.js`. Level layouts live in `src/levels.js`.
