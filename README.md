# LAST MILE DOWN

A first-person freefall game. You are a courier diving headfirst through the vertical megacity of Ostravane.

**To play:** double-click `index.html`. That one file is the whole game: no install, no downloads.

| | Steer | Wings (hold) |
|---|---|---|
| Computer | mouse, or arrow keys / WASD | space or mouse button |
| Phone, tilt on | tilt the phone | touch anywhere |
| Phone, no tilt | drag one finger | second finger, or the WINGS button |

Fall past things as closely as you dare: skimming builds Slipstream, which means more speed and a bigger score multiplier. Wings slow you down and turn sharper, but drain it. Open your wings over the landing pad to finish.

- Mint lights mark the safe line.
- Red-orange edges are always a hazard.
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
- **GitHub Pages itself.** The game was tested from a web address with the same shape, not from the real site.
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

The last independent review of ten pictures per dive passed 25 of 30. The five that failed:

- Crown, careful, 20 s: target ring, gold ring and hologram pile up over far roofs; a glass pane covers hazards.
- Neon Market, careful, 34 s: near roofs look like black holes, far hazards tangle with signs.
- Neon Market, careful, 48 s: a faint second ring disagrees with the bright one.
- Neon Market, risky, 4 s: rows of red-outlined cars compete with the real obstacles in the way.
- Undercity, risky, 52 s: a blue-grey slab blends into the wall, and the ring covers its red edge.

Likely fixes: hide every ring but the target, tint the faces of things you can hit, and soften the
outline of traffic that is far to the side.
