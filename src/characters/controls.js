// Lines for the list under the board that more than one character needs.
export const MOVE = [
  ['← →', 'MOVE'],
  ['← ← · → →', 'DASH'],
  ['↑ / SPACE', 'JUMP'],
  ['↓ RUNNING', 'SLIDE'],
];
export const BLADE = [
  ['S', 'CUT, IN RHYTHM'],
  ['↑ S', 'HIGH'],
  ['↓ S', 'LOW'],
  ['HOLD S', 'HEAVY CUT'],
  ['A', 'GUARD, PARRY'],
  ['A, JUST IN TIME', 'PARRY AND CUT BACK'],
  ['A + D', 'BOOT'],
];
export const HANDS = [
  ...MOVE,
  ['S', 'PUNCH'],
  ['D', 'KICK'],
  ['↑ / ↓ S OR D', 'RISING / LOW'],
  ['HOLD S', 'BIG UPPERCUT'],
  ['A, UP CLOSE', 'GRAB'],
  ['HOLDING: S D', 'PUNCH, KNEE'],
  ['HOLDING: A', 'THROW'],
  ['HOLD A', 'BLOCK'],
  ['A + D', 'SWEEP'],
];
// Anyone holding a sword that is not his.
export const BORROWED = [...MOVE, ...BLADE, ['D', 'THROW IT']];
