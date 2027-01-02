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

## Prototype 1: rooftop runner (separate from the game)
`prototype-1.html`, made from `src/runner/` by `npm run runner:build`. It imports the freefall game's near misses, sound, lens
effects and streaks but must never change them: `index.html` and everything directly in `src/` stay as they are for it.
- `src/runner/rules.js` numbers, slider ranges, jump formulas; `level.js` the level, measured with those formulas; `run.js` movement; `view.js` camera; `pilot.js` the test player; `check.js` can it be finished at the slowest and fastest speed (page and tests share it); `main.js` drawing, controls, sliders
- `npm run runner` finishes the level, times every jump, checks what can be seen 1.5 s ahead, sliders (parts: `time`, `see`, `sliders`, `people`, `sizes 1/3` to `sizes 3/3`, can run side by side)
- `npm run runner:browser` the real page (parts: `wide`, `tall`, `desk`, `lock`, `phones`)

## Prototype 2: run, drop, run (separate from the game and from the runner)
`prototype-2.html`, made from `src/cycle/` by `npm run cycle:build`: 10 s of roofs, a 1,005 m drop, 10 s of roofs. It imports the runner's
rules and movement (`src/runner/`) and the freefall game's `Sim`, `Builder`, `Bot` and `Fx`, so both feel the same here; it must never change either, nor `prototype-1.html`.
- `src/cycle/rules.js` its own few numbers; `level.js` the roofs; `shaft.js` the drop, in the freefall game's own coordinates (`ROWS`, `FUNNEL`); `run.js` leap, handover to `Sim`, kicks, landing curve; `view.js` camera (`FallView` copies the formulas in `src/main.js`: change both); `pilot.js`, `check.js` test player and check; `main.js` the page
- Uses the slider values saved by the runner (`lmd.runner3`), saves its own under `lmd.cycle`, never writes the runner's
- `npm run cycle` (parts to run side by side: `rules`, `same` is it the freefall game step for step, `land`, `ways slow`, `ways fast`, `kicks 0` to `kicks 3` one per wall, `see`, `people 0` to `people 4`, `sliders 1/3` to `sliders 3/3`)
- `npm run cycle:browser` the real page (parts: `wide`, `tall`, `desk`, `values`, `phones`, `game` the camera beside the real `index.html`)

## Prototype 3: one long leap (separate from the game, the runner and the cycle)
`prototype-3.html`, made from `src/leap/` by `npm run leap:build`: roofs, a 12 s diagonal flight down a canyon, three landings, roofs. The runner's `Run` with one more state, `fly`; it does not use `Sim`.
It must never change the other three pages or their sources.
- `src/leap/rules.js` numbers, sliders, `PAY` (the one price list for roofs and flight); `level.js` everything red comes from five makers used in both; `run.js` flight, kicks, landings, `hits()` for both; `view.js`, `pilot.js`, `check.js`, `main.js`, `page.html` as in the others
- Reads the runner's saved sliders (`lmd.runner3`), saves its own under `lmd.leap`
- `npm run leap` (parts to run side by side: `rules`, `land` all three landings from everywhere 3 s before, `random`, `touch`, `see wide`, `see tall`, `dense`, `press`, `people 0` to `people 4`, `sliders 1/6` to `sliders 6/6`)
- `npm run leap:browser` the real page (parts: `wide`, `tall`, `glass`, `keys`, `sliders`, `values`, `phone tall`, `phone wide`)

