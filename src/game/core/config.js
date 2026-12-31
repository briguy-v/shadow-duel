import { clamp } from './math.js';

export const WORLD = 1600, // the least a room's world measures; bigger rooms carry their own w and h
  CELL = 80,
  DT = 1 / 120,
  MAX_FRAME = 0.05;

// Attacks have a visible wind-up/sweep, a short recovery and exactly one hit per strike.
export const KATANA = {
  swingTime: 0.145,
  dualTime: 0.145,
  recovery: 0.055,
  dualRecovery: 0.03,
  length: 17.6, // enemy blades
  playerLength: 15, // yours is shorter: step in
  attackMultiplier: 1.46,
  readyMultiplier: 0.74,
  holdThreshold: 0.18,
};

// In game pixels per second: slightly slower and grippier than the previous build.
// A brief stance and one burst, with a cooldown so repeated presses don't
// overpower surface friction, wall-jump momentum, or ordinary running.
export const DASH = {
  doubleTapWindow: 0.31,
  startup: 0.07,
  active: 0.17,
  cooldown: 0,
  groundImpulse: 220,
  airImpulse: 155,
  maxSpeedMultiplier: 1.88,
  overspeedDecay: 3.2,
};

export const PHYS = {
  groundAccel: 570,
  airAccel: 399,
  groundMax: 230,
  airMax: 235,
  gravityCoefficient: 0.6101568,
  runRampSeconds: 0.88,
  slopeSpeedPenalty: 0.16,
  slopeAccelerationPenalty: 0.12,
  slopeGravityInfluence: 0.16,
  // Surface drag = base + coefficient * traction; solid ground stops promptly,
  // while ICE is intentionally as slippery as the previous all-ground physics.
  dragBase: 1.25,
  dragScale: 15.5,
  airDrag: 0.1,
  gravityHold: 770,
  gravityRelease: 1320,
  surfaces: { stone: 0.88, ice: 0.23, metal: 0.72, crumble: 0.6 },
  jumpSpeed: 372,
  wallJumpSpeed: 360,
  terminalSpeed: 770,
  wallChainTerminal: 660,
  wallJumpBoost: 140,
  gripSlide: 65,
  // Impact deaths require BOTH a dangerous actual descent AND an almost terminal landing.
  lethalDrop: 295,
  lethalSpeed: 565,
  // Rolls convert moderate impacts into forward movement, never protect from tall falls.
  rollMaxDrop: 220,
  rollMaxSpeed: 550,
};

export const STEALTH_SPEED_SCALE = 0.5,
  STEALTH_JUMP_SCALE = 0.7;

// Slide length scales continuously with the actual entry speed; unlike running,
// it applies very little friction and never clips the player's momentum.
export const SLIDE = {
  minDuration: 0.5,
  speedDuration: 0.35,
  maxDuration: 0.95,
  popDuration: 0.17,
  cooldown: 0.08,
  minSpeed: 92,
  stoneDrag: 0.73,
  iceDrag: 0.25,
  attackDuration: 0.14,
  attackRecovery: 0.05,
};

export const COMBAT = {
  singleRecovery: 0.04,
  perfectParry: 0.205,
  alertDuration: 3.4,
  rollWindow: 0.19,
  birdSlowDuration: 1.7,
  autoRollMinHorizontal: 115,
  autoRollMinImpact: 165,
  comboTapWindow: 0.35,
  airClashDistance: 49,
  styles: {
    normal: { duration: 0.145, recovery: 0.055 },
    parry: { duration: 0.24, recovery: 0.13 },
    range: { duration: 0.245, recovery: 0.085 },
    quick: { duration: 0.115, recovery: 0.035 },
    heavy: { duration: 0.31, recovery: 0.18 },
  },
};

// The panel below the game changes the live physics/combat model, not just
// animation playback. Values are stored locally and can be reset in one click.
export const DEFAULT_TUNING = Object.freeze({
  jumpHeight: 100,
  gravity: 90,
  horizontalControl: 100,
  swingSpeed: 100,
  swingRest: 40,
  comboSpeed: 100, // how fast one step of a combo follows another, and the blows with it
  comboBox: 150, // half the width, in milliseconds, of the box a press has to land in
});

export const TUNING_LIMITS = {
  jumpHeight: [40, 200],
  gravity: [40, 180],
  horizontalControl: [30, 250],
  swingSpeed: [50, 200],
  swingRest: [0, 500],
  comboBox: [60, 260],
  comboSpeed: [60, 160],
};

export const TUNING_STORAGE = 'shadowduel_tuning_v6';

export const TUNING = { ...DEFAULT_TUNING };

try {
  const saved = JSON.parse(localStorage.getItem(TUNING_STORAGE) || '{}');
  for (const key of Object.keys(DEFAULT_TUNING))
    if (Number.isFinite(Number(saved[key]))) TUNING[key] = clamp(Number(saved[key]), ...TUNING_LIMITS[key]);
} catch (_) {
  /* browser may disable local storage */
}

export function applyTuning() {
  // Independent axes: gravity controls downward acceleration ONLY.
  // Jump-height tunes launch impulse at reference gravity; changing gravity
  // does not secretly add jump force or alter left/right acceleration.
  PHYS.gravityCoefficient = 0.6101568 * (TUNING.gravity / 100); // default slider 90%, adjustable live
  const heightScale = TUNING.jumpHeight / 100;
  PHYS.jumpSpeed = 372 * Math.sqrt(heightScale);
  PHYS.wallJumpSpeed = 360 * Math.sqrt(heightScale);
  COMBAT.singleRecovery = TUNING.swingRest / 1000;
}

export function updateTuning(key, value, persist = true) {
  if (!Object.hasOwn(TUNING_LIMITS, key)) return;
  const n = Number(value);
  if (!Number.isFinite(n)) return;
  TUNING[key] = clamp(n, ...TUNING_LIMITS[key]);
  applyTuning();
  if (persist)
    try {
      localStorage.setItem(TUNING_STORAGE, JSON.stringify(TUNING));
    } catch (_) {}
}

export function resetTuning() {
  Object.assign(TUNING, DEFAULT_TUNING);
  applyTuning();
  try {
    localStorage.removeItem(TUNING_STORAGE);
  } catch (_) {}
}

applyTuning();
