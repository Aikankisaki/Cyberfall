# LAST MILE DOWN

A first-person freefall game. You are a courier diving headfirst through the vertical megacity of Ostravane.

**Play online:** https://aikankisaki.github.io/Cyberfall/

**Or offline:** double-click `index.html`. That one file is the whole game: no install, no downloads.

| | Steer | Wings (hold) |
|---|---|---|
| Computer | mouse, or arrow keys / WASD | space or mouse button |
| Phone, tilt on | tilt the phone | touch anywhere |
| Phone, no tilt | drag one finger | second finger, or the WINGS button |

Fall past things as closely as you dare: skimming builds Slipstream, which means more speed and a bigger score multiplier. Wings slow you down and turn sharper, but drain it. Open your wings over the landing pad to finish.

- Mint marks the safe line. Aim for the mint ring; an arrow points to it when it is out of view.
- Red-orange is always a hazard.
- **Near misses** pay by how close you were: Near, Close, Razor. Several in a row pay more and more; touching something ends the row.
- **Wall runs**: fall right beside a wall and points pile up, faster the longer you stay. Move away to collect them, hit something and they are gone. One wall pays for 260 m at most, then find another.
- Gold brackets mark a narrow gap worth a big bonus.
- Glass and holograms can be smashed.

## Prototypes

Four separate test pages. They are not linked from the game and change nothing in it.

| | Page | Play online |
|---|---|---|
| 1 | Rooftop runner | https://aikankisaki.github.io/Cyberfall/prototype-1.html |
| 2 | Run, drop, run | https://aikankisaki.github.io/Cyberfall/prototype-2.html |
| 3 | One long leap | https://aikankisaki.github.io/Cyberfall/prototype-3.html |
| 4 | Plunge, glide, run | https://aikankisaki.github.io/Cyberfall/prototype-4.html |

## Prototype 1: rooftop runner

`prototype-1.html` is a separate test page: a third-person runner over grey rooftops, about 45 seconds long. Open it like the game, by double click. It is not linked from the game and changes nothing in it.

## Prototype 2: run, drop, run

`prototype-2.html` is another separate test page: about 10 seconds of rooftops, a drop of 1,005 m that takes 14 to 17 seconds, and 10 more seconds of rooftops. The drop is the freefall game's own code: you steer all four ways in a shaft with four walls, and can kick off any of them. **Start at the drop** (or the key F) skips the first rooftops. It uses the slider values you set in the rooftop runner, if both are opened in the same browser from the same place. It changes nothing in the game or the runner.

## Prototype 3: one long leap

`prototype-3.html` is a separate test page too: about 12 seconds of rooftops, one diagonal leap of about 12 seconds down a canyon, then more rooftops. The same runner and the same camera all the way. You land on a wide roof (costs speed), a narrow sloped roof (keeps it) or a glass billboard (gives some). Press dive just before touching down for a perfect landing.

- Computer: arrows or WASD steer. In the flight down is steeper and faster, up is shallower and goes further. Space jumps, and kicks off walls in the flight. **Shift** is dive.
- Phone: drag to steer, buttons JUMP and DIVE. DIVE lights up in the moment that counts.
- F starts at the leap, G practises landings, T shows the sliders.

It uses the slider values you set in the rooftop runner, and changes nothing in the other pages.

## Prototype 4: plunge, glide, run

`prototype-4.html` is a separate test page too: running, falling and gliding as one movement, about 57 seconds: roof, plunge (1,130 m), glide, downhill roof, longer plunge (1,580 m: a wide shaft with four blocks as big as buildings, a slab with one hole, then a much narrower shaft with a row every 45 m), a tall narrow slot into the second glide, last roof. No cuts, the same runner all the way.

- Computer: arrows or WASD steer. **Space** (or K): leap on a roof, jump off a wall. **Down** (or S, Shift) on a roof: slide under a beam.
- Phone: drag to steer, tap ▲ (leap, jump off a wall) or ▼ (slide).
- Every pale wall can be run along and jumped off, in every part, for one second. Then it pushes you off, and pressing straight back into it only scrapes. The light on that side of the picture fades as the second runs out. Dark blocks stand on many walls: jump off before them. In a fall or a glide: steer into the wall. On a roof: leap against it. No jump on the roofs is free: in front of the short gaps' far side hangs a dark beam that only a leap clears. Some holes are too wide for a leap. There a building stands beside the hole: leap over the low dark block on its wall, run along it, and jump off before the high one. At the wide ones a second building stands on the other side, further ahead: jump across to it.
- Both glides are open to the city on one side, the first on the right, the second on the left. Fly too far out and the wind blows you back in. Dark columns stand along the edge.
- No words while you play. Arrows down on a beam: slide under it. Thin arrows along a building: a hole you need it for. A small ▲ or ▼ next to the runner: now.
- Close calls make you faster: 1, 2 or 4 m/s, gone again after a few seconds. Falling you reach 112 m/s by yourself, about 120 with close calls. All three roofs go downhill and follow the same speed rules; the first is the easy one: gentle slopes, you start with 50 m/s and leap with about 65.
- **The second roof:** always downhill, open to both sides, about 6 seconds. You land at about 80 m/s and keep it. Speed fades quickly, never below 55. The slope, a clean slide, a wall jump, a close call and a well-timed landing (tap just before your feet touch) add speed, and what you leave with partly goes with you into the plunge. From its edge, as from the first roof, you leap straight into the dive: the camera tips down just before it, so you see the shaft and the city at once, and nothing is in your way for more than a second. Beside the roof you fall to the street.
- **The last roof is the fastest:** the same rules on steeper slopes, about 9 seconds at 78 m/s on average (83 with timed landings). It ends in a steep sprint and a leap through a gate that hangs in the air. Run off the edge without leaping and you fall past under it.
- **Level 2: traffic.** Pick it on the start card or in Options. The same order of roofs, dives and glides, about a minute, but another course: other roofs, a first dive of 1,320 m (three huge blocks, a slab with one hole, a narrow shaft) and a second one of 1,520 m (one shaft, 24 rows), and glides that are open on the other side than in level 1. Its own idea: lanes of traffic cross your way in both dives and both glides. The air is warmer, like early evening. It is harder than level 1: a test player with ordinary reactions crashes about 5 times a run, about 3 in level 1. Each level keeps its own best time.
- **Options:** the button with the three sliders at the top right, or Esc, P or O. The run waits meanwhile; afterwards you come back at half speed for a moment.
  - **Start at:** tap any part of either level (Roof 1, Dive 1, its narrow half, Glide 1 and so on) and you are in it right away. Crashing and R keep you there. "Roof 1 (whole level)" is the normal game. A run that starts further down never counts as a best time.
  - Volume, obstacles grey or red, shake and flashes, up and down swapped in the air, picture quality. On a phone also how far you drag for full steering, and which side the two buttons are on. All of it is remembered.