## Prototype 4: plunge, glide, run (separate from the game and the other three)
`prototype-4.html`, made from `src/plunge/` by `npm run plunge:build`: three roofs, two plunges, two glides (roof, plunge, glide, roof, plunge, glide, roof), about 57 s, starting and ending on a roof. The owner wants this order: no glide before a plunge, you leap from the edge straight into the shaft, and the roofs as busy as they are. One movement: a speed and a path angle that wings, leaps and wall jumps only pull to different values. One steering rule (`steer()` in `run.js`: `share` of your speed, settles over `settle` metres), the same in plunges and glides; on roofs `roofShare` and `roofSettle`, a little quicker. One camera formula, one button plus a slide. Every pale wall can be run along and jumped off: `cling` in falls and glides (you keep your path), `wr` in a leap over a roof (it carries you), both for `C.wallRun` seconds (`grip`, `drop()` in `run.js`). Dark `rib`s stand on the walls: in shafts and glides placed by a rule in `level.js` (where the row above leaves the wall open; `hidden` lists the ones left out because `views` found them too late), on roofs by hand. Close calls add speed. Wings open by themselves. The booster was taken out for now (it is in commit 555e666).
It must never change the other pages or their sources. It reuses `Builder`, `dist`, near misses and steering numbers of the freefall game.
- Two levels: `makeLevel(1)`, `makeLevel(2)`, `LEVELS`. `course1.js` and `course2.js` are the courses, `rows2.js` the rows of level 2, `parts.js` the parts "Start at" offers. Everything below about one roof, dive or glide means level 1, unless it says level 2. Both share `level.js`, `run.js`, `view.js`, `pilot.js`: after a change there run both (`npm run plunge:all`)
- Level 2: traffic (`cars` in a glide row, `carsX`, `carsF` in a shaft row, `up.cars` in a `well`) crosses your way; level 1 has none. Glides are open on the other side (`side`). The first dive is a `well`, the second one shaft of 52 x 48 m (`shaft` takes `w`, `h`, `most`). Its rows came from `tools/plunge-search.mjs` (`node tools/plunge-search.mjs dive1|dive2|glide1|glide2 <seed> <seconds> <file> [file to go on from] [real]`) and were then corrected by hand, so do not overwrite `rows2.js` with a new search result. Its first roof starts 117 m before its first gap, or the far edge comes into view late. Roof holes need about 50 m after a gate that pulls you sideways, or the camera is still too close to the wall (`runs`)
- Options panel (`opts` in `main.js`, kept under `lmd.plunge.opts`): `pause()`, `close()`, `show()`, `choose(level, part)`. A run from a part has `run.from` and never counts as a best time. No sliders for the movement: the jumps are tuned to half a metre
- `src/plunge/rules.js` numbers; `level.js` shafts, gaps, roofs (`shaft`, `glide`, `downhill` with `post`, `gate`, `over`, `rib`, holes with `walls`; `over` needs a slide, a hole's `way` only tells the test player which walls to use); `L.gaps` are the glides out of a shaft; the rows in shafts and glides came from a random search (every place blocked within three rows, each row in view in time, the planned way steerable), so changing one means rerunning `dense`, `see`, `views`, `walls`, `finish` and `people`; `L.half(f, s)` is how far the wall on side s is at any place (without s: the nearer one). A hole never has two walls face to face: one building stands close on one side, the other side is open, or (wide holes) the other building starts 40 m further ahead and 11 m out, so that it hides nothing of the next roof (`runs`), `L.narrow` with side `s`; two on the same side must not overlap, their slopes included; `run.js` movement, wall jumps, landings, `hits()`; `view.js`, `pilot.js` (test player, with `daring`, `good`, `react`, `wobble`), `main.js`, `page.html` as in the others
- The second dive (`well` in `level.js`) has two halves, `S.parts` = [wide, narrow], each with its own middle `c` and half sizes `w`, `h` (`S.at(height)` gives the one at a height; the first dive has one part, `W` x `H`). Never use `W`, `H` or `S.c` for a place in a shaft. Wide half: 80 x 76 m, four huge blocks (`big`), each open a quarter turn further on; slab with one hole (`S.hole`) half way; narrow half: 28 x 28 m, 12 rows 45 m apart, ribs on the same wall never in two rows running (or they come too late, `walls`). Its way out is a slot (`free` 6.5, 94 m high, `deep`, `mid`), not the wide gap of the first glide
- The three roofs (`downhill` in `level.js`, `L.opens`, `L.openAt(f)`, `deck` in `run.js`, `C.roof` in `rules.js`, `coast()` in `run.js`): sloped pieces open to both sides, one speed rule (fades to 55, on the first to 50, slopes pull). The first is the easy one: 50 at the start, about 65 at the leap; it must work held at 50 to 82 (nobody gets there faster than 72). The other two: 80 m/s from the glide before it (`v: 72`), part of the speed at the leap carries on into the plunge. Every deck has `y(f)`, its height there: never use `ay` for a place on it. They must work held at 55 and at 90, with everything on them in view 1.5 s ahead (`roof1`, `roof2`, `roof3`, `see`): behind a beam or a stack you see nothing low, so put the next edge far enough behind. The last one must stay the fastest, and ends with a leap through `L.goal`, the frame in the air: you finish only through it (`C.roof.float` makes that leap hang longer)
- No jump may be free (`free`): how far you get does not depend on speed (running off an edge carries you about 22 m, a leap about 34), so a gap needs something dark that only a leap clears (`low` in `level.js`): in a gap a beam in front of the next roof, just below its height (higher and it hides the edge); in a hole a block on the wall 14 m behind the edge, or the wall catches you without a leap, and a `rib` near the end of every wall, or it carries you across without a jump off it. The first hole is tuned to half a metre (view, phone thumbs, 50 to 82 m/s): after a change run `free`, `roof1`, `see` and the browser part `phone tall`. `left`, `leftT` in `run.js`: for `C.across` seconds after a jump off a wall over a hole, pressing back into that wall counts as let go
- The leaps into the dives (`leaps`): each shaft starts `OUT` metres in front of the edge, so leaps with 50 to 96 m/s all come down in it without any bending or braking; the far rim lies `RIM` metres below the roof and the sides 3 m (a few huts beside it are up to 3 m higher), so the city stays in view. `TIP`, `SOON`, `OVER` in `view.js`: before the edge the camera tips down, comes closer and higher, or the edge would hide the shaft
- Wall runs (`runs`): `ROOM`, `OPEN` in `view.js`: the camera keeps its distance from any side wall (`away`), turns a little to the open side and climbs a little; no switch for "now in a wall run", so it already moves as the wall comes closer. About half as much in falls and glides, where it sits so close that the runner would leave the picture
- Each glide is open to the city on one side (`side` in `level.js`: the first right, the second left; test part `open`): no wall there (`L.outside`, at its own height only, a glide can lie below a shaft), floor and ceiling end at `EDGE`, thin dark `column`s stand at the edge between the rows, and everything that reaches that side sticks out of it, so nobody can slip round. The wind (`C.wind`, in `steer()`) turns you back before the edge: no invisible wall, no fall. The camera does not turn that way: the owner wants it centered. The towers beside it are drawn in `main.js`, in the part of the roof the glide leads to
- `BEST` in `main.js` has the one name per level the best time is kept under: give a level a new number when its course changes
- `HIGH` in `view.js`: how far the camera sits above the runner in glides and dives; lower than 2.7 and 2.5 and the runner covers the next gap (`clear`). The runner must keep its size: do not change the distance behind it (`back`), and after changing `HIGH` retune `BOW` (how far the drawn body turns) until the browser part `size` passes
- `RUNNER` in `main.js` is the runner's yellow; nothing else may use it (tested in the browser)
- Grey only: pale = safe, dark = ends the run; H switches the dark to `HAZARD`. No words on the screen while playing, only arrows (tested)
- `npm run plunge` (parts to run side by side: `rules`, `finish`, `dive2` (the second dive from the slowest and fastest leap), `gaps`, `leaps`, `roofs`, `roof1`, `roof2`, `roof3`, `free`, `open`, `walls`, `runs`, `dense`, `see wide`, `see tall`, `views 1/4` to `views 4/4`, `clear wide`, `clear tall`, `smooth`, `people 0` to `people 3`, the slow ones in parts, `people 2 1/6` to `people 2 6/6`), level 2 with `--level=2`
- `npm run plunge:all` everything for both levels, as many at a time as there are processors, about 7 minutes a level (`node tests/plunge-all.mjs 2 see,views`: one level, some parts)
- `npm run plunge:browser` the real page (parts: `wide`, `tall`, `close`, `keys`, `size`, `phone tall`, `phone wide`, `options`, `parts` every part of both levels starts, `panel` the panel on small screens; `wide`, `tall`, `close`, `size` also with `--level=2`)

## How to test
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
