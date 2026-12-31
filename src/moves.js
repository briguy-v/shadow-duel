// Every sword move in the game, for the player and for enemies alike.
// Collision and drawing both read strokeAt(), so what you see is what hits.
//
// Times are seconds. Angles are radians relative to the way the fighter faces:
// 0 points forward, negative is up, positive is down.
//   posture  damage dealt to a guard        cost  guard the player loses by blocking it
//   height   high = slide under, low = jump over, mid = neither
//   heavy    cannot be blocked, only parried on time or avoided (drawn red)
import { KATANA } from './config.js';
import { TAU, clamp, lerp } from './math.js';
import { Momentum } from './momentum.js';

const move = (name, data) => ({
  name,
  family: 'ground',
  windup: 0.05,
  active: 0.09,
  recover: 0.12,
  from: -2,
  to: 0.6,
  thrust: 0,
  step: 0,
  lean: 0.2,
  posture: 20,
  damage: 1,
  knock: 60,
  lift: 0,
  height: 'mid',
  cost: 30,
  ...data,
});
const table = (list) => Object.fromEntries(list.map(([name, data]) => [name, move(name, data)]));

export const PLAYER_MOVES = table([
  // Three-hit ground string: down across, back up, then a committed drive.
  ['cut', { from: -2.2, to: 0.75, step: 45, next: 'backhand', posture: 12 }],
  // The cowboy. These are only the arm: the bullet is on its own once it has left (guns.js).
  [
    'shot',
    { family: 'shot', shot: true, windup: 0.01, active: 0.05, recover: 0.12, posture: 34, knock: 110, lean: -0.12 },
  ],
  ['deadeye', { family: 'shot', shot: true, windup: 0.05, active: 0.05, recover: 0.2, posture: 80, damage: 2, knock: 230, lean: -0.2 }], // prettier-ignore
  ['pointblank', { family: 'shot', shot: true, windup: 0.02, active: 0.05, recover: 0.2, posture: 70, damage: 2, knock: 300, lean: -0.25 }], // prettier-ignore
  ['blast', { family: 'shot', shot: true, windup: 0.01, active: 0.06, recover: 0.34, posture: 70, damage: 1, knock: 330, lean: -0.3 }], // prettier-ignore
  ['spray', { family: 'shot', shot: true, windup: 0.005, active: 0.03, recover: 0.05, posture: 16, knock: 45, lean: -0.1 }], // prettier-ignore
  // The other end of the gun.
  ['pistolwhip', { family: 'butt', butt: true, windup: 0.06, active: 0.09, recover: 0.13, from: -2.3, to: 0.7, thrust: 4, step: 90, posture: 26, knock: 70, lean: 0.25 }], // prettier-ignore
  ['backwhip', { family: 'butt', butt: true, windup: 0.05, active: 0.09, recover: 0.14, from: 1.4, to: -1.4, thrust: 4, step: 90, posture: 28, knock: 80, lean: 0.1 }], // prettier-ignore
  ['hammer', { family: 'butt', butt: true, windup: 0.13, active: 0.1, recover: 0.24, from: -2.8, to: 1, thrust: 6, step: 130, posture: 80, damage: 2, knock: 150, lean: 0.45, finish: true }], // prettier-ignore
  ['spinwhip', { family: 'butt', butt: true, windup: 0.06, active: 0.17, recover: 0.2, from: -3.6, to: 2, thrust: 8, step: 160, posture: 55, damage: 2, knock: 220, flat: true, around: true, spin: 1, finish: true }], // prettier-ignore
  ['buttlunge', { family: 'butt', butt: true, windup: 0.05, active: 0.13, recover: 0.16, from: -0.3, to: 0.1, thrust: 12, step: 290, posture: 45, knock: 190, lean: 0.4 }], // prettier-ignore
  ['bullwhip', { family: 'chain', shape: 'lash', links: 76, windup: 0.12, active: 0.12, recover: 0.18, posture: 45, knock: 150, step: 20, lean: 0.35 }], // prettier-ignore
  // Out of the hand, round whoever is there, and back into it: the psychic's blade, the shaman's staff.
  ['saberthrow', { family: 'cast', shape: 'cast', links: 128, thrown: true, windup: 0.06, active: 0.34, recover: 0.08, posture: 40, knock: 110, lean: 0.35 }], // prettier-ignore
  ['staffthrow', { family: 'cast', shape: 'cast', links: 108, thrown: true, windup: 0.09, active: 0.4, recover: 0.1, posture: 34, knock: 120, lean: 0.35 }], // prettier-ignore
  // The scythe on its chain, in his own hands: see chainAt().
  ['orbit', { family: 'chain', shape: 'orbit', links: 54, around: true, windup: 0.03, active: 1.6, recover: 0.14, posture: 26, knock: 120 }], // prettier-ignore
  ['whip', { family: 'chain', shape: 'lash', links: 70, windup: 0.13, active: 0.15, recover: 0.17, posture: 20, knock: 50, step: 30, lean: 0.3, next: 'upwhip' }], // prettier-ignore
  ['upwhip', { family: 'chain', shape: 'rise', links: 70, windup: 0.09, active: 0.15, recover: 0.17, posture: 22, knock: 50, lift: 130, step: 30, lean: 0.2, next: 'circle' }], // prettier-ignore
  ['circle', { family: 'chain', shape: 'whirl', links: 58, around: true, windup: 0.13, active: 0.46, recover: 0.2, posture: 34, knock: 150, lean: 0.1 }], // prettier-ignore
  ['fling', { family: 'cast', shape: 'cast', links: 98, windup: 0.12, active: 0.28, recover: 0.16, posture: 26, knock: 70, lean: 0.35 }], // prettier-ignore
  ['farfling', { family: 'cast', shape: 'cast', links: 122, windup: 0.07, active: 0.36, recover: 0.24, posture: 60, damage: 2, knock: 130, lean: 0.45 }], // prettier-ignore
  ['drag', { family: 'cast', shape: 'cast', links: 120, hook: true, windup: 0.12, active: 0.32, recover: 0.18, lean: 0.3 }], // prettier-ignore
  ['tail', { family: 'chain', shape: 'rise', links: 76, windup: 0.08, active: 0.16, recover: 0.18, posture: 30, knock: 40, lift: 300, step: 40, lean: 0.25 }], // prettier-ignore
  ['meteor', { family: 'chain', shape: 'lash', links: 84, windup: 0.17, active: 0.15, recover: 0.26, posture: 80, damage: 2, knock: 120, step: 60, lean: 0.5, finish: true }], // prettier-ignore
  ['gather', { family: 'cast', shape: 'whirl', links: 82, around: true, hook: true, windup: 0.12, active: 0.42, recover: 0.18, lean: 0.1 }], // prettier-ignore
  ['millstone', { family: 'chain', shape: 'whirl', links: 72, around: true, windup: 0.13, active: 0.62, recover: 0.26, posture: 70, damage: 2, knock: 230, lean: 0.1, finish: true }], // prettier-ignore
  // Up in a spiral; there and back twice; the hook that pulls him in instead of them; one over the
  // shoulder; a hop over his own chain; and the propeller, turned on whoever is underneath.
  ['cyclone', { family: 'chain', shape: 'whirl', links: 64, around: true, climbs: 345, windup: 0.06, active: 0.5, recover: 0.16, posture: 46, damage: 1, knock: 120, lift: 250, spin: 2, flat: true }], // prettier-ignore
  ['twinfang', { family: 'cast', shape: 'twin', links: 106, windup: 0.07, active: 0.42, recover: 0.16, posture: 62, damage: 2, knock: 110, lean: 0.4, finish: true }], // prettier-ignore
  ['zip', { family: 'cast', shape: 'cast', links: 138, zip: true, windup: 0.09, active: 0.3, recover: 0.1, posture: 26, lean: 0.45 }], // prettier-ignore
  ['wrecker', { family: 'cast', shape: 'lash', links: 88, hook: true, over: true, windup: 0.12, active: 0.2, recover: 0.2, lean: -0.3, spin: 1, flat: true }], // prettier-ignore
  ['skiprope', { family: 'chain', shape: 'whirl', links: 74, around: true, climbs: 150, windup: 0.05, active: 0.36, recover: 0.14, posture: 40, knock: 40, lift: 190 }], // prettier-ignore
  ['propeller', { family: 'chain', shape: 'whirl', links: 60, around: true, windup: 0.1, active: 0.55, recover: 0.2, posture: 80, damage: 2, knock: 190, finish: true, spin: 2, flat: true }], // prettier-ignore
  // The druid's staff: long, slow to start, and it goes a long way round. `conjure` is only the gesture.
  ['staffswing', { family: 'butt', butt: true, windup: 0.08, active: 0.13, recover: 0.13, from: -2.4, to: 0.9, thrust: 5, step: 60, posture: 24, knock: 110, lean: 0.25 }], // prettier-ignore
  ['staffback', { family: 'butt', butt: true, windup: 0.06, active: 0.12, recover: 0.14, from: 1.5, to: -1.8, thrust: 6, step: 70, posture: 26, knock: 100, lean: 0.1 }], // prettier-ignore
  ['staffspin', { family: 'butt', butt: true, windup: 0.07, active: 0.32, recover: 0.16, from: -3.4, to: 6.4, thrust: 7, step: 120, posture: 44, knock: 190, flat: true, around: true, spin: 1 }], // prettier-ignore
  ['staffslam', { family: 'butt', butt: true, windup: 0.16, active: 0.11, recover: 0.26, from: -2.9, to: 1.1, thrust: 8, step: 130, posture: 85, damage: 2, knock: 170, lean: 0.5, finish: true }], // prettier-ignore
  ['staffrise', { family: 'butt', butt: true, windup: 0.08, active: 0.14, recover: 0.17, from: 1.7, to: -1.9, thrust: 7, step: 60, posture: 40, knock: 40, lift: 310, lean: -0.1 }], // prettier-ignore
  ['staffpoke', { straight: true, windup: 0.05, active: 0.1, recover: 0.14, from: -0.05, to: 0.05, thrust: 14, step: 190, posture: 36, knock: 210, lean: 0.35 }], // prettier-ignore
  ['staffsweep', { family: 'butt', butt: true, windup: 0.08, active: 0.15, recover: 0.17, from: 2.6, to: 0.2, thrust: 7, step: 100, posture: 70, damage: 2, knock: 60, lift: 170, flat: true, low: 10, finish: true }], // prettier-ignore
  ['staffjab', { family: 'thrust', straight: true, windup: 0.03, active: 0.07, recover: 0.08, from: -0.05, to: 0.05, thrust: 12, step: 110, posture: 18, knock: 40, lean: 0.25 }], // prettier-ignore
  // The staff goes into the ground and he goes over the end of it, feet first.
  ['staffvault', { family: 'boot', straight: true, windup: 0.08, active: 0.2, recover: 0.16, from: 0.1, to: 0.1, thrust: 16, step: 400, posture: 70, damage: 2, knock: 380, lift: 90, lean: -0.5, hop: 26, finish: true }], // prettier-ignore
  ['stafftwirl', { family: 'turn', windup: 0.04, active: 0.34, recover: 0.12, from: -0.6, to: 12.4, thrust: 6, step: 170, posture: 40, knock: 70, flat: true, around: true, spin: 1, lift: 60 }], // prettier-ignore
  ['stafforbit', { family: 'turn', windup: 0.1, active: 0.5, recover: 0.24, from: -0.8, to: 18.6, thrust: 11, step: 200, posture: 95, damage: 2, knock: 280, lift: 120, flat: true, around: true, spin: 3, hop: 10, finish: true }], // prettier-ignore
  ['staffdrop', { family: 'heavy', windup: 0.14, active: 0.12, recover: 0.28, from: -2.9, to: 1.2, thrust: 11, step: 170, posture: 150, damage: 3, knock: 190, lean: 0.55, hop: 48, flip: 1, finish: true }], // prettier-ignore
  ['staffhook', { family: 'swallow', windup: 0.07, active: 0.18, recover: 0.2, from: 2.5, to: -2.7, thrust: 9, step: 90, posture: 80, damage: 2, knock: 60, lift: 400, around: true, hop: 30, flip: -1, finish: true }], // prettier-ignore
  // The elf: past them and out of the other side; a wheel over their heads; the last leaf to fall.
  ['foxstep', { family: 'dash', windup: 0.03, active: 0.16, recover: 0.12, from: -2.6, to: 0.9, thrust: 11, step: 520, posture: 40, damage: 1, knock: 60, around: true, lean: 0.45, flat: true }], // prettier-ignore
  ['cartwheel', { family: 'air', windup: 0.05, active: 0.26, recover: 0.14, from: -2.4, to: 3.6, thrust: 9, step: 260, posture: 50, damage: 1, knock: 90, lift: 210, around: true, flip: 1, hop: 30 }], // prettier-ignore
  ['lastleaf', { family: 'heavy', windup: 0.1, active: 0.34, recover: 0.2, from: -0.8, to: 12.6, thrust: 10, step: 300, posture: 90, damage: 2, knock: 150, lift: 160, around: true, flat: true, spin: 2, hop: 34, finish: true }], // prettier-ignore
  ['conjure', { family: 'shot', shot: true, windup: 0.04, active: 0.08, recover: 0.16, posture: 0, damage: 0, lean: -0.12 }], // prettier-ignore
  // With the bow itself: across the ear, and round the ankles.
  ['bowcrack', { family: 'butt', butt: true, windup: 0.07, active: 0.1, recover: 0.15, from: -2.3, to: 0.8, thrust: 5, step: 80, posture: 40, knock: 170, lean: 0.3 }], // prettier-ignore
  ['bowtrip', { family: 'butt', butt: true, windup: 0.07, active: 0.13, recover: 0.17, from: 2.6, to: 0.3, thrust: 6, step: 110, posture: 70, damage: 2, knock: 60, lift: 170, flat: true, low: 10, finish: true }], // prettier-ignore
  // The other two lines: down on the head, and across the shins. And the boot, which no guard stops.
  ['crown', { windup: 0.055, active: 0.09, recover: 0.13, from: -2.5, to: 0.35, thrust: 8, step: 95, posture: 24, knock: 50, lean: 0.3 }], // prettier-ignore
  ['shin', { windup: 0.05, active: 0.1, recover: 0.13, from: 2.3, to: 0.3, thrust: 10, step: 85, posture: 20, knock: 30, low: 10, lean: 0.35 }], // prettier-ignore
  ['boot', { family: 'boot', boot: true, straight: true, windup: 0.09, active: 0.1, recover: 0.19, from: 0.05, to: 0.05, thrust: 9, step: 150, damage: 0, lean: -0.15 }], // prettier-ignore
  // The elf's knife, for when they get past the arrows.
  ['dagger', { straight: true, windup: 0.05, active: 0.07, recover: 0.17, from: 0.05, to: 0.05, thrust: 7, step: 25, posture: 24, knock: 90, lean: 0.25 }], // prettier-ignore
  ['slice', { windup: 0.035, active: 0.08, recover: 0.1, from: -1.9, to: 1.2, thrust: 5, step: 90, posture: 18, knock: 40, lean: 0.2 }], // prettier-ignore
  ['backslice', { windup: 0.035, active: 0.08, recover: 0.11, from: 1.5, to: -1.6, thrust: 5, step: 90, posture: 20, knock: 50 }], // prettier-ignore
  ['knifelunge', { windup: 0.045, active: 0.12, recover: 0.14, from: -0.2, to: 0.1, thrust: 13, step: 300, posture: 36, knock: 90, lean: 0.4 }], // prettier-ignore
  ['leafspin', { family: 'turn', windup: 0.05, active: 0.24, recover: 0.17, from: -0.6, to: 12.2, thrust: 8, step: 150, posture: 44, damage: 2, knock: 140, flat: true, around: true, spin: 2, finish: true }], // prettier-ignore
  // The star psychic's: where the ninja cuts, he spins.
  ['comet', { family: 'heavy', windup: 0.06, active: 0.3, recover: 0.22, from: -0.6, to: 12.4, thrust: 12, step: 360, posture: 60, damage: 2, knock: 160, flat: true, around: true, spin: 2, finish: true }], // prettier-ignore
  ['whorl', { windup: 0.05, active: 0.15, recover: 0.14, from: -3.5, to: 1.6, thrust: 6, step: 70, posture: 16, knock: 50, flat: true, around: true, spin: 1, next: 'backspin' }], // prettier-ignore
  ['backspin', { windup: 0.05, active: 0.15, recover: 0.14, from: 3.4, to: -2.4, thrust: 7, step: 70, posture: 18, knock: 60, flat: true, around: true, spin: 1, next: 'tempest' }], // prettier-ignore
  ['tempest', { family: 'turn', windup: 0.07, active: 0.32, recover: 0.2, from: -0.6, to: 12.4, thrust: 9, step: 170, posture: 30, knock: 110, flat: true, around: true, spin: 2 }], // prettier-ignore
  ['helix', { family: 'air', windup: 0.05, active: 0.2, recover: 0.13, from: -2.4, to: 1.2, thrust: 8, posture: 20, knock: 60, flip: 1, around: true }], // prettier-ignore
  ['maelstrom', { family: 'heavy', windup: 0.12, active: 0.46, recover: 0.3, from: -0.8, to: 18.5, thrust: 12, step: 260, posture: 70, damage: 2, knock: 170, flat: true, around: true, spin: 3, finish: true }], // prettier-ignore
  ['backhand', { windup: 0.04, from: 1.5, to: -1.25, step: 45, posture: 14, lean: -0.1 }],
  // Rhythm steps and finishers (rhythm.js). `path` sweeps through several angles;
  // `hop` lifts the body, `flip` somersaults it, `spin` pirouettes it, and `flat`
  // carries the blade in a level ring. All of it moves the real edge, not just the art.
  [
    'cross',
    {
      windup: 0.05,
      active: 0.12,
      recover: 0.16,
      from: -3.7,
      to: 0.5,
      thrust: 7,
      step: 80,
      posture: 22,
      knock: 40,
      lean: 0.12,
      flat: true,
      around: true,
      spin: 1,
    },
  ],
  [
    'overhead',
    {
      windup: 0.1,
      active: 0.09,
      recover: 0.18,
      from: -2.2,
      to: 0.75,
      thrust: 7,
      step: 110,
      posture: 26,
      knock: 40,
      lean: 0.4,
      hop: 24,
      flip: 1,
    },
  ],
  [
    'wheel',
    {
      windup: 0.04,
      active: 0.2,
      recover: 0.14,
      from: -0.6,
      to: 12.3,
      thrust: 8,
      step: 100,
      posture: 26,
      knock: 50,
      lean: 0.08,
      flat: true,
      around: true,
      spin: 2,
      hop: 10,
    },
  ],
  [
    'swallow',
    {
      family: 'swallow',
      windup: 0.06,
      active: 0.28,
      recover: 0.26,
      from: 1.5,
      to: -0.5,
      thrust: 11,
      step: 110,
      posture: 90,
      damage: 2,
      knock: 90,
      lift: 380,
      lean: -0.1,
      around: true,
      flip: -1,
      hop: 38,
      finish: true,
    },
  ],
  [
    'heron',
    {
      family: 'heron',
      windup: 0.15,
      active: 0.11,
      recover: 0.32,
      from: -0.25,
      to: 0.02,
      thrust: 28,
      step: 340,
      posture: 90,
      damage: 2,
      knock: 240,
      lean: 0.62,
      spin: 1,
      pierce: true,
      finish: true,
    },
  ],
  [
    'tiger',
    {
      family: 'tiger',
      windup: 0.05,
      active: 0.36,
      recover: 0.26,
      from: -0.8,
      to: 18.9,
      thrust: 12,
      step: 210,
      posture: 110,
      damage: 2,
      knock: 190,
      lean: 0.1,
      flat: true,
      around: true,
      spin: 3,
      hop: 8,
      finish: true,
    },
  ],
  [
    'mountain',
    {
      family: 'mountain',
      windup: 0.24,
      active: 0.1,
      recover: 0.36,
      from: -2.6,
      to: 1,
      thrust: 11,
      step: 150,
      posture: 170,
      damage: 3,
      knock: 160,
      lean: 0.55,
      hop: 52,
      flip: 1,
      finish: true,
    },
  ],
  ['hornet', { family: 'swallow', windup: 0.05, active: 0.14, recover: 0.24, from: -0.12, to: 0.05, thrust: 14, step: 420, posture: 90, damage: 2, knock: 190, lean: 0.5, spin: 1, finish: true }], // prettier-ignore
  ['crane', { family: 'heron', windup: 0.1, active: 0.18, recover: 0.28, from: 1.7, to: -2.7, thrust: 9, step: 60, posture: 110, damage: 2, knock: 60, lift: 330, lean: -0.15, hop: 48, flip: -1, finish: true }], // prettier-ignore
  ['wolf', { family: 'tiger', windup: 0.08, active: 0.26, recover: 0.26, from: -0.6, to: 12.4, thrust: 10, step: 190, posture: 90, damage: 2, knock: 210, flat: true, around: true, low: 9, spin: 2, finish: true }], // prettier-ignore
  ['avalanche', { family: 'mountain', windup: 0.26, active: 0.1, recover: 0.4, from: -2.8, to: 1.1, thrust: 13, step: 220, posture: 200, damage: 3, knock: 230, lean: 0.6, hop: 60, flip: 2, finish: true }], // prettier-ignore
  // Directional moves.
  [
    'thrust',
    {
      family: 'thrust',
      windup: 0.06,
      active: 0.08,
      recover: 0.18,
      to: 0,
      thrust: 10,
      step: 70,
      posture: 26,
      knock: 130,
      lean: 0.42,
      straight: true,
    },
  ],
  // The same lunge aimed up the diagonal. The jump does the lifting, not the blade.
  // Straight overhead. The jump that ↑ gives is all the lift there is.
  [
    'upthrust',
    {
      family: 'upthrust',
      windup: 0.035,
      active: 0.09,
      recover: 0.1,
      to: -Math.PI / 2,
      thrust: 12,
      posture: 22,
      knock: 30,
      lift: 170,
      lean: 0.02,
      straight: true,
      around: true,
    },
  ],
  [
    'skylance',
    {
      family: 'skylance',
      windup: 0.05,
      active: 0.14,
      recover: 0.16,
      to: -0.5,
      thrust: 11,
      posture: 24,
      knock: 120,
      lift: 230,
      lean: 0.3,
      pitch: -0.32,
      step: 70,
      straight: true,
    },
  ],
  [
    'rise',
    {
      family: 'rise',
      windup: 0.05,
      active: 0.2,
      recover: 0.14,
      from: 1.2,
      to: -0.7,
      thrust: 8,
      posture: 20,
      lift: 330,
      lean: -0.05,
      flip: -1,
      around: true,
    },
  ],
  [
    'crescent',
    {
      family: 'air',
      windup: 0.05,
      active: 0.24,
      recover: 0.1,
      from: -1,
      to: 0.45,
      thrust: 7,
      posture: 16,
      lean: 0.05,
      flip: 1,
      around: true,
    },
  ],
  [
    'plunge',
    {
      family: 'plunge',
      windup: 0.07,
      active: 0.5,
      recover: 0.12,
      from: 1.45,
      to: 1.6,
      thrust: 8,
      posture: 34,
      knock: 90,
      lean: 0.12,
    },
  ],
  [
    'dash',
    {
      family: 'dash',
      windup: 0.03,
      active: 0.17,
      recover: 0.16,
      from: -3.6,
      to: 0.3,
      thrust: 12,
      step: 110,
      posture: 24,
      knock: 160,
      lean: 0.18,
      flat: true,
      around: true,
      spin: 1,
    },
  ],
  [
    'sweep',
    {
      family: 'sweep',
      windup: 0.03,
      active: 0.18,
      recover: 0.12,
      from: -3.6,
      to: 0.4,
      thrust: 9,
      posture: 24,
      lift: 170,
      lean: 0.1,
      flat: true,
      around: true,
      spin: 1,
      low: 11,
    },
  ],
  // Turning on the heel: struck while reversing direction.
  [
    'pirouette',
    {
      family: 'turn',
      windup: 0.04,
      active: 0.18,
      recover: 0.13,
      from: -0.4,
      to: 6.5,
      thrust: 9,
      step: 120,
      posture: 20,
      knock: 90,
      flat: true,
      around: true,
      spin: 1,
    },
  ],
  // Earned moves: charged, after a perfect parry, and against a broken guard.
  [
    'heavy',
    {
      family: 'heavy',
      windup: 0.12,
      active: 0.12,
      recover: 0.27,
      from: -3,
      to: 0.85,
      thrust: 6,
      step: 150,
      posture: 80,
      damage: 2,
      knock: 280,
      lean: 0.5,
    },
  ],
  [
    'riposte',
    {
      straight: true,
      family: 'riposte',
      windup: 0.03,
      active: 0.1,
      recover: 0.16,
      from: -0.15,
      to: 0.05,
      thrust: 20,
      step: 110,
      posture: 70,
      damage: 2,
      knock: 150,
      lean: 0.5,
      pierce: true,
    },
  ],
  [
    'execute',
    {
      family: 'execute',
      windup: 0.2,
      active: 0.1,
      recover: 0.28,
      from: -2.6,
      to: 1.1,
      thrust: 12,
      step: 90,
      posture: 200,
      damage: 3,
      knock: 120,
      lean: 0.5,
      hop: 34,
      flip: 1,
      pierce: true,
    },
  ],
]);

