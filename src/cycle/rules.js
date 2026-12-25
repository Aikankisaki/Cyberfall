// Run, drop, run: the numbers. Everything about running is the rooftop runner's own (src/runner/rules.js), everything about falling the freefall game's (src/config.js).
import { SLIDERS as RUNNER } from '../runner/rules.js';
export * from '../runner/rules.js';
export const SLIDERS = { ...RUNNER, tip: { label: 'Leap tip time', unit: 's', min: 0.3, max: 1.2, step: 0.05, def: 0.6, note: 'How long the camera takes to tip from forward to looking down after the edge.' } };
export const defaults = () => Object.fromEntries(Object.entries(SLIDERS).map(([k, s]) => [k, s.def]));
export const C = {
  mid: 0.95,                            // m from the feet to the middle of the body, which is what falls
  half: 18, open: 32,                   // half the width between the side walls, and where they are still open (m)
  pace: { open: 1.16, walls: 1.04 },    // the freefall game's own paces: open air is faster than between two walls
  clear: 1.5,                           // seconds without obstacles after the edge, and again after the landing
  touch: 0.35, catch: 1,                // seconds a kick works after touching a safe wall, and from how far you touch it (m)
  kick: 44, kickBoost: 2,               // sideways m/s of a kick, and how many times the boost slider it adds
  away: 4,                              // m you have to leave a wall before you can touch it again
  lean: 8 * Math.PI / 180, bend: 95,    // the landing face: how far it leans out where you touch it, and the radius of its curve (m)
  contact: 965, set: 17,                // m below the edge where you touch the face, and how far that is in front of the tower you left
  faceHalf: 34, leapBack: 0.4,          // half the width of the landing face, and seconds before the edge where a crash puts you back
};
export const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
