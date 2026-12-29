import { TAU, clamp, lerp } from './math.js';
import { Momentum } from './momentum.js';
import { phaseOf } from './moves.js';

// Poses for the bare-handed moves in karate.js.
// Each is [head, neck, hip, front knee, front foot, rear knee, rear foot,
//          front elbow, front hand, rear elbow, rear hand], facing right.
// A fighter's guard: chin down, elbows in, both fists by the face, weight on the front foot.
const STANCE = [[1, -10], [0, -4], [-1, 6], [6, 8], [9, 14], [-6, 9], [-10, 14], [7, 0], [10, -9], [3, 1], [5, -9]]; // prettier-ignore
const POSES = {
  // Straight from the chin, shoulder up to cover it, the other fist staying home.
  jab: [
    [[1, -10], [0, -4], [-1, 6], [6, 8], [9, 14], [-6, 9], [-10, 14], [5, -1], [8, -9], [2, 1], [5, -9]],
    [[3, -9], [4, -4], [1, 6], [8, 8], [13, 14], [-4, 9], [-10, 13], [14, -7], [24, -9], [3, 1], [6, -9]],
  ], // prettier-ignore
  // The back hip comes through and the heel leaves the floor; the head slips off the line.
  reverse: [
    [[0, -9], [-1, -4], [-2, 7], [6, 9], [10, 14], [-6, 11], [-10, 14], [6, 0], [9, -9], [-5, -1], [0, -8]],
    [[8, -7], [7, -4], [3, 6], [11, 8], [14, 14], [-3, 9], [-9, 12], [6, 1], [9, -8], [17, -6], [28, -8]],
  ], // prettier-ignore
  roundhouse: [
    [[-2, -11], [-1, -4], [0, 4], [1, 9], [0, 14], [8, -2], [3, 5], [5, -1], [8, -6], [-5, 1], [-1, -4]],
    [[-10, -9], [-7, -3], [0, 3], [1, 9], [1, 14], [13, -4], [27, -11], [-3, 1], [2, -3], [-12, 1], [-16, 5]],
  ], // prettier-ignore
  sidekick: [
    [[-4, -11], [-3, -4], [0, 4], [9, -3], [6, 5], [-1, 9], [-2, 14], [1, 0], [5, -5], [-7, 1], [-5, -4]],
    [[-13, -7], [-9, -2], [0, 3], [14, 0], [30, -3], [0, 9], [-1, 14], [-5, 3], [1, 0], [-14, 2], [-18, 5]],
  ], // prettier-ignore
  flyingkick: [
    [[-1, -11], [-1, -4], [0, 4], [8, -1], [6, 6], [5, 9], [-2, 10], [4, -2], [8, -6], [-6, 0], [-9, 4]],
    [[-8, -11], [-6, -4], [0, 3], [14, 3], [29, 5], [7, 8], [0, 11], [-1, -3], [5, -7], [-13, -2], [-17, 3]],
  ], // prettier-ignore
  legsweep: [
    [[-3, -4], [-2, 2], [0, 8], [7, 6], [6, 12], [-5, 9], [-4, 14], [3, 5], [7, 3], [-6, 7], [-9, 12]],
    [[-8, -1], [-5, 4], [0, 9], [14, 11], [30, 13], [-3, 8], [-6, 14], [0, 6], [5, 3], [-10, 9], [-13, 14]],
  ], // prettier-ignore
  // Elbow level with the fist, the whole trunk turning under it.
  hook: [
    [[3, -8], [1, -3], [-1, 7], [7, 9], [11, 14], [-6, 10], [-10, 14], [-4, -3], [-3, -10], [4, 1], [7, -8]],
    [[4, -10], [4, -4], [2, 6], [8, 7], [12, 13], [-4, 10], [-9, 14], [15, -9], [21, -11], [1, 1], [4, -9]],
  ], // prettier-ignore
  bodyhook: [
    [[4, -4], [2, 1], [-1, 9], [8, 9], [11, 14], [-7, 11], [-11, 14], [-4, 4], [-2, -2], [5, 5], [8, -3]],
    [[7, -5], [5, 1], [1, 9], [10, 9], [14, 14], [-6, 11], [-12, 14], [14, 4], [21, 1], [4, 5], [8, -4]],
  ], // prettier-ignore
  uppercut: [
    [[4, -6], [2, -1], [-1, 9], [8, 9], [11, 14], [-6, 11], [-10, 14], [7, 2], [10, -6], [-3, 7], [5, 9]],
    [[2, -12], [3, -5], [3, 5], [8, 8], [11, 14], [-1, 9], [-6, 13], [4, 0], [6, -8], [14, -5], [15, -17]],
  ], // prettier-ignore
  overhand: [
    [[-1, -9], [-2, -3], [-3, 7], [6, 9], [10, 14], [-6, 11], [-10, 14], [6, 0], [9, -8], [-9, -9], [-6, -16]],
    [[11, -4], [9, 0], [3, 7], [12, 8], [16, 14], [-3, 10], [-10, 12], [6, 5], [9, -3], [16, -12], [26, -5]],
  ], // prettier-ignore
  // Coiled over the back leg, fist by the knee, and then everything at once.
  bigupper: [
    [[5, -2], [2, 3], [-2, 10], [8, 9], [11, 14], [-8, 10], [-10, 14], [8, 4], [11, -2], [-6, 10], [2, 13]],
    [[0, -14], [2, -7], [3, 3], [8, 7], [9, 13], [0, 9], [-3, 15], [3, -1], [3, -8], [12, -11], [12, -24]],
  ], // prettier-ignore
  riser: [
    [[3, -6], [1, 0], [-1, 8], [8, 6], [7, 13], [-6, 9], [-9, 14], [6, 2], [9, -5], [-3, 6], [4, 8]],
    [[-1, -13], [1, -7], [1, 3], [8, 2], [5, 9], [-2, 9], [-5, 15], [2, -1], [1, -7], [8, -14], [7, -26]],
  ], // prettier-ignore
  skypunch: [
    [[1, -9], [0, -3], [-1, 6], [7, 6], [6, 13], [-5, 8], [-8, 14], [6, 0], [8, -9], [-3, 4], [3, 1]],
    [[-3, -12], [0, -7], [0, 4], [7, 3], [5, 10], [-3, 9], [-6, 15], [-6, -1], [1, -6], [5, -16], [4, -28]],
  ], // prettier-ignore
  stomp: [
    [[1, -9], [0, -4], [0, 4], [8, -2], [7, 6], [4, 0], [0, 6], [7, 0], [10, -7], [-6, 0], [-10, -5]],
    [[-4, -10], [-2, -5], [0, 3], [2, 12], [3, 23], [8, 0], [4, 6], [6, -5], [11, -12], [-8, -4], [-14, -9]],
  ], // prettier-ignore
  // Drawn upright: the body's own turn carries the foot over the top.
  flipkick: [
    [[3, -7], [1, -2], [-1, 5], [8, 1], [5, 7], [6, 3], [2, 9], [4, 2], [8, -3], [-3, 3], [1, 6]],
    [[-4, -10], [-2, -4], [0, 4], [13, 0], [27, -4], [7, 4], [3, 10], [-7, -1], [-13, 2], [-9, 0], [-14, 5]],
  ], // prettier-ignore
  teep: [
    [[-1, -10], [-1, -4], [0, 4], [10, -3], [8, 5], [-1, 9], [-2, 14], [6, -1], [9, -8], [1, 1], [4, -8]],
    [[-10, -9], [-7, -3], [0, 3], [15, 0], [31, -1], [-1, 9], [-2, 14], [-1, 1], [3, -5], [-10, 2], [-13, 6]],
  ], // prettier-ignore
  lowkick: [
    [[-1, -10], [-1, -4], [0, 5], [2, 9], [2, 14], [-4, 9], [-10, 11], [6, 0], [9, -8], [0, 1], [3, -8]],
    [[-5, -10], [-4, -4], [0, 4], [0, 9], [0, 14], [13, 7], [25, 10], [4, 0], [8, -8], [-10, 1], [-15, 4]],
  ], // prettier-ignore
  headkick: [
    [[-3, -10], [-2, -4], [0, 4], [0, 9], [-1, 14], [9, -2], [3, 5], [5, 0], [9, -7], [-6, 0], [-2, -6]],
    [[-13, -5], [-9, -1], [0, 3], [1, 9], [1, 14], [11, -9], [22, -20], [-3, 3], [1, -3], [-14, 4], [-17, 9]],
  ], // prettier-ignore
  elbow: [
    [[1, -11], [1, -4], [0, 6], [7, 8], [12, 14], [-5, 10], [-11, 14], [-5, -4], [0, -10], [2, 2], [7, -4]],
    [[8, -10], [6, -4], [3, 6], [11, 8], [15, 14], [-3, 10], [-10, 14], [18, -8], [9, -8], [3, 1], [8, -3]],
  ], // prettier-ignore
  spinelbow: [
    [[-2, -10], [-1, -4], [0, 6], [6, 9], [9, 14], [-5, 9], [-9, 14], [5, 0], [1, -6], [-6, 0], [-1, -5]],
    [[4, -11], [3, -4], [1, 6], [10, 8], [14, 14], [-5, 10], [-11, 14], [-6, -3], [-1, -8], [19, -9], [10, -10]],
  ], // prettier-ignore
  superman: [
    [[-1, -10], [-1, -3], [-1, 6], [8, 2], [5, 9], [-6, 10], [-11, 13], [6, 0], [10, -6], [-9, -2], [-7, -9]],
    [[11, -10], [8, -4], [-2, 2], [5, 6], [-2, 11], [-11, 3], [-21, 5], [2, 1], [7, -4], [17, -7], [28, -9]],
  ], // prettier-ignore
  kick: [
    [[-3, -11], [-2, -4], [0, 4], [0, 9], [-1, 14], [9, 1], [3, 8], [5, 0], [9, -6], [-7, -1], [-3, -6]],
    [[-9, -9], [-6, -3], [0, 3], [0, 9], [0, 14], [13, -2], [28, -4], [1, 1], [5, -5], [-12, 2], [-16, 7]],
  ], // prettier-ignore
  knee: [
    [[2, -11], [2, -4], [0, 6], [5, 9], [8, 14], [-6, 10], [-12, 14], [11, -8], [16, -11], [9, -6], [15, -8]],
    [[-1, -13], [0, -5], [3, 3], [1, 9], [0, 14], [17, -3], [10, 6], [9, -5], [14, -2], [7, -3], [13, 1]],
  ], // prettier-ignore
  backkick: [
    [[-4, -10], [-3, -4], [0, 4], [9, -2], [5, 5], [-1, 9], [-2, 14], [1, 1], [5, -4], [-7, 1], [-5, -4]],
    [[-15, -4], [-10, -1], [0, 3], [14, 0], [31, -3], [0, 9], [-1, 14], [-6, 5], [-1, 3], [-16, 3], [-20, 7]],
  ], // prettier-ignore
  axekick: [
    [[-8, -9], [-5, -3], [0, 5], [-1, 10], [-1, 14], [6, -8], [11, -25], [1, 1], [5, -4], [-11, 1], [-15, 5]],
    [[4, -11], [3, -4], [1, 6], [-3, 10], [-7, 14], [14, 4], [26, 8], [-2, 1], [1, -5], [8, 2], [4, 7]],
  ], // prettier-ignore
  // Hands to the floor, and the heel comes over his own head from behind.
  scorpion: [
    [[7, -5], [4, 0], [-1, 5], [4, 9], [7, 14], [-9, 5], [-17, 0], [8, 4], [12, 7], [3, 7], [8, 10]],
    [[13, 5], [9, 5], [1, -2], [2, 7], [3, 14], [2, -17], [21, -19], [15, 9], [18, 14], [9, 10], [12, 14]],
  ], // prettier-ignore
  flyround: [
    [[-1, -11], [-1, -4], [0, 4], [6, 6], [1, 10], [9, 0], [4, 7], [5, 0], [9, -5], [-7, -2], [-5, -7]],
    [[-9, -9], [-6, -3], [0, 3], [5, 8], [-3, 11], [14, -3], [28, -6], [0, 0], [4, -6], [-13, -2], [-18, 2]],
  ], // prettier-ignore
  flyknee: [
    [[1, -11], [0, -4], [0, 5], [8, 2], [5, 9], [-6, 9], [-12, 11], [8, -7], [13, -11], [-6, -1], [-9, 4]],
    [[1, -14], [1, -6], [2, 3], [17, -3], [11, 7], [-5, 8], [-15, 9], [-5, -1], [-9, 5], [8, -9], [13, -15]],
  ], // prettier-ignore
  grab: [null, [[5, -10], [4, -4], [0, 7], [8, 8], [12, 14], [-5, 10], [-11, 14], [11, -6], [20, -7], [10, -1], [19, -3]]], // prettier-ignore
};
// Both hands behind the neck; then one of them free, or the knee up between.
const HELD = [[5, -10], [4, -4], [0, 7], [8, 9], [11, 14], [-5, 10], [-11, 14], [11, -7], [17, -11], [10, -3], [16, -7]]; // prettier-ignore
const HELD_BLOWS = {
  punch: [
    [[4, -10], [3, -4], [-1, 7], [8, 9], [11, 14], [-5, 10], [-11, 14], [11, -7], [17, -11], [-7, 1], [-4, -6]],
    [[7, -9], [6, -4], [2, 6], [9, 9], [12, 14], [-3, 10], [-10, 14], [11, -7], [16, -11], [11, 1], [21, -5]],
  ],
  knee: [
    [[4, -10], [3, -4], [-2, 7], [7, 9], [10, 14], [-9, 9], [-15, 13], [11, -7], [17, -10], [10, -3], [16, -7]],
    [[-1, -12], [1, -5], [4, 4], [17, -3], [11, 7], [-1, 10], [-4, 14], [11, -7], [16, -9], [10, -4], [15, -6]],
  ],
}; // prettier-ignore
function clinchRig({ blow }) {
  if (!blow) return rig(HELD);
  const knee = blow.kind === 'knee',
    [back, out] = HELD_BLOWS[blow.kind],
    lands = knee ? 0.09 : 0.05,
    over = knee ? 0.29 : 0.17;
  if (blow.t < lands * 0.5) return rig(mix(HELD, back, blow.t / (lands * 0.5)));
  if (blow.t < lands) return rig(mix(back, out, (blow.t - lands * 0.5) / (lands * 0.5)));
  return rig(mix(out, HELD, Momentum.smooth(clamp((blow.t - lands) / (over - lands), 0, 1))));
}
const mix = (a, b, k) => a.map((q, i) => q.map((v, j) => lerp(v, b[i][j], k)));
const rig = ([head, neck, hip, k1, f1, k2, f2, e1, h1, e2, h2]) => ({
  head,
  neck,
  hip,
  legs: [
    [hip, k1, f1],
    [hip, k2, f2],
  ],
  arms: [
    [neck, e2, h2],
    [neck, e1, h1],
  ],
});