export const ENEMY_MOVES = table([
  // Novice: huge, honest and hard to stop once started.
  [
    'haymaker',
    {
      windup: 0.42,
      active: 0.12,
      recover: 0.62,
      from: -2.7,
      to: 1.1,
      step: 230,
      thrust: 4,
      height: 'high',
      cost: 24,
      lean: 0.55,
    },
  ],
  // Trained.
  [
    'slash',
    { windup: 0.32, active: 0.1, recover: 0.34, from: -2.1, to: 0.7, step: 105, height: 'high', cost: 28, lean: 0.3 },
  ],
  [
    'ankle',
    { windup: 0.35, active: 0.12, recover: 0.38, from: 1.75, to: 0.35, step: 90, height: 'low', cost: 30, lean: 0.2 },
  ],
  [
    'lunge',
    {
      straight: true,
      windup: 0.36,
      active: 0.14,
      recover: 0.42,
      from: -0.2,
      to: 0.05,
      step: 330,
      thrust: 12,
      cost: 34,
      lean: 0.5,
    },
  ],
  // Cunning.
  [
    'stab',
    {
      straight: true,
      windup: 0.26,
      active: 0.09,
      recover: 0.32,
      from: -0.3,
      to: 0.05,
      step: 170,
      thrust: 14,
      cost: 30,
      lean: 0.4,
    },
  ],
  ['dive', { windup: 0.3, active: 0.4, recover: 0.4, from: 1.1, to: 1.4, thrust: 8, cost: 40, lean: 0.2 }],
  // Spear: `near` is how close is too close for the point.
  [
    'pike',
    {
      straight: true,
      windup: 0.38,
      active: 0.13,
      recover: 0.5,
      from: -0.1,
      to: 0,
      step: 110,
      thrust: 12,
      near: 34,
      height: 'high',
      cost: 36,
      lean: 0.35,
    },
  ],
  [
    'shaft',
    {
      windup: 0.44,
      active: 0.16,
      recover: 0.5,
      from: 1.5,
      to: 0.28,
      step: 50,
      near: 26,
      height: 'low',
      cost: 30,
      lean: 0.2,
    },
  ],
  // The star psychic: turning, always. Three from the ground, one from above.
  ['whorl', { windup: 0.32, active: 0.16, recover: 0.34, from: -3.6, to: 1.5, thrust: 6, step: 150, cost: 30, lean: 0.1, flat: true, around: true, spin: 1 }], // prettier-ignore
  ['scythe', { windup: 0.38, active: 0.2, recover: 0.4, from: 3.5, to: -2.6, thrust: 8, step: 110, cost: 30, lean: 0.15, flat: true, around: true, low: 11, spin: 1, height: 'low' }], // prettier-ignore
  ['tempest', { windup: 0.42, active: 0.42, recover: 0.6, from: -0.6, to: 12.4, thrust: 9, step: 230, cost: 34, lean: 0.1, flat: true, around: true, spin: 2 }], // prettier-ignore
  ['helix', { windup: 0.46, active: 0.24, overhead: true, recover: 0.5, from: -2.5, to: 1.2, thrust: 8, step: 130, cost: 36, lean: 0.3, flip: 1, around: true }], // prettier-ignore
  // Chain and scythe: only the head cuts, and it goes where chainAt() says.
  ['cast', { links: 185, windup: 0.62, active: 0.42, recover: 0.6, height: 'high', cost: 32, lean: 0.35 }],
  ['lash', { links: 128, windup: 0.56, active: 0.24, recover: 0.6, cost: 34, lean: 0.4 }],
  ['whirl', { links: 92, around: true, windup: 0.5, active: 0.85, recover: 0.5, height: 'low', cost: 26, lean: 0.1 }],
  // Shield: `shove` knocks you off your feet rather than killing you.
  ['boot', { boot: true, straight: true, shove: true, windup: 0.27, active: 0.12, recover: 0.36, from: 0.05, to: 0.05, thrust: 6, step: 190, cost: 62, lean: -0.15 }], // prettier-ignore
  [
    'bash',
    {
      straight: true,
      shove: true,
      windup: 0.34,
      active: 0.14,
      recover: 0.4,
      from: 0,
      to: 0,
      step: 260,
      cost: 34,
      lean: 0.4,
    },
  ],
  [
    'jab',
    {
      straight: true,
      windup: 0.36,
      active: 0.1,
      recover: 0.62,
      from: -0.2,
      to: 0.02,
      step: 120,
      thrust: 14,
      cost: 28,
      lean: 0.4,
    },
  ],
  // Berserker: one string of three. `follow` runs on whether or not the last one landed.
  ['rend', { windup: 0.3, active: 0.1, recover: 0.1, from: -2.3, to: 0.9, step: 190, cost: 18, follow: 'rip' }],
  ['rip', { windup: 0.15, active: 0.1, recover: 0.1, from: 1.6, to: -1.1, step: 190, cost: 18, follow: 'ruin' }],
  [
    'ruin',
    {
      windup: 0.24,
      active: 0.12,
      recover: 0.95,
      from: -2.7,
      to: 1.2,
      step: 250,
      thrust: 5,
      height: 'high',
      cost: 26,
      lean: 0.5,
    },
  ],
  // The boxer. `fist` is the pose, in draw-hands.js. A `tap` only shifts you, but not for ever.
  ['onetwo', { fist: 'jab', tap: true, shove: true, straight: true, windup: 0.22, active: 0.08, recover: 0.06, from: 0, to: 0, thrust: 4, step: 170, cost: 10, follow: 'cross1' }], // prettier-ignore
  ['cross1', { fist: 'reverse', tap: true, shove: true, straight: true, windup: 0.12, active: 0.09, recover: 0.22, from: 0, to: 0, thrust: 7, step: 190, cost: 14 }], // prettier-ignore
  ['liver', { fist: 'bodyhook', tap: true, shove: true, straight: true, windup: 0.27, active: 0.1, recover: 0.16, from: 0.1, to: 0.1, thrust: 3, step: 200, height: 'low', cost: 18, follow: 'swing' }], // prettier-ignore
  ['swing', { fist: 'haymaker', straight: true, windup: 0.46, active: 0.12, recover: 0.5, from: -0.1, to: 0, thrust: 8, step: 230, height: 'high', cost: 46 }], // prettier-ignore
  ['longknee', { fist: 'flyknee', shove: true, straight: true, windup: 0.36, active: 0.24, recover: 0.36, from: 0.1, to: 0.1, thrust: 5, step: 330, cost: 30 }], // prettier-ignore
  // The Unbroken: two blows, each announced long before it lands.
  [
    'toll',
    {
      windup: 0.85,
      active: 0.13,
      recover: 0.95,
      from: -2.9,
      to: 1.15,
      step: 90,
      thrust: 6,
      heavy: true,
      cost: 100,
      lean: 0.5,
    },
  ],
  [
    'reap',
    {
      windup: 0.75,
      active: 0.18,
      recover: 0.85,
      from: 1.9,
      to: 0.2,
      step: 70,
      thrust: 6,
      height: 'low',
      cost: 60,
      lean: 0.3,
    },
  ],
  // Master.
  [
    'return',
    {
      windup: 0.25,
      active: 0.14,
      recover: 0.36,
      from: -3.6,
      to: 0.4,
      thrust: 5,
      step: 120,
      cost: 32,
      lean: 0.1,
      flat: true,
      spin: 1,
    },
  ],
  [
    'sunder',
    {
      windup: 0.45,
      active: 0.12,
      recover: 0.55,
      from: -2.9,
      to: 1,
      step: 150,
      thrust: 6,
      heavy: true,
      cost: 100,
      lean: 0.5,
    },
  ],
  [
    'cleave',
    {
      windup: 0.42,
      active: 0.14,
      recover: 0.5,
      from: -2.5,
      to: 1.4,
      step: 130,
      thrust: 8,
      height: 'high',
      cost: 48,
      lean: 0.4,
    },
  ],
]);

