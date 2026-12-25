# LAST MILE DOWN — working notes

First-person freefall game (Three.js). You are a courier diving headfirst through the
vertical megacity of Ostravane. Three dives, each a deeper layer: Crown, Neon Market, Undercity.
The owner is not a coder and is away: never ask, decide and log it in DECISIONS.md.

## Rules that must never change
- Original name, art, brands. No assets loaded: everything (city, signs, sound) is made in code.
- `index.html` in the repo root is the WHOLE game in one file. Works by double click and on Pages.
  It is generated: edit `src/`, then `npm run build`, and commit both.
- Physics is fixed at 120 steps/s in `src/sim.js`, no DOM or Three.js in it. Drawing interpolates.
- One hazard color (`HAZARD` in `src/config.js`). Nothing else may use it or a hue near it.
- One button: hold = wings (slow, sharp turns), release = dive.
- Skimming builds Slipstream; wings, scrapes and crashes drain it.
- Crash to control again in under 0.7 s, a few seconds higher.
- Dives last 60-90 s. Safe line always marked and clear of hazards.
- Any view: under 150 draw calls and under 300,000 triangles.
- Targets in the goal are never weakened to make a test pass.
- Helpers (subagents) are only critics. They never see code.

## File map
- `src/config.js`  tuning defaults, hazard color, palettes
- `src/builder.js` city parts -> colliders + things to draw
- `src/levels.js`  the hand-planned dives (rooms, parts, safe line, risky line)
- `src/sim.js`     movement, collisions, Slipstream, score
- `src/bot.js`     autopilots (tests, and the title-screen demo)
- `src/input.js`   keys, mouse, touch drag, tilt + calibrate
- `src/city.js`, `shaders.js`, `textures.js`, `styles.js`, `fx.js`, `post.js`  everything you see
- `src/ui.js`, `src/audio.js`, `src/style.css`  menus, HUD, sound
- `src/main.js`    game loop and glue
- `build.mjs`      bundles all of it into `index.html`
- `src/prototype/` wall-running prototype, a separate page: `world.js` (Undercity as a plain shaft), `run.js` (rules, sliders, fixed numbers), `main.js` (drawing, controls), `page.html`
- `build-prototype.mjs` bundles it into `prototype.html`. It only imports the game's files, never edits them, and `index.html` does not know about it. The game's rules above (first person, one button, Slipstream) do not apply to it

## How to test
- `npm run prototype` builds and tests the prototype only
- `npm i --no-save three esbuild` once, then `npm run build`
- `npm run routes` safe/risky lines are clear, no straight fall reaches the bottom
- `npm run bots` 50 runs per level per bot
- `npm run follow` a bot that only chases the target ring must land (the ring never sends you into anything)
- `npm run rewards` near misses and wall runs pay, and cannot be farmed
- `npm run ring` how often the ring has red, a wall, a hologram or a gate behind it
- `npm run browser` real Chrome: controls, tilt, menus, errors, draw calls, whole dives
- `node tests/pages.mjs` the last commit, served the way GitHub Pages does
- `node tests/live.mjs https://aikankisaki.github.io/Cyberfall/` the real site (every push to `main` updates it)
- `sh tests/ten.sh <folder>` ten pictures per dive, always the same moments

## Current stage
All four stages built. Results and known gaps are in README.md, choices in DECISIONS.md.
After any change to visuals or the target ring: rerun follow, ten.sh, and a set of NEW moments
(a set you have tuned against proves little), then a fresh critic on both.