- The runner is yellow with a thin dark outline. Nothing else is yellow.
- Steering is the same in a plunge and a glide: at most 14 degrees off your path, and your body needs about 10 m to answer. On a roof it is a little quicker.
- The wings open by themselves when the shaft is blocked, and for a second off the second roof. They close when you land or when the shaft begins.
- Dark things end the run. H, or the square in the corner, paints them red. R starts again, M is sound, Esc opens the options.

## To do: try tilt on a phone

1. Open https://aikankisaki.github.io/Cyberfall/ on the phone. Tilt needs this https link; a file opened on the phone will not do.
2. Tap **Enable tilt** and allow motion.
3. Hold the phone comfortably and tap **Calibrate** (in Options or Pause).

The site is published by GitHub Pages from the branch `main` (**Settings → Pages**). Every push to `main` updates it. Work happens on other branches and only reaches the site once it is merged into `main`.

The game holds no passwords or keys and sends nothing anywhere, so the public repository gives nothing away.

## Not verified: please check these yourself

Everything was tested by scripts in Chrome on a computer without a graphics card. Those tests cannot tell you:

- **How it feels.** Steering weight, speed, shake and difficulty were set by numbers and by critics looking at pictures. No person has played it. If something feels off, press **T**, move the sliders, and use **Copy settings**.
- **How it sounds.** The tests prove every sound plays and that near misses come from the correct side. Nobody has listened to it.
- **Tilt on a real phone.** Tested with simulated sensor data only, including the iPhone permission question. Real sensors shake more, and Safari was not available.
- **Speed on real phones.** The scene stays far below its limits, and quality drops by itself when the game runs slowly, but no phone has run it.
- **How hard it is for people.** The test pilots react quickly and almost never crash. Real players will crash much more.
- **The name.** No trademark search was done for "Last Mile Down" or the invented brands.

## For whoever changes the code

`index.html` is generated. Edit the files in `src/`, then:

```bash
npm i --no-save three esbuild
```

```bash
npm test
```

`npm test` rebuilds the game and runs every check. It takes roughly 20 minutes. Why things are the way they are is in `DECISIONS.md`.

## Known gaps

Independent critics judged still pictures: is every hazard, and the way to go, clear within half a second?

- Ten fixed moments per dive: 28 of 30 pictures passed. Thirty other moments, not used for tuning this version: 28 of 30 (the version before scored 25 on its own unused set). Critics disagree with each other: the same picture often passes with one and fails with the next, so a point or two either way means little.
- The two Crown moments that kept failing (risky 28 s and careful 66 s) were fixed in the version before. The ring is clear at 27.8 s and 28 s now too.
- What the critics still missed on the final version:
  - Red still behind the ring: Crown risky 52 s, Undercity careful 7 s and risky 20 s.
  - Holograms and gold rings can cover red things: Crown risky 17.5 s, Undercity risky 57 s.
  - Neon Market, risky, 17.5 s: a small, far gold gap with no mint ring to help.
  - In narrow gold gaps the glow turns the red behind it orange.
- **Red behind the target ring, over whole dives: seen 8.7% of the time, down from 20.9%.** Counting red so far below that the ring takes its colour away, it is 12.0%. Earlier versions of this file said about 6%. That was too low: the old test ignored distant and thin red things. Both numbers here use the new, stricter test.
- The price: the ring lies flat on a wall 7.6% of the time (was 6.0%), and sits on a hologram or gold gate 2.9% (was 2.4%). It also swaps back and forth a little more often, about 13 times a minute (was 9).
- When you are lined up with a gold gap and there is red all around it, the mint ring hides until you are through. The gap is the target then.
- Star limits went up because there are more points to earn. Best scores and stars already saved on a phone or computer stay as they were.
- Following only the target ring, with no other sense, is nearly always safe but not perfect: see `npm run follow`.