export const total = (m) => m.windup + m.active + m.recover;
export function phaseOf(m, t) {
  if (t < m.windup) return { name: 'windup', k: clamp(t / m.windup, 0, 1) };
  if (t < m.windup + m.active) return { name: 'active', k: (t - m.windup) / m.active };
  return { name: 'recover', k: clamp((t - m.windup - m.active) / m.recover, 0, 1) };
}

export const GUARD_ANGLE = -1.05;
// Fighters with a type are enemies; the player carries the shorter blade.
export const REACH = {
  spearman: 1.85,
  unbroken: 1.4,
  berserker: 0.85,
  bulwark: 0.8,
  psion: 1.3,
  boxer: 0.62,
  druid: 1.3,
}; // against a katana
const reachOf = (a) =>
  (a.type
    ? KATANA.length * (REACH[a.type] || 1)
    : KATANA.playerLength *
      (a.who === 'psion'
        ? 1.4
        : a.who === 'gunslinger'
          ? 0.75
          : a.who === 'elf'
            ? 0.8
            : a.who === 'druid'
              ? 1.3
              : a.borrowed?.kind === 'spearman'
                ? 1.6
                : a.who === 'boxer'
                  ? 1.15
                  : 1)) * KATANA.attackMultiplier;
const outCubic = (k) => 1 - (1 - k) ** 3;
// Draws back a touch past the mark, like a real wind-up.
const outBack = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
// Slow off the shoulder, whip through the middle, then ride the momentum out.
const whip = (k) => (k < 0.3 ? 1.9 * k * k : 1 - 0.829 * ((1 - k) / 0.7) ** 3);
const along = (path, k) => {
  const at = clamp(k, 0, 1) * (path.length - 1),
    i = Math.min(path.length - 2, Math.floor(at));
  return lerp(path[i], path[i + 1], path.length > 2 ? Momentum.smooth(at - i) : at - i);
};

