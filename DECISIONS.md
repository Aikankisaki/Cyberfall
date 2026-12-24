# Decisions

Made without asking, newest at the bottom.

1. **Name: LAST MILE DOWN.** "Last mile" is courier talk for the final leg of a delivery. The city is Ostravane. I could not run a trademark search.
2. **One file, built from many.** The source is split in `src/` and a small script packs it, with Three.js, into `index.html`. Nothing is downloaded while playing.
3. **You look straight down your flight path.** The center of the screen is where you are heading, on every screen shape.
4. **Hazard color is red-orange.** Anything that sticks out into your path has glowing red-orange edges: bridges, roofs, signs, vehicles, pipes, fans. Plain building walls do not, because skimming them is the point of the game.
5. **Scraping is not crashing.** Brushing a wall sideways costs Slipstream and bumps you off. Hitting something from above, or slamming a wall hard, is a crash.
6. **A crash rewinds you along your own path** by about 2.6 seconds, so you always return somewhere that was open. Points only count for depth you have not reached before, so crashing cannot be farmed.
7. **Touch without tilt:** one finger drags to steer; a second finger, or the on-screen WINGS button, opens the wings. With tilt on, the whole screen is the wings button.
8. **All three dives are open from the start.** No locks.
9. **Tilt has its own "Enable tilt" button** as well as being asked for by Start, because iPhones only allow it after a tap (owner's request). If tilt is refused or missing, drag, mouse and keys keep working.
10. **GitHub Pages is not switched on by me.** Publishing makes the game public, so the steps are in the README for the owner to do. Everything is in one file with no outside links, so any address works.
11. **Critic 1 asked that you never crash twice without touching anything.** That would let someone finish without steering, which the goal forbids. Instead: a second crash at the same spot starts you higher each time, and on the safe line as long as you are actually steering.
12. **Color code:** mint = safe line, red-orange = hazard, gold = bonus gap, pale cyan panes = glass, spinning round icons = holograms, white = landing pad.
13. **Bridges, roofs, signs, pipes and traffic carry the hazard color; plain walls carry windows and ledge bands instead**, so a wall you may skim never looks like something you must avoid.
14. **Critic 2 asked again for restarts on the mint line.** Now the first crash already does it, at the nearby spot with the most clear air below, whenever you were steering. If you never touched the controls you restart on your own path, so falling without steering still cannot finish a dive.
15. **Open stretches fall faster, tight shafts slower** (about +16% to -6%), so a dive has a rhythm even on the safe line.
16. **After landing the camera rises**: over the dawn skyline in Crown, and up the shaft you just fell through in the other two.
