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
17. **Critic 3 asked that idle players be moved to the safe line after repeated crashes.** Same answer as number 11: that would finish the dive for them. Instead every dive now opens with clear air, the steering hint comes at once, and an idle crash shows how to steer. Any steering at all still restarts you on the safe line.
18. **Critics 2 and 3 disagreed about red.** Critic 2 wanted less of it, critic 3 wanted it readable at a distance. Settled: hazards in your way stay red through the fog, hazards off to the side calm down.
19. **Gold gates no longer carry red, so they no longer kill.** Clipping one costs Slipstream and speed. Red always kills, gold never does.
20. **The safe line has marked wall runs** (mint bars on the wall) and one wide gold gate, so a careful first run also feels Slipstream. This raised the careful pilot's score, which makes the "skilled scores 3x" target harder, not easier.
21. **On a wall run the safe line is about 3 m from a plain wall.** Hazards still keep at least 4 m from it. Touching a plain wall costs speed but is not a crash.
22. **No greens in the Undercity**, because mint must belong to the safe line alone.
23. **Named districts** appear at the bottom left of the screen as you pass, so each dive has places to remember.
24. **One target ring at a time.** A picture review found the route hard to read, so the next safe ring is drawn large with a dark outline, and never behind something solid. If the next ring is blocked, the marker moves to the nearest open air beside the obstacle.
25. **The picture review is a moving bar.** I kept the ten camera moments per dive fixed and changed the game, not the pictures.
26. **Went past the 60-turn limit.** The goal check refused to stop at 25 of 30 pictures, so I kept fixing the game instead of lowering the bar or swapping pictures.
27. **Everything you can hit is dark red with stripes**, not only its edges. Edges alone were lost among signs. Signs that stick out into the shaft are red too.
28. **The target ring checks its own path.** It must be in view, reachable, and not in front of a hazard or a wall. If nothing safe is in view it picks open air, and an arrow points there. A test bot that chases only the ring and ignores everything else has to land.
29. **Playability beat prettier pictures.** A wider margin around the ring looked cleaner but made that bot crash 105 times at one spot, so it was undone.
30. **Traffic is only drawn where it can hit you**, and it no longer crosses behind a hologram or through the ring.
31. **Glass is nearly clear and steam is thinner**, so red behind them stays red.
32. **New pictures as a second exam.** Passing the same 30 moments again and again proves little, so each later review also judged 30 moments never used before (scores in 33).
33. **Stopped tuning at 30 of 30 on the ten fixed moments per dive.** New, never-seen sets scored 25, 25, 28, 28 and 27 of 30, so they have levelled off at about nine in ten. The remaining misses are in the README.
34. **The real GitHub Pages site is live and tested.** The owner made the repository public and switched Pages on. `node tests/live.mjs <address>` checked it in Chrome: same file as tested, all three dives land, no errors, nothing loaded from elsewhere.
35. **The ring is kept sharp through the speed blur**, and Undercity wall lamps are dim blue, because white belongs to the landing pad.
36. **The target ring now avoids bad backgrounds.** It picks spots without red, holograms, gold gates or a close wall behind it, only where you can really steer to, and only if there is a clear way back to the safe line. `npm run ring` measures it.
37. **The ring hides at a gold gap you are lined up with**, if red is all around it. Only when lined up: hiding it earlier left careful players without a guide.
38. **Near misses come in three sizes and in rows.** Near, Close and Razor pay more the closer you pass, each next one within 2.6 seconds pays more, and a Razor gets a short slow moment, a deeper sound and a phone buzz.
39. **Wall runs are a gamble.** Points pile up while you hug a wall, are paid when you leave it, and are lost if you hit something. One wall pays for 260 m at most: without that limit, falling straight along one long wall was worth 45,000 points for doing nothing.
40. **Star limits raised** to fit the new points: Crown 20,000 and 48,000, Neon Market 22,000 and 50,000, Undercity 20,000 and 60,000.
41. **Stopped tuning pictures at 28 of 30 fixed and 26 of 30 new.** The changes since the last version made the ring measurably better, but critics find about the same number of confusing pictures.
42. **The ring shrinks in tight spots and its middle is clear when red is behind it.** First I darkened the middle to hide far-off red. Four critics said that hid a real hazard, and they were right, so I turned it around.
43. **The ring does not slide sideways away from red.** Tried and measured: a little less red behind it (5.3% to 4.5%), but about four times as many crashes for a pilot that only follows the ring. Safety won.
44. **Red fades a little beyond about 250 m.** It is some four seconds away, and drawn at full strength it crowded the ring.
45. **Five holograms moved** to spots with less red behind them, and holograms turn into an outline while red is right behind them.
46. **Gold marks have dark edges and gold gaps a light haze**, fan hubs are red because they can hit you, light strips and signs dim close to your face, and wet walls show their panels up close.
47. **Reward text steps aside** when the target ring is behind it.
48. **Stopped at 28 of 30 fixed and 27 of 30 new pictures.** The score has not clearly moved for three versions, and critics contradict each other on the same picture. The next useful judge is a person playing it.
49. **Only one target leads.** A gold gap you are clearly not flying towards turns thin and dull, and turns gold again when you head for it. The solid ring keeps its size, because you can bump into it.
50. **Crown at 28 s was a layout problem, not a drawing problem.** The hologram there moved to the second room, and the tower and the safe line beside it moved together by a few metres, so the ring fits in the opening. Moving the tower alone lost a marked wall run and cost careful players score.
51. **The test for red behind the ring was too kind, so it got stricter.** It ignored red further than 260 m away and thin things that slip between its looks. Old test: 5.7%. The same version with the new test: 20.9%. All numbers from here on use the new one.
52. **The ring avoids red much harder.** It looks at more heights, counts distant red too, checks thin signs and pipes one by one, and also checks how the spot will look 0.4 seconds later, so red does not slide in behind it. This picks a better spot; it does not nudge the ring sideways (see 43), and a pilot that only follows the ring still lands.
53. **Inside the ring, red more than about 130 to 240 m below it loses its colour.** That is about one and a half to three seconds past the ring. Nearer red always stays red. A stronger version (from 80 m) scored worse: the ring covered real hazards and hid them.
54. **The ring stays put for at least 0.3 seconds.** A quicker version had a little less red behind it, but hopped to a new place about 110 times a minute. Pictures would never have shown that.