// The second sword has a part of its own in every move:
//   opposed  spins and flips: the far end of the same circle
//   twin     lunges and heavy cuts: alongside, a beat behind
//   cross    plain cuts: up as the first comes down, drawing an X
//   behind   plain cuts with an enemy at your back: covers that side instead
const OFF_LAG = 0.035;
export const offMode = (a, m) =>
  m.flat || m.flip
    ? 'opposed'
    : a.offBack
      ? 'behind'
      : m.damage > 1 || m.straight || m.name === 'plunge'
        ? 'twin'
        : 'cross';
export function offStroke(a, m, t) {
  const off = offMode(a, m);
  if (off === 'opposed') return strokeAt(a, m, t, { off });
  if (off !== 'behind') return strokeAt(a, m, Math.max(0, t - OFF_LAG), { off });
  const s = strokeAt(a, m, t, { flip: -1 });
  return { ...s, local: { x: -s.local.x, y: s.local.y } };
}

// The scythe on its chain. Cast: straight out along castAngle and back. Lash: over the top
// and down in front. Whirl: twice round him at the knee.
function chainAt(a, m, t) {
  const shape = m.shape || m.name,
    links = m.links * (1 + 0.14 * (a.whirl || 0) + (a.sling || 0)); // the faster it goes, the more he lets out
  const { name, k } = phaseOf(m, t),
    face = a.face || 1,
    turning = t * 21,
    spin = [Math.cos(turning) * 24, -27 + Math.sin(turning) * 7]; // winding up overhead
  let hand = [2, -15],
    tip = spin,
    commit = -0.4;
  if (name === 'active') {
    commit = m.around ? 0 : 1;
    hand = m.around ? [Math.cos(k * TAU * 2) * 9, -4] : [12, -6];
    if (shape === 'orbit') {
      // Round and round him, on a plate he can tip with the arrows.
      const { a: turn, tilt } = a.spin || { a: 0, tilt: 0 },
        ring = (r) => {
          const x = Math.cos(turn) * r,
            y = Math.sin(turn) * r * 0.3;
          return [face * (x * Math.cos(tilt) - y * Math.sin(tilt)), -5 + x * Math.sin(tilt) + y * Math.cos(tilt)];
        };
      hand = ring(9);
      tip = ring(links * Math.min(1, k * 14));
    } else if (shape === 'cast' || shape === 'twin') {
      const half = shape === 'twin' ? (k * 2) % 1 : k,
        out = half < 0.5 ? outCubic(half / 0.5) : 1 - ((half - 0.5) / 0.5) ** 2,
        angle = a.castAngle || 0;
      tip = [hand[0] + Math.cos(angle) * links * out, hand[1] + Math.sin(angle) * links * out];
    } else if (shape === 'lash' || shape === 'rise') {
      const e = whip(k),
        angle = shape === 'lash' ? lerp(-2.7, 0.16, e) : lerp(0.3, -2.3, e),
        length = links * (shape === 'lash' ? 0.45 + 0.55 * e : 1 - 0.3 * e);
      tip = [Math.cos(angle) * length, -4 + Math.sin(angle) * length * 0.8];
    } else {
      const length = links * Math.min(1, k * 6, (1 - k) * 6 + 0.2);
      tip = [Math.cos(k * TAU * 2) * length, 6 + Math.sin(k * TAU * 2) * length * 0.09];
    }
  } else if (name === 'recover') {
    const from = chainAt(a, m, m.windup + m.active - 1e-6).local2;
    commit = 0.5 * (1 - k);
    hand = [9, -3];
    tip = [lerp(from[0], 16, Momentum.smooth(k)), lerp(from[1], 8, Momentum.smooth(k)) + Math.sin(k * Math.PI) * 5];
  }
  const place = ([x, y]) => ({ x: a.x + face * x, y: a.y + y }),
    ends = { hand: place(hand), tip: place(tip) };
  return {
    ...ends,
    local: { x: hand[0], y: hand[1] },
    local2: tip,
    rel: 0,
    angle: Math.atan2(ends.tip.y - ends.hand.y, ends.tip.x - ends.hand.x),
    roll: 0,
    facing: 1,
    tuck: 0,
    phase: name,
    k,
    lean: m.lean * commit,
    commit,
    hop: 0,
  };
}

