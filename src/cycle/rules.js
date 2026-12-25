// Run, drop, run: the numbers. Everything about running is the rooftop runner's own (src/runner/rules.js), everything about falling the freefall game's (src/config.js, src/sim.js, src/builder.js).
import { SLIDERS as RUNNER } from '../runner/rules.js';
export * from '../runner/rules.js';
export const SLIDERS = { ...RUNNER, tip: { label: 'Leap tip time', unit: 's', min: 0.3, max: 1.2, step: 0.05, def: 0.6, note: 'How long the camera takes to tip from forward to looking down after the edge.' } };
export const defaults = () => Object.fromEntries(Object.entries(SLIDERS).map(([k, s]) => [k, s.def]));
export const C = {
  mid: 0.95,                            // m from the feet to the middle of the body, which is what falls
  hall: 30,                             // half the width and depth of the shaft: the freefall game's own size for a room with four walls (its last one)
  clear: 1.5,                           // seconds without obstacles after the edge, and again after the landing
  touch: 0.35, catch: 1,                // seconds a kick still works after you leave a wall, and from how far it works (m)
  kick: 44, kickTime: 0.6, kickBoost: 2, // m/s of a kick away from the wall, how long it carries you, and how many times the boost slider it adds to your speed
  away: 4,                              // m you have to leave a wall before you can kick off it again
  lean: 8 * Math.PI / 180, bend: 95,    // the landing face: how far it leans in where you touch it, and the radius of its curve (m)
  contact: 910, set: 17,                // m below the edge where the middle of the way in touches the face, and how far that is in front of the wall it grows out of
  mouth: 24, way: 12,                   // at the end of the narrowing: half the width, and the room left in front of the face (m)
  faceHalf: 34, leapBack: 0.4,          // half the width of the landing face, and seconds before the edge where a crash puts you back
};
export const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
