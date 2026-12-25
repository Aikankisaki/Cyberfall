// Rooftop runner prototype: numbers and the jump formulas. The level is measured with the same formulas the runner moves by.
import { TUNE } from '../config.js';
export { DT } from '../config.js';
export const TOP = 90;                  // m/s, never faster
export const SLIDERS = {
  run: { label: 'Run speed', unit: 'm/s', min: 25, max: 60, step: 1, def: 40, note: 'Speed at the start. You are never slower than this.' },
  jump: { label: 'Jump height', unit: 'm', min: 2.5, max: 8, step: 0.1, def: 4, note: 'Higher also means longer.' },
  gravity: { label: 'Gravity', unit: 'm/s²', min: 14, max: 45, step: 0.5, def: 25, note: 'Higher: shorter, snappier jumps.' },
  wall: { label: 'Wall run time', unit: 's', min: 0.4, max: 2, step: 0.05, def: 0.8, note: 'How long a wall holds you.' },
  air: { label: 'Air steering', unit: 'm/s', min: 4, max: 24, step: 0.5, def: 13, note: 'Sideways speed in a jump. Big drops use one and a half times this.' },
  kick: { label: 'Kick distance', unit: 'm', min: 4, max: 16, step: 0.5, def: 8, note: 'How far a jump off a wall carries you sideways. Paired walls move with it.' },
  boost: { label: 'Boost size', unit: 'm/s', min: 0, max: 15, step: 0.5, def: 4, note: 'For landing on a down slope. Close calls give 20 to 60 % of it.' },
};
export const defaults = () => Object.fromEntries(Object.entries(SLIDERS).map(([k, s]) => [k, s.def]));
export const R = {
  body: 0.5, tall: 1.8, low: 1,         // body radius, height running, height sliding (m)
  steer: 20, weight: 0.1,               // sideways m/s on roofs, and seconds to settle on roofs and in jumps. In the air: the slider
  dropSteer: 1.5, dropWeight: TUNE.weight, fall: TUNE.dive, // in a big drop: times the air steering; the rest straight from the freefall game
  diveFall: 85, dive: 2,                // m/s and times gravity while diving
  slope: 0.1, slide: 0.3, falling: 0.3, // share of gravity a slope turns into speed, the same while sliding, m/s gained per second of falling
  coyote: 0.15, buffer: 0.15,           // seconds a jump still works after an edge, and still counts before a landing
  ledge: 1.5, miss: 4,                  // m below an edge that still counts as reaching it, and that counts as a miss
  reach: 4, kickHold: 0.5, kickPush: 0.3,         // wall: catches you from this far (m), seconds a kick carries you, share of the boost it adds
  kickFrom: 0.2,                        // a kick pressed sooner than this after catching the wall waits until then
  near: [0.2, 0.35, 0.6],               // share of the boost for Near, Close, Razor
  bigFall: 20, heavy: 0.85,             // m, and the share of speed kept when that ends on flat ground
  restart: 0.25,                        // seconds from failing to running again
};
export const kickV = t => t.kick / (R.kickHold + R.weight); // sideways m/s that carry you that far
export const jumpV = t => Math.sqrt(2 * t.gravity * t.jump);
export const airTime = (t, down = 0) => { const v = jumpV(t); return (v + Math.sqrt(Math.max(0, v * v + 2 * t.gravity * down))) / t.gravity; }; // from a jump to landing this much lower
export const fallen = (t, s, g = t.gravity, top = R.fall) => { const k = top / g; return s < k ? g * s * s / 2 : g * k * k / 2 + top * (s - k); }; // m fallen after s seconds, stepping off an edge