// From the muzzle to wherever the bullet stops.
function shotAt(a, m, t) {
  const { name, k } = phaseOf(m, t),
    face = a.face || 1,
    angle = a.shotAngle ?? (face > 0 ? 0 : Math.PI),
    commit = name === 'recover' ? 1 - k : 1,
    hand = { x: a.x + Math.cos(angle) * 14, y: a.y - 8 + Math.sin(angle) * 12 },
    tip = { x: a.x + Math.cos(angle) * (a.shotLength || 20), y: a.y - 8 + Math.sin(angle) * (a.shotLength || 20) };
  return {
    hand,
    tip,
    local: { x: (hand.x - a.x) * face, y: hand.y - a.y },
    rel: 0,
    angle,
    roll: 0,
    facing: 1,
    tuck: 0,
    phase: name,
    k,
    lean: m.lean * commit,
    commit: 0,
    hop: 0,
  };
}

// Where the blade is at time t. A swing starts from wherever the last one ended
// (a.entry), so chained cuts flow instead of snapping back to guard.
export function strokeAt(a, m, t, { flip = 1, off = null } = {}) {
  if (m.links) return chainAt(a, m, t);
  if (m.shot) return shotAt(a, m, t);
  const { name, k } = phaseOf(m, t),
    face = (a.face || 1) * flip,
    path = m.path || [m.from, m.to],
    bladeReach = reachOf(a),
    first = path[0],
    last = path[path.length - 1];
  let angle, reach, commit;
  if (name === 'windup') {
    angle = lerp(a.entry ?? GUARD_ANGLE, first, outBack(k));
    reach = lerp(a.entry === undefined ? 6 : 8, 3, outCubic(k));
    commit = -0.55 * outCubic(k);
  } else if (name === 'active') {
    const e = whip(k);
    angle = along(path, e);
    reach = lerp(4, 10 + m.thrust, Math.min(1, e * 1.3));
    commit = lerp(-0.55, 1, Math.min(1, e * 1.4));
  } else {
    const drift = Math.sign(last - path[path.length - 2]) * 0.34 * outCubic(Math.min(1, k * 2)),
      back = Momentum.smooth(clamp((k - 0.45) / 0.55, 0, 1)),
      // Unwind full turns, so a spin settles instead of spinning back.
      rest = GUARD_ANGLE + Math.round((last + drift - GUARD_ANGLE) / (Math.PI * 2)) * Math.PI * 2;
    angle = lerp(last + drift, rest, back);
    reach = lerp(10 + m.thrust, 6, back);
    commit = 1 - Momentum.smooth(k);
  }
  if (m.straight) {
    // A true lunge: the point comes on line first, then the arm drives it down that line.
    const aim = m.to,
      from = a.entry ?? GUARD_ANGLE;
    if (name === 'windup') {
      angle = lerp(from, aim, outCubic(Math.min(1, k * 1.7)));
      reach = lerp(6, -4, outCubic(k));
    } else if (name === 'active') {
      angle = aim;
      reach = lerp(-4, 10 + m.thrust, outCubic(k));
    } else {
      const back = Momentum.smooth(clamp((k - 0.4) / 0.6, 0, 1));
      angle = lerp(aim, GUARD_ANGLE, back);
      reach = lerp(10 + m.thrust, 6, back);
    }
  }
  const turn = Math.atan2(Math.sin(angle), Math.cos(angle)),
    lean = m.lean * commit,
    // One clean arc: off the ground with the wind-up, landing with the cut.
    hop = (m.hop || 0) * Math.sin(clamp(t / (m.windup + m.active), 0, 1) ** 0.85 * Math.PI),
    // Whole-body turns start with the wind-up and complete as the cut does.
    turned = Momentum.smooth(clamp(t / (m.windup + m.active), 0, 1)) * Math.PI * 2;
  let x, y, dx, dy;
  if (m.flat) {
    // A level ring seen from slightly above: wide, shallow, passing behind the back.
    x = 1 + lean * 13 + Math.cos(angle) * reach * 0.9;
    y = -4 + (m.low || 0) + Math.sin(angle) * reach * 0.3;
    dx = Math.cos(angle) * bladeReach * 1.08;
    dy = Math.sin(angle) * bladeReach * 0.34;
  } else if (m.straight) {
    x = 2 + lean * 13 + Math.cos(angle) * reach;
    y = -5 + Math.sin(angle) * reach;
    dx = Math.cos(angle) * bladeReach;
    dy = Math.sin(angle) * bladeReach;
  } else {
    // The arm leads the blade by a fraction, so the wrist visibly snaps through.
    // Arcs are ellipses, longest straight ahead; a flip keeps the arm long instead.
    const arm = turn * 0.62,
      length = bladeReach * (m.flip ? 1.04 : 0.8 + 0.28 * Math.abs(Math.cos(angle)));
    x = 2 + lean * 13 + Math.cos(arm) * reach;
    y = -5 + Math.sin(arm) * reach * 0.8 + Math.max(0, lean) * 3;
    dx = Math.cos(angle) * length;
    dy = Math.sin(angle) * length;
  }
  if (off) {
    const middle = m.flat ? -4 + (m.low || 0) : -5;
    if (off === 'opposed') [x, y, dx, dy] = [-x, 2 * middle - y, -dx, -dy];
    else if (off === 'cross') [x, y, dy] = [x - 2, 2 * middle - y, -dy];
    else [x, y] = [x - 5, y + 5];
  }
  // Somersaults carry the arm and blade round with the body.
  const roll = (m.flip || 0) * turned + (m.pitch || 0) * Math.max(0, commit),
    cos = Math.cos(roll),
    sin = Math.sin(roll);
  const place = (px, py) => ({ x: a.x + face * (px * cos - py * sin), y: a.y - hop + px * sin + py * cos });
  const hand = place(x, y),
    tip = place(x + dx, y + dy);
  return {
    hand,
    tip,
    local: { x, y }, // the hand before any flip, in the body's own frame
    rel: Math.atan2(dy, dx),
    angle: Math.atan2(tip.y - hand.y, tip.x - hand.x),
    roll: roll * face,
    facing: m.spin ? Math.cos(turned * m.spin) : 1,
    tuck: m.flip ? Math.sin(turned / 2) : 0,
    phase: name,
    k,
    lean,
    commit,
    hop,
  };
}
