# LAST MILE DOWN

A first-person freefall game. You are a courier diving headfirst through the vertical megacity of Ostravane.

**To play:** double-click `index.html`. That one file is the whole game: no install, no downloads.

| | Steer | Wings (hold) |
|---|---|---|
| Computer | mouse, or arrow keys / WASD | space or mouse button |
| Phone, tilt on | tilt the phone | touch anywhere |
| Phone, no tilt | drag one finger | second finger, or the WINGS button |

Fall past things as closely as you dare: skimming builds Slipstream, which means more speed and a bigger score multiplier. Wings slow you down and turn sharper, but drain it. Open your wings over the landing pad to finish.

- Mint marks the safe line. Aim for the mint ring; an arrow points to it when it is out of view.
- Red-orange is always a hazard.
- Gold brackets mark a narrow gap worth a big bonus.
- Glass and holograms can be smashed.

## To do later: publish it so tilt can be tested on a phone

Phones only share tilt with pages opened over HTTPS, so opening the file directly on a phone will not give you tilt.

1. On GitHub, open this repository, then **Settings → Pages**. On a free account the repository must be public first (**Settings → General → Change visibility**).
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Pick the branch that holds `index.html`, folder **/ (root)**, and press **Save**.
4. After a minute or two the page shows your link: `https://<your-name>.github.io/<repository>/`.
5. Open it on the phone, tap **Enable tilt** and allow motion. Hold the phone comfortably and tap **Calibrate**.

The game holds no passwords or keys and sends nothing anywhere, so the repository is safe to make public.

## Not verified: please check these yourself

Everything was tested by scripts in Chrome on a computer without a graphics card. Those tests cannot tell you:

- **How it feels.** Steering weight, speed, shake and difficulty were set by numbers and by critics looking at pictures. No person has played it. If something feels off, press **T**, move the sliders, and use **Copy settings**.
- **How it sounds.** The tests prove every sound plays and that near misses come from the correct side. Nobody has listened to it.
- **Tilt on a real phone.** Tested with simulated sensor data only, including the iPhone permission question. Real sensors shake more, and Safari was not available.
- **Speed on real phones.** The scene stays far below its limits, and quality drops by itself when the game runs slowly, but no phone has run it.
- **How hard it is for people.** The test pilots react quickly and almost never crash. Real players will crash much more.
- **GitHub Pages itself.** The committed files were served from a copy with the same address shape and nothing else reachable. The real site does not exist until you switch it on, so "works on GitHub Pages" is expected, not proven.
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

- The ten fixed moments per dive passed 30 of 30. The game was tuned while looking at those moments, so that number is flattering.
- Thirty other moments, never used for tuning, passed 27 of 30 on the final version. Expect a confusing instant now and then. In all three misses the hazards were clear but the ring was not:
  - Neon Market, careful, 37 s: the ring sits on the lower bar of a red frame, so over or under is unclear.
  - Undercity, careful, 25 s: the ring overlaps a round cyan sign, next to a half-hidden gold ring.
  - Undercity, risky, 56 s: the ring sits on the red frame of a fan.
- Close calls the critics still passed: thin gold marks beside red-orange edges, and holograms with a hazard behind them.
- Following only the target ring, with no other sense, is nearly always safe but not perfect: see `npm run follow`.
