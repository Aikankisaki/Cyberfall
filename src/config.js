export const DT = 1 / 120;
export const HAZARD = 0xff3412;          // the one warning color. Never use it, or a hue near it, elsewhere.
export const TUNE = {
  dive: 62, wing: 30, boost: 0.35,       // m/s, m/s, extra share of speed at full Slipstream
  steer: 26, wingSteer: 31,              // sideways m/s
  weight: 0.13, wingWeight: 0.065,       // seconds to settle
  skim: 4.2,                             // metres from a surface that counts as skimming
  gain: 1, drain: 1,
  view: 74, viewSpeed: 21, bank: 1, look: 0.6, shake: 1,
};
// Near misses: how close (0-1) each step starts, what it pays, how much Slipstream it adds. In a row they pay more.
export const NEAR = [[0.12, 40, 0.05, 'Near'], [0.5, 90, 0.1, 'Close'], [0.8, 200, 0.17, 'Razor']];
export const CHAIN = { time: 2.6, step: 0.25, max: 7 };   // seconds to find the next one, extra pay per link, links that count
export const WALL = { rate: 3.5, ramp: 2.2, top: 2.5, min: 0.7, grace: 0.45, full: 260, rest: 1.2 }; // points per metre, seconds per step up, highest step, shortest run (s), gap you may cross (s), longest run one wall pays (m), seconds away before it pays again
export const PR = 0.8;                   // player radius
export const REWIND = 2.6;               // seconds higher after a crash
export const FREEZE_CRASH = 0.12, REWIND_TIME = 0.4;
