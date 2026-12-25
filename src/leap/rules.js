// One long leap: the numbers. Running is the rooftop runner's own (src/runner/rules.js). The flight takes its speed, steering and close calls from the freefall game (src/config.js).
// One set of rules: whatever happens to you, on a roof or in the air, is paid in the same money, the Boost size slider.
import { SLIDERS as RUNNER } from '../runner/rules.js';
import { TUNE } from '../config.js';
export * from '../runner/rules.js';
export const SLIDERS = {
  angle: { label: 'Flight angle', unit: '°', min: 45, max: 70, step: 1, def: 60, note: 'How steep you fly without steering. Up and down change it by 15 either way.' },
  canyon: { label: 'Canyon width', unit: 'm', min: 30, max: 70, step: 1, def: 44, note: 'From wall to wall.' },
  cam: { label: 'Camera distance', unit: 'm', min: 5, max: 14, step: 0.5, def: 8.5, note: 'Behind the runner. A quarter more in the flight.' },
  impact: { label: 'Impact strength', unit: '×', min: 0, max: 2, step: 0.1, def: 1, note: 'Freeze, camera dip, shake, dust and thump of a landing.' },
  ...RUNNER,
};
export const NEW = ['angle', 'canyon', 'cam', 'impact'], LOOKS = ['cam', 'impact']; // LOOKS: these do not change the level
export const defaults = () => Object.fromEntries(Object.entries(SLIDERS).map(([k, s]) => [k, s.def]));
export const RAD = Math.PI / 180;
export const PAY = { // times the boost slider, the same on the roofs and in the air. Close calls are the runner's own steps (R.near: 0.2, 0.35, 0.6)
  kick: 1, perfect: 1, slope: 1,        // a kick off a wall, a perfect landing, a jump that ends on a down slope
  glass: 2, scrape: -1,                 // breaking the billboard, brushing something
};
export const C = {
  mid: 0.95,                            // m from the feet to the middle of the body, which is what flies
  swing: 15 * RAD,                      // how far up and down change the angle
  steeper: 0.16,                        // share of the speed that the steepest angle adds, and the shallowest takes away
  span: TUNE.dive * TUNE.boost,         // m/s of earned speed that fit on top of the diving speed: the freefall game's full Slipstream
  skim: [0.05, 0.34],                   // Slipstream a second for flying close to something, from the freefall game
  settle: 0.16, turn: 130 * RAD,        // seconds for the angle to follow your thumb, and the fastest it turns
  length: 850,                          // m from the start of the diagonal to the landing
  band: 22, soft: 8, hard: 36,          // m above and below the diagonal where the angle starts to flatten out, over how many metres, and where every roof you can land on begins and ends
  touchLess: 24 * RAD, touchPast: 54,  // the two roofs along the way: how much less steep than the flight (40 degrees at most), and how far above the diagonal they let you go (m)
  narrow: 7, narrowSlope: 14 * RAD,     // the narrow sloped roof: width (m), steepness
  glass: 10, glassLong: 25,             // the billboard: width and length (m)
  flat: 0.75, stumble: 0.75,            // share of the speed you keep on a flat roof after the flight, and after bad timing
  perfect: 0.22, early: 0.9, late: 0.14, // seconds before touching down that count as perfect, and as too early; seconds after it that count as too late
  freeze: 0.08, grace: 0.5,             // seconds the world stands still on impact; seconds after it in which red only makes you stumble
  next: 1.5,                            // seconds from a landing to the next obstacle
  touch: 0.35, catch: 1, away: 4, kickTime: 0.6, // kicks in the flight, as in the merged prototype: seconds you still can after leaving a wall, from how far (m), how far you must leave a wall before the next, seconds one carries you
  leapBack: 0.4,                        // seconds before the edge where a crash puts you back
};
export const kickSpeed = T => T.canyon; // m/s: a kick carries you a bit over half the canyon, whatever its width (44 at 44 m, as in the merged prototype)
export const flySpeed = (dir, T) => TUNE.dive * (1 + C.steeper * Math.max(-1, Math.min(1, (dir - T.angle * RAD) / C.swing))); // m/s without anything earned
