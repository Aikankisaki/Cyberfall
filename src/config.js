export const DT = 1 / 120;
export const HAZARD = 0xff3412;          // the one warning color. Never use it, or a hue near it, elsewhere.
export const TUNE = {
  dive: 62, wing: 30, boost: 0.35,       // m/s, m/s, extra share of speed at full Slipstream
  steer: 26, wingSteer: 31,              // sideways m/s
  weight: 0.13, wingWeight: 0.065,       // seconds to settle
  skim: 3.6,                             // metres from a surface that counts as skimming
  gain: 1, drain: 1,
  view: 74, viewSpeed: 16, bank: 1, look: 0.6, shake: 1,
};
export const PR = 0.8;                   // player radius
export const REWIND = 2.6;               // seconds higher after a crash
export const FREEZE_CRASH = 0.12, REWIND_TIME = 0.4;