// Never quite still: he bounces, sways, and every so often slips his head off the line.
export function fightingStance(time) {
  const bob = Math.abs(Math.sin(time * 5)) * 1.3,
    sway = Math.sin(time * 1.7) * 1.2,
    slip = Math.max(0, Math.sin(time * 0.9) - 0.75) * 9;
  return rig(
    STANCE.map(([x, y], i) => {
      if (i === 4) return [x, y];
      if (i === 6) return [x, y - (bob > 1 ? 0.6 : 0)];
      const high = i < 2 || i > 6;
      return [x + (high ? sway + slip * 0.6 : 0), y - bob * 0.8 + (high ? slip * 0.7 : 0)];
    }),
  );
}
export const loadStance = (charge, time) =>
  rig(
    mix(STANCE, POSES.bigupper[0], Momentum.smooth(Math.min(1, charge * 1.8))).map(([x, y], i) =>
      i === 4 || i === 6 ? [x, y] : [x + Math.sin(time * 60 + i) * charge * 0.45, y],
    ),
  );
// Heels over head, in the way he is facing or against it.
export const handFlip = ({ move, t }) =>
  move.flip
    ? move.flip * TAU * Momentum.smooth(clamp((t - move.windup * 0.6) / (move.active + move.recover * 0.7), 0, 1))
    : 0;
