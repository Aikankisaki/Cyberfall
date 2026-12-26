// Prototype 4, one continuous movement: the numbers. There is one speed (along the path) and one angle (how steep the path is, below the horizon). Plunge, glide, leap and run only pull that angle to
// different places. Steering, near-miss distances and body size are the freefall game's own (src/config.js).
export { DT } from '../config.js';
export const RAD = Math.PI / 180;
export const C = {
  start: 42,                            // m/s at the very start
  gravity: 25,                          // m/s2, as in the runner. Along the path only its share counts
  plunge: 112, glide: 54,               // m/s where drag and gravity balance: straight down, and on the 40 degree path with open wings
  down: 90 * RAD, wings: 40 * RAD,      // the path angle you are pulled to: plunging, gliding
  close: [1, 2, 4],                     // m/s a close call adds: near, close, razor. Drag takes it away again within a few seconds
  bend: 3.3, bendV: 98,                 // how quickly the path bends there (1/s, a soft start and a soft end); above this speed quicker, so the curve through the air stays the same
  auto: 122, autoF: 1.25,                // the wings open by themselves this many metres above a blocked bottom, and this much later for every metre you are nearer to the way out
  shut: 6,                              // off a roof into a glide, they close again this many metres before the next shaft
  open: 0.2,                            // seconds for the wings to open or close
  share: 26 / 102, settle: 0.13 * 102,  // steering, the same in a plunge and a glide: how fast you go sideways, as a share of your speed, and how many metres you travel before a change of direction has settled. At 102 m/s that is the freefall game's 26 m/s and 0.13 s
  roofShare: 0.31, roofSettle: 9.5,     // the same on a roof and in the hops over it: a little quicker, 16 m/s and 0.18 s at running speed
  leap: 24 * RAD, wallLeap: 32 * RAD, hopOff: 10 * RAD, run: 52, slow: 1.1, // how steeply up a leap goes, a jump off a wall with a wide hole ahead, and one with none; m/s you run at, and how quickly (1/s) running brings you back down to it, so every fall and glide starts at the same speed
  keep: 0.7,                            // share of the speed an ordinary landing keeps. A well-timed one keeps all of it
  stumble: 43,                          // m/s an ordinary landing leaves you at least. Slower than you run, so a well-timed one is worth it; running brings you back up
  perfect: 0.25, early: 0.5,            // a tap this many seconds before touching down is well timed; before that, up to here, it is too early
  near: 1.1, touch: 0.1, buffer: 0.1, coyote: 0.12, // a wall this close (m) can be jumped off, and for this long after; seconds a tap waits for a wall, and a leap still works after the edge
  kick: 0.34, kickTime: 0.12, kickGain: 2, // sideways speed off the wall, as a share of your speed; seconds before you can steer against it; m/s it adds
  wallGain: 2,                          // m/s a wall jump beside a roof adds
  wallRun: 1, rest: 0.8, off: 0.13,     // seconds any wall carries you at most; then it pushes you off (share of your speed) and does not carry you again for this long: until then it only scrapes
  wallEnd: 0.8,                         // how many metres above the roof beyond it you come off
  lane: 9, across: 0.35,                // a wall jump reaches a building on the other side by itself if it stands this close, there or a little ahead, and seconds before you can steer against that: your thumb is still pressing into the old wall
  heavy: 2,                             // how much quicker you come down after a wall jump once the hole is behind you
  bendMax: 190 * RAD,                   // and how quickly the path may bend then (a second)
  letGo: 0.12,                          // seconds of steering away from it before you let go: a twitch is not enough
  vault: 3.2,                           // m you may be too low at the far edge of a hole and still pull yourself up
  head: 6,                              // m/s straight into a wall that is still running along it and not a scrape
  slide: [0.45, 0.9], low: 0.45,        // seconds a slide lasts: after a tap, and at most while you hold; how tall you are then, as half the height
  fast: { min: 55, fade: 0.7, pull: 2.4, slide: 6, wall: 5, land: 8, bend: 0.6, heavy: 2, float: 0.4 }, // the downhill roof: running does not bring you back to `run`. Speed fades towards `min` (1/s, so a second takes nearly half of what you have above it), slopes pull (`pull` times what they would), and a clean slide, a wall jump and a well-timed landing add this much (m/s). bend: how much sooner a leap comes down the faster you are, so landings stay in reach. float: the last leap, through the gate, comes down this much slower
  brake: 60,                            // off that roof the wings open for a moment, before the plunge: they pull you towards this speed (m/s), so you come into the shaft neither too fast nor too far
  scrape: 0.92,                         // share of the speed left after hitting a wall
  hard: 17,                             // m/s into the side of an obstacle that is still only a scrape, from the freefall game
  mid: 0.95,                            // m from the feet to the middle of the body
  fail: 0.4,                            // seconds from a crash to moving again
};
export const drag = (w, glide = C.glide) => { const p = C.gravity / C.plunge ** 2, g = C.gravity * Math.sin(C.wings) / glide ** 2; return p + (g - p) * w; };

