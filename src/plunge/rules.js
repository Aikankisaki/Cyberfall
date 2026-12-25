// Prototype 4, one continuous movement: the numbers. There is one speed (along the path) and one angle (how steep the path is, below the horizon). Plunge, glide, leap and run only pull that angle to
// different places. Steering, near-miss distances and body size are the freefall game's own (src/config.js).
export { DT } from '../config.js';
export const RAD = Math.PI / 180;
export const C = {
  start: 34,                            // m/s at the very start
  gravity: 25,                          // m/s2, as in the runner. Along the path only its share counts
  plunge: 102, glide: 54,               // m/s where drag and gravity balance: straight down, and on the 40 degree path with open wings
  down: 90 * RAD, wings: 40 * RAD, flat: 3 * RAD, // the path angle you are pulled to: plunging, gliding, boosting
  bend: 3.3, bendFlat: 6,               // how quickly the path bends there (1/s, a soft start and a soft end), the same for a boost
  open: 0.2,                            // seconds for the wings to open or close
  steerGlide: 12,                       // up and down while gliding (m/s). In a plunge that is the freefall game's 26, but in a glide 26 would carry you over any roof without a boost
  boost: 1.5, thrust: 125, boostTop: 128, // seconds; m/s2 of thrust from a standstill; m/s at which it stops pushing
  fill: [0.1, 0.2, 0.34], half: 0.5, land: 0.5, // booster bar for Near, Close, Razor in a plunge; share of that while gliding; what a landing refills
  leap: 24 * RAD, run: 42,              // how steeply up a leap goes; m/s you never run slower than
  roofSteer: 20, roofWeight: 0.1,       // sideways on a roof, from the runner
  keep: 0.7,                            // share of the speed an ordinary landing keeps. A well-timed one keeps all of it
  perfect: 0.25, early: 0.5,            // a tap this many seconds before touching down is well timed; before that, up to here, it is too early
  near: 2.4, touch: 0.3, buffer: 0.15, coyote: 0.15, // a wall this close (m) can be kicked, and for this long after; seconds a tap waits for a wall, and a leap still works after the edge
  kick: 40, kickTime: 0.35, kickGain: 4, // m/s away from the wall, for how long, and what it adds to your speed
  scrape: 0.92,                         // share of the speed left after hitting a wall
  hard: 17,                             // m/s into the side of an obstacle that is still only a scrape, from the freefall game
  mid: 0.95,                            // m from the feet to the middle of the body
  fail: 0.4,                            // seconds from a crash to moving again
};
export const drag = w => { const p = C.gravity / C.plunge ** 2, g = C.gravity * Math.sin(C.wings) / C.glide ** 2; return p + (g - p) * w; };