// The long guard's little brother: forearms by the head, lead shin raised to check a kick.
export const blockStance = (strain) =>
  rig([[-1, -10], [-1, -4], [-1, 5], [9, 3], [7, 10], [-4, 10], [-6, 14], [8, -3 + strain], [6, -13], [4, -1 + strain], [3, -12]]); // prettier-ignore
export const handSpin = ({ move, t }) =>
  Math.cos(Momentum.smooth(clamp(t / (move.windup + move.active * 0.5), 0, 1)) * (move.spin || 0) * TAU);

export function handRig(a) {
  const { move, t, target } = a.hand,
    { name, k } = phaseOf(move, t);
  if (move.name === 'clinch') return clinchRig(a.hand);
  if (target) return holdRig(a, target, name === 'recover' ? k : 0);
  const [chamber, strike] = POSES[move.name],
    ready = chamber || mix(STANCE, strike, -0.12),
    last = a.hand.from && POSES[a.hand.from.name],
    start = last ? mix(last[1], STANCE, Momentum.smooth(a.hand.from.k)) : STANCE;
  if (name === 'windup') return rig(mix(start, ready, Momentum.smooth(k)));
  // Snap out early in the strike, then hold it for the eye to catch.
  if (name === 'active') return rig(mix(ready, strike, 1 - (1 - Math.min(1, k * (move.active > 0.3 ? 5 : 2))) ** 3));
  return rig(mix(strike, STANCE, Momentum.smooth(k)));
}
// His half of each takedown. `body` moves and turns the whole figure (it slides nothing in
// the game itself); times run 0 to 1 while they are going down, then 1 to 2 getting up.
//   poses  [time, pose]      legs  [time, knee, foot], with both hands kept on them
//   body   [time, turn, x, y]
const HUG = [[6, -8], [3, -4], [3, 5], [8, 9], [9, 14], [-3, 10], [-5, 14], [12, -3], [17, 1], [11, 1], [16, 4]]; // prettier-ignore
const HOLD_ART = {
  throw: {},
  stomach: {
    poses: [
      [0, [[-3, -9], [-1, -3], [0, 6], [9, 0], [14, -3], [5, 10], [4, 14], [6, -4], [14, -8], [5, -1], [14, -4]]],
      [0.4, [[-6, -7], [-3, -2], [0, 5], [11, 1], [20, 0], [8, 8], [10, 2], [5, -5], [15, -7], [4, -2], [15, -4]]],
      [0.8, [[-7, -6], [-4, -2], [0, 5], [13, 2], [28, 0], [8, 8], [11, 2], [6, -5], [17, -5], [5, -2], [16, -3]]],
      [1.4, [[4, -7], [0, -4], [-1, 5], [8, 1], [5, 7], [7, 3], [3, 9], [6, 0], [9, 5], [4, 2], [7, 7]]],
    ],
    body: [[0, 0, 0, 0], [0.35, -1.2, 0, 7], [1, -2.1, -2, 7], [1.5, -4.6, -8, 5], [2, -TAU, 0, 0]],
  },
  backthrow: {
    poses: [[0, HUG], [1, [[2, -11], [0, -5], [4, 4], [9, 8], [4, 14], [1, 9], [-6, 13], [8, -8], [14, -10], [7, -5], [13, -6]]]],
    body: [[0, 0, 0, 0], [0.25, 0.12, 2, 1], [1, -1.35, -13, 9], [2, 0, 0, 0]],
  },
  reap: {
    legs: [[0, [9, 5], [13, 9]], [0.35, [14, 3], [23, 5]], [1, [8, 9], [-9, 5]]],
    body: [[0, 0, 0, 0], [0.4, -0.1, 3, 0], [1, 0.32, 6, 0], [2, 0, 0, 0]],
  },
  footsweep: {
    legs: [[0, [7, 9], [8, 14]], [0.6, [13, 11], [25, 13]], [1, [14, 8], [28, 8]]],
    body: [[0, 0, 0, 0], [0.7, -0.22, -2, 0], [2, 0, 0, 0]],
  },
  scissor: {
    poses: [
      [0, [[-8, -7], [-5, -2], [0, 4], [9, -3], [15, -5], [8, 7], [12, 11], [-6, 5], [-7, 12], [-9, 3], [-12, 11]]],
      [0.35, [[-13, -3], [-8, 0], [0, 3], [11, -3], [25, -5], [10, 7], [23, 9], [-9, 7], [-10, 13], [-13, 4], [-17, 12]]],
      [1, [[-13, 1], [-8, 3], [0, 7], [11, 3], [25, 5], [11, 9], [23, 12], [-9, 9], [-10, 14], [-13, 7], [-17, 13]]],
    ],
    body: [[0, 0, 0, -3], [0.35, 0, 3, -5], [1, 0, 3, 1], [2, 0, 0, 0]],
  },
  guillotine: {
    poses: [
      [0, [[6, -9], [3, -4], [0, 5], [9, 1], [7, 8], [-3, 9], [-8, 13], [10, -6], [15, -10], [9, -4], [15, -7]]],
      [0.2, [[9, -13], [6, -8], [2, 2], [13, -1], [23, 3], [12, 5], [22, 8], [13, -5], [20, -9], [12, -8], [19, -6]]],
      [0.7, [[7, -13], [4, -8], [1, 2], [13, -2], [23, 3], [12, 5], [22, 8], [12, -5], [17, -10], [10, -10], [16, -7]]],
      [1, [[-10, -2], [-5, 1], [2, 5], [12, -4], [21, 2], [13, 2], [23, 7], [2, -5], [9, -3], [0, -3], [7, 1]]],
    ],
    body: [[0, 0, 0, 0], [0.2, 0.1, 4, -8], [0.7, -0.15, 3, -6], [1, -0.1, -2, 6], [2, 0, 0, 0]],
  },
}; // prettier-ignore
// Between the two keys either side of `at`, numbers and points alike.
function between(keys, at) {
  const i = keys.findIndex(([t]) => t > at);
  if (i < 0) return keys.at(-1).slice(1);
  if (!i) return keys[0].slice(1);
  const [a, b] = [keys[i - 1], keys[i]],
    k = Momentum.smooth((at - a[0]) / (b[0] - a[0])),
    blend = (u, v) => (Array.isArray(u) ? u.map((q, n) => blend(q, v[n])) : u + (v - u) * k);
  return blend(a.slice(1), b.slice(1));
}
const holdTime = ({ move, t }) => {
  const { name, k } = phaseOf(move, t);
  return name === 'windup' ? 0 : name === 'active' ? k : 1 + k;
};
export function holdBody(hand) {
  const body = hand.target && HOLD_ART[hand.move.name]?.body;
  return body ? between(body, holdTime(hand)) : null;
}
function holdRig(a, n, rise) {
  const art = HOLD_ART[a.hand.move.name],
    at = holdTime(a.hand);
  if (art.poses) return rig(mix(between(art.poses, at)[0], STANCE, Momentum.smooth(Math.max(0, rise * 2 - 1))));
  return throwRig(a, n, rise, art.legs && between(art.legs, at));
}
// Hips low, both hands on whoever is going over.
function throwRig(a, n, rise, leg) {
  const face = a.face || 1,
    x = clamp(((n.x - a.x) * face) / 0.82, -17, 17),
    y = clamp((n.y - a.y) / 0.82, -23, 10),
    bend = x * 0.35,
    pose = [
      [bend, -8],
      [bend * 0.7, -2],
      [-bend * 0.3, 7],
      [7, 9],
      [10, 14],
      [-7, 9],
      [-10, 14],
      [(bend * 0.7 + x) / 2 + 2, (y - 2) / 2 - 2],
      [x, y],
      [(bend * 0.7 + x) / 2 - 2, (y - 2) / 2 + 2],
      [x - 2, y + 3],
    ];
  if (leg) [pose[3], pose[4]] = leg;
  return rig(mix(pose, STANCE, Momentum.smooth(rise)));
}
