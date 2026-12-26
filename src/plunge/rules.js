// Prototype 4, one continuous movement: the numbers. There is one speed (along the path) and one angle (how steep the path is, below the horizon). Plunge, glide, leap and run only pull that angle to
// different places. Steering, near-miss distances and body size are the freefall game's own (src/config.js).
export { DT } from '../config.js';
export const RAD = Math.PI / 180;
export const C = {
  start: 34,                            // m/s at the very start
  gravity: 25,                          // m/s2, as in the runner. Along the path only its share counts
  plunge: 102, glide: 54,               // m/s where drag and gravity balance: straight down, and on the 40 degree path with open wings
  down: 90 * RAD, wings: 40 * RAD,      // the path angle you are pulled to: plunging, gliding
  bend: 3.3,                            // how quickly the path bends there (1/s, a soft start and a soft end)
  auto: 122, autoF: 1.25,                // the wings open by themselves this many metres above a blocked bottom, and this much later for every metre you are nearer to the way out
  shut: 6,                              // off a roof into a glide, they close again this many metres before the next shaft
  open: 0.2,                            // seconds for the wings to open or close
  share: 26 / 102, settle: 0.13 * 102,  // steering, the same in a plunge and a glide: how fast you go sideways, as a share of your speed, and how many metres you travel before a change of direction has settled. At full speed in a plunge that is the freefall game's 26 m/s and 0.13 s
  roofShare: 0.31, roofSettle: 9.5,     // the same on a roof and in the hops over it: a little quicker, 13 m/s and 0.23 s at running speed
  leap: 24 * RAD, wallLeap: 32 * RAD, run: 42, // how steeply up a leap goes, and a jump off a wall; m/s you never run slower than
  keep: 0.7,                            // share of the speed an ordinary landing keeps. A well-timed one keeps all of it
  perfect: 0.25, early: 0.5,            // a tap this many seconds before touching down is well timed; before that, up to here, it is too early
  near: 1.1, touch: 0.1, buffer: 0.1, coyote: 0.12, // a wall this close (m) can be kicked, and for this long after; seconds a tap waits for a wall, and a leap still works after the edge
  grip: 0.3,                            // seconds you can hang at a wall before it no longer throws you: come away from it first
  kick: 0.34, kickTime: 0.12, kickGain: 2, // sideways speed off the wall, as a share of your speed; seconds before you can steer against it; m/s it adds
  wallGain: 3,                          // m/s a wall jump beside a roof adds
  wallRun: 0.95, wallEnd: 0.3,          // seconds you can run along a marked wall at most, and how many metres above the roof beyond it you come off
  slide: [0.45, 0.9], low: 0.45,        // seconds a slide lasts: after a tap, and at most while you hold; how tall you are then, as half the height
  scrape: 0.92,                         // share of the speed left after hitting a wall
  hard: 17,                             // m/s into the side of an obstacle that is still only a scrape, from the freefall game
  mid: 0.95,                            // m from the feet to the middle of the body
  fail: 0.4,                            // seconds from a crash to moving again
};
export const drag = w => { const p = C.gravity / C.plunge ** 2, g = C.gravity * Math.sin(C.wings) / C.glide ** 2; return p + (g - p) * w; };