## Wall-running prototype (`prototype.html`)

55. **A separate page, not a menu item.** A button in the game would have changed the game.
56. **Undercity**, because it is the only dive with walls on all four sides all the way down.
57. **Walls are flat, with ramps between rooms.** In the game each wall is two blocks set back up to 4 m, and rooms do not line up. Running over that meant hitting a grey roof at every room. Hazards are exactly where they were.
58. **Glass, holograms, gold rings, bonus gaps and steam are gone.** The first four only existed to score; the steam had no plain-grey look and would push you without a visible reason.
59. **Faint lines every 10 m on the grey.** On truly blank walls you cannot see that you are moving.
60. **Red sends you back up** to the last spot on a wall with room to react, in 0.52 s, at 45 m/s. The object keeps falling, so a crash costs distance, not the run. Roofs of the two free-standing blocks are red, because they stop you dead.
61. **Left and right follow the screen, also while the view rolls.** After landing on the opposite wall, holding the same key sends you the other way around the shaft.
62. **Object at 64 m/s, 300 m ahead; fall limit 95 m/s; air steering 8.** With the first numbers (60, 260, 100, 12) the test pilot jumped once and won in 9 s without touching a wall. Now it needs 12 to 26 s and lands at least twice.
63. **The camera trails a jump a little.** Moving exactly with the runner, a jump of 8 m looked like standing on the wall.
64. **The falling object is off, not deleted.** `chase: false` in `src/prototype/run.js` hides it and ends the run at the street. The owner said "for now". Decision 62 describes the version with the object.
65. **Air steering sets a speed instead of adding a push.** Before, half a second of holding right moved you 1 m and letting go never stopped the drift. Now it is 7.5 m, and letting go stops you. Only the drift away from the wall you left carries on by itself, so a jump still takes you across. It is still softer than on a wall.
66. **Landing boost: 20 m/s extra, fading out over 0.8 s, on its own slider.** Only after at least 0.35 s in the air, and boosts do not stack, so wiggling in a corner earns nothing.
67. **Crashing at the same place again starts you 40 m higher each time.** It was meant to, but counted seconds and kept returning to the same spot.
68. **A jump on a wall that ramps inward rides up the ramp.** The wall could overtake the jump and leave the runner behind it.
