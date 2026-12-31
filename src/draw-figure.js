import { c } from './canvas.js';
import { DASH, KATANA, PHYS, SLIDE } from './config.js';
import { drawBeam, drawCloak, drawKama, drawRevolver, drawTracer, drawWhip } from './draw-arms.js';
import { drawLiveChain, drawTwinChain } from './draw-chain.js';
import { blockStance, fightingStance, handFlip, handRig, handSpin, holdBody, loadStance } from './draw-hands.js';
import { drawStaff, drawWings, seat } from './draw-mounts.js';
import { drawStar, line } from './draw-shapes.js';
import { HAND_MOVES } from './karate.js';
import { fences, guardedLine } from './lines.js';
import { TAU, clamp, lerp } from './math.js';
import { Momentum } from './momentum.js';
import { FLIP_TIME, getPose, isSliding } from './movement.js';
import { REACH, offStroke, phaseOf, strokeAt } from './moves.js';
import { MINDS } from './profiles.js';
import { game, hidden, p, unseen } from './state.js';
import { PERFECT_PARRY, moveTime } from './sword.js';

// Everyone is one flat silhouette. Headgear and build say who you are facing.
const INK = { player: '#000000', enemy: '#ffffff', escort: '#2f7a72' };
export const ENEMY_INK = INK.enemy;
export const OUTLINE = '#2b2832'; // one clean edge, so white reads on pale stone
const RED = '#d02a3c';
const EDGE = '#8f1f2c';
const SCALE = 0.82;

// How wide a pirouetting body looks; it never quite vanishes edge-on.
const bodyTurn = (facing) => (facing < 0 ? -1 : 1) * Math.max(0.34, Math.abs(facing));

let lit = 0; // how brightly the druid's staff is burning
let lent = null; // what the boxer has picked up, if it has a shape of its own
let wielding = null; // whose weapon is being drawn, for drawBlade()
const flipTurn = (a) => a.flipDir * TAU * Momentum.smooth(1 - a.flipT / FLIP_TIME);
export function drawFigure(a, enemy = false) {
  if (a.dead || a.alive === false || a.psi?.gone > 0) return;
  const face = a.face || 1,
    size = a.undying ? 1 : a.monk ? 0.96 : (enemy ? a.type : a.who) === 'boxer' ? 0.93 : SCALE, // some stand a head taller
    lift = (a.undying ? 4 : a.monk ? 3.4 : 1.5) + (enemy ? 0 : seat(a)),
    ink = enemy ? INK[a.type] || INK.enemy : INK.player,
    bladeColor = '#09090c',
    pose = enemy
      ? a.climbing
        ? 'grip'
        : a.jetT > 0
          ? 'rise'
          : a.wall && !a.onGround
            ? 'grip'
            : a.onGround
              ? Math.abs(a.vx) > 24
                ? 'run'
                : 'idle'
              : a.vy > 60
                ? 'fall'
                : 'rise'
      : a.pose || getPose(),
    time = enemy ? game.worldTime : a.anim?.t || 0,
    stride = Math.sin((enemy ? game.worldTime * 14 : a.footT || 0) * 2.5),
    speed = Math.min(1, Math.abs(a.vx || 0) / PHYS.groundMax),
    bend = Math.sin(time * 11),
    ground = pose === 'idle' || pose === 'run' || pose === 'brake' || pose === 'land';
  const unseenPlayer = !enemy && unseen();
  wielding = enemy ? a.type : a.who;
  lent = (!enemy && a.borrowed?.kind) || null;
  lit = enemy ? (a.forceT > 0 ? 0.8 : 0) : Math.max(a.charge || 0, a.forceT > 0 ? 0.8 : 0);
  let head = [0, -10],
    hip = [0, 5],
    neck = [0, -3],
    legs = [],
    arms = [],
    weapon = [7, -1],
    readyDir = [1, -0.17];
  // Each locomotion state has its own silhouette, articulated limbs and weapon hand.
  if (pose === 'crouch' || pose === 'guard') {
    const step = Math.sin(a.footT * 3.2) * Math.min(2, Math.abs(a.vx) * 0.016);
    head = [1, -4];
    neck = [0, 0];
    hip = [-3, 8];
    legs = [
      [
        [-3, 8],
        [-9 + step, 10],
        [-13 + step, 14],
      ],
      [
        [-3, 8],
        [5 - step, 10],
        [9 - step, 14],
      ],
    ];
    arms =
      pose === 'guard'
        ? [
            [
              [0, 0],
              [-1, -5],
              [3, -8],
            ],
            [
              [0, 0],
              [5, -5],
              [9, -7],
            ],
          ]
        : [
            [
              [0, 0],
              [4, 5],
              [7, 7],
            ],
            [
              [0, 0],
              [-5, 4],
              [-7, 7],
            ],
          ];
    weapon = pose === 'guard' ? [9, -7] : [-7, 7];
    readyDir = pose === 'guard' ? [0.34, -0.94] : [-0.85, 0.38];
  } else if (pose === 'stealth') {
    // Crouched, weapon sheathed: deliberately smaller silhouette than idle.
    const step = Math.sin(a.footT * 3.6) * Math.min(2.7, Math.abs(a.vx) * 0.023);
    head = [1 + step * 0.14, -3];
    neck = [0, 1];
    hip = [-2 + step * 0.08, 8];
    legs = [
      [
        [-2, 8],
        [-8 + step, 11],
        [-11 + step, 13],
      ],
      [
        [-2, 8],
        [6 - step, 10],
        [7 - step, 13],
      ],
    ];
    arms = [
      [
        [0, 1],
        [4, 6],
        [8, 8],
      ],
      [
        [0, 1],
        [-6, 4],
        [-9, 7],
      ],
    ];
    weapon = [-7, 7];
    readyDir = [-1, -0.15];
  } else if (pose === 'idle') {
    // Calm ready guard from the photo: blade low behind the fist and close to
    // the body, shoulders shifting subtly forward and backward like a fighter.
    const sway = Math.sin(time * 2.35) * 0.48;
    hip = [-1 + sway * 0.18, 4];
    head = [-1 + sway * 0.35, -11 + Math.sin(time * 2.2) * 0.14];
    neck = [sway * 0.46, -4];
    legs = [
      [
        [-1, 5],
        [-5, 10],
        [-9, 14],
      ],
      [
        [-1, 5],
        [5, 10],
        [9, 14],
      ],
    ];
    arms = [
      [
        [neck[0], -4],
        [-4 + sway * 0.28, -1],
        [-6 + sway * 0.52, 1],
      ],
      [
        [neck[0], -4],
        [4 + sway * 0.35, -1],
        [6 + sway * 0.36, 2],
      ],
    ];
    weapon = [-6 + sway * 0.52, 1];
    readyDir = [-0.82, 0.57];
  } else if (pose === 'lunge') {
    const pulse = Math.sin(Math.min(1, (a.slashDuration - a.slash) / Math.max(0.01, a.slashDuration)) * Math.PI);
    head = [5, -12];
    neck = [4, -4];
    hip = [-2, 4];
    legs = [
      [
        [-2, 4],
        [-9, 6],
        [-13, 12],
      ],
      [
        [-2, 4],
        [9, -1],
        [11, 7],
      ],
    ];
    arms = [
      [
        [4, -4],
        [8, -5],
        [12, -3],
      ],
      [
        [4, -4],
        [-4, -2],
        [-10, 2],
      ],
    ];
    weapon = [12 + 1.5 * pulse, -3];
    readyDir = [1, 0];
  } else if (pose === 'dash-start') {
    // Brief coiled stance before the burst: front knee bent, back foot planted,
    // sword trailing behind the head. No sliding or foot snapping.
    const wind = 1 - (a.dashStartup || 0) / DASH.startup;
    head = [3 + wind * 1.5, -11];
    neck = [2 + wind, -4];
    hip = [-3, 5 + wind * 0.7];
    legs = [
      [
        [hip[0], hip[1]],
        [6, -1],
        [10, 8],
      ],
      [
        [hip[0], hip[1]],
        [-7, 10],
        [-13, 14],
      ],
    ];
    arms = [
      [
        [neck[0], -4],
        [-4, -2],
        [-10, 0],
      ],
      [
        [neck[0], -4],
        [7, -2],
        [10, -1],
      ],
    ];
    weapon = [-10, 0];
    readyDir = [-0.91, 0.42];
  } else if (pose === 'dash') {
    // Forward ninja sprint with one knee leading and the trailing cloth extended.
    const beat = Math.sin((DASH.active - (a.dashActive || 0)) * 24);
    head = [6, -12];
    neck = [5, -4];
    hip = [-3, 5];
    legs = [
      [
        [-3, 5],
        [8, -2 + beat * 0.5],
        [12, 7],
      ],
      [
        [-3, 5],
        [-10, 8],
        [-16, 12 + beat * 0.6],
      ],
    ];
    arms = [
      [
        [5, -4],
        [-5, -3],
        [-12, 1],
      ],
      [
        [5, -4],
        [10, -2],
        [13, 1],
      ],
    ];
    weapon = [-12, 1];
    readyDir = [-0.91, 0.42];
  } else if (pose === 'run') {
    const cycle = stride * speed,
      lean = 2.6 + speed * 2.7;
    head = [lean, -11];
    neck = [lean - 1, -4];
    hip = [-1, 5];
    legs = [
      [
        [-1, 5],
        [3 + cycle * 7, 9],
        [7 + cycle * 11, 14 - Math.max(0, cycle) * 5],
      ],
      [
        [-1, 5],
        [-3 - cycle * 7, 10],
        [-7 - cycle * 12, 14 + Math.min(0, cycle) * 5],
      ],
    ];
    arms = [
      [
        [lean - 1, -3],
        [lean - 6 - cycle * 3, 0],
        [-10 - cycle * 2.8 * speed, 2],
      ],
      [
        [lean - 1, -3],
        [lean + 2 + cycle * 4, 0],
        [lean + 4 + cycle * 5, 2],
      ],
    ];
    weapon = [-10 - cycle * 2.8 * speed, 2];
    readyDir = [-0.87, 0.49];
  } else if (pose === 'brake') {
    // Body leans against its horizontal momentum; a planted foot scrubs speed.
    const velocitySign = Math.sign((a.vx || face) * face) || 1;
    head = [-velocitySign * 3.5, -12];
    neck = [-velocitySign * 2.6, -4];
    hip = [0, 5];
    legs = [
      [
        [0, 5],
        [velocitySign * 5, 8],
        [velocitySign * 12, 14],
      ],
      [
        [0, 5],
        [-velocitySign * 4, 11],
        [-velocitySign * 8, 14],
      ],
    ];
    arms = [
      [
        [neck[0], -3],
        [-7, -2],
        [-10, 2],
      ],
      [
        [neck[0], -3],
        [3, 0],
        [7, 3],
      ],
    ];
    weapon = [-10, 2];
    readyDir = [-0.87, 0.49];
  } else if (pose === 'bat-grab') {
    // Carried by a bat: shoulders reach upward, feet hang with loose knees.
    const kick = Math.sin(game.sceneTime * 8) * 1.1;
    head = [0, -11];
    neck = [0, -4];
    hip = [1, 5];
    legs = [
      [
        [1, 5],
        [-6, 12],
        [-9 + kick, 17],
      ],
      [
        [1, 5],
        [7, 11],
        [9 - kick, 16],
      ],
    ];
    arms = [
      [
        [0, -4],
        [-5, -10],
        [-4, -17],
      ],
      [
        [0, -4],
        [6, -11],
        [4, -18],
      ],
    ];
    weapon = [-4, -17];
    readyDir = [-0.77, 0.63];
  } else if (pose === 'rise') {
    // Ascent: a ninja lunge, with the lead knee bent and the blade trailing behind.
    const flutter = Math.sin(time * 8),
      counter = Math.sin(time * 6);
    head = [5 + flutter * 0.22, -13 + counter * 0.35];
    neck = [4, -5 + counter * 0.22];
    hip = [-1, 3 + flutter * 0.28];
    legs = [
      [
        [hip[0], hip[1]],
        [-8.4, 7.1],
        [-12.2, 11.0],
      ],
      [
        [hip[0], hip[1]],
        [9.3 + flutter * 0.18, -1 + counter * 0.25],
        [11.2, 7.1],
      ],
    ];
    arms = [
      [
        [neck[0], neck[1]],
        [-4, -3 + counter * 0.35],
        [-10.6 + flutter * 0.35, -1 + counter * 0.25],
      ],
      [
        [neck[0], neck[1]],
        [10, -8 + flutter * 0.35],
        [13.7, -5 + flutter * 0.25],
      ],
    ];
    weapon = [-10.6 + flutter * 0.35, -1 + counter * 0.25];
    readyDir = [-0.91, 0.42];
  } else if (pose === 'fall') {
    // Descent: front leg extended, trailing knee bent, very small cloth/body drift.
    const flutter = Math.sin(time * 7),
      counter = Math.sin(time * 5);
    head = [1 + flutter * 0.22, -11 + counter * 0.35];
    neck = [0, -4 + counter * 0.24];
    hip = [0, 4 + flutter * 0.26];
    legs = [
      [
        [hip[0], hip[1]],
        [-8.7, 6.4],
        [-4.8, 13.2],
      ],
      [
        [hip[0], hip[1]],
        [8.1 + counter * 0.22, 10.1 + flutter * 0.18],
        [13.1, 14.1],
      ],
    ];
    arms = [
      [
        [neck[0], neck[1]],
        [-7, -7 + flutter * 0.35],
        [-10.8 + flutter * 0.35, -7 + counter * 0.35],
      ],
      [
        [neck[0], neck[1]],
        [9, -7 + counter * 0.35],
        [12.8, -10 + counter * 0.25],
      ],
    ];
    weapon = [-10.8 + flutter * 0.35, -7 + counter * 0.35];
    readyDir = [-0.91, 0.42];
  } else if (pose === 'slide' || pose === 'slide-attack') {
    // Feet-first slide: extended heel leads, torso stays low but HEAD
    // remains behind the planted leading leg, never face-first.
    const drift = Math.sin(time * 7) * 0.12;
    head = [-6, -3.5 + drift];
    neck = [-4, 3.2];
    hip = [0, 9.3];
    legs = [
      [
        [0, 9.3],
        [10, 11.1],
        [24, 13.3],
      ],
      [
        [0, 9.3],
        [-8, 11.5],
        [-15, 13.2],
      ],
    ];
    arms = [
      [
        [-4, 3.2],
        [-10, 6],
        [-13, 8],
      ],
      [
        [-4, 3.2],
        [2, 6],
        [8, 8.5],
      ],
    ];
    weapon = [-13, 8];
    readyDir = [-0.8, 0.6];
    if (pose === 'slide-attack') {
      arms[0] = [
        [-4, 3.2],
        [1, 0],
        [9, -2],
      ];
      weapon = [9, -2];
      readyDir = [0.27, -0.96];
    }
  } else if (pose === 'slide-rise') {
    // Pop smoothly from a prone slide into a forward-running stance. The
    // transition affects only the rig; horizontal velocity is untouched.
    const t = Momentum.smooth(1 - (a.slideExitT || 0) / SLIDE.popDuration);
    const mix = (a, b) => lerp(a, b, t);
    head = [mix(-6, 5), mix(-3.5, -11)];
    neck = [mix(-4, 4), mix(3.2, -4)];
    hip = [mix(0, -1), mix(9.3, 5)];
    legs = [
      [
        [hip[0], hip[1]],
        [mix(10, 3), mix(11.1, 7)],
        [mix(24, 9), mix(13.3, 14)],
      ],
      [
        [hip[0], hip[1]],
        [mix(-8, -5), mix(11.5, 9)],
        [mix(-15, -9), mix(13.2, 14)],
      ],
    ];
    arms = [
      [
        [neck[0], neck[1]],
        [mix(-10, -4), mix(6, -1)],
        [mix(-13, -10), mix(8, 2)],
      ],
      [
        [neck[0], neck[1]],
        [mix(2, 7), mix(6, -2)],
        [mix(8, 10), mix(8.5, 2)],
      ],
    ];
    weapon = [mix(-13, -10), mix(8, 2)];
    readyDir = [-0.87, 0.49];
  } else if (pose === 'roll') {
    // A compact shoulder-roll silhouette, with a tucked knee and blade held close.
    const t = game.sceneTime * 15;
    head = [3 + Math.sin(t) * 0.7, -4];
    neck = [-1, -2];
    hip = [-3, 7];
    legs = [
      [
        [-3, 7],
        [-11, 8],
        [-8, 13],
      ],
      [
        [-3, 7],
        [5, 8],
        [12, 12],
      ],
    ];
    arms = [
      [
        [-1, -2],
        [4, 3],
        [8, 6],
      ],
      [
        [-1, -2],
        [-6, 0],
        [-8, 5],
      ],
    ];
    weapon = [-8, 5];
    readyDir = [-0.85, 0.53];
  } else if (pose === 'double-jump') {
    // A quick midair cross-body tuck before extending into the ascent lunge.
    const t = 1 - clamp((a.doubleJumpFlash || 0) / 0.25, 0, 1),
      kick = Math.sin(t * Math.PI) * 1.5;
    head = [5, -12 - kick];
    neck = [3, -4 - kick];
    hip = [-1, 4];
    legs = [
      [
        [-1, 4],
        [-6, -2 - kick],
        [-11, 6],
      ],
      [
        [-1, 4],
        [9, 0 - kick],
        [12, 9],
      ],
    ];
    arms = [
      [
        [3, -4],
        [-5, -3],
        [-11, -1],
      ],
      [
        [3, -4],
        [7, -11],
        [13, -8],
      ],
    ];
    weapon = [-11, -1];
    readyDir = [-0.88, 0.48];
  } else if (pose === 'land') {
    head = [3, -8];
    neck = [2, -1];
    hip = [-1, 7];
    legs = [
      [
        [-1, 7],
        [-8, 10],
        [-11, 14],
      ],
      [
        [-1, 7],
        [8, 10],
        [12, 14],
      ],
    ];
    arms = [
      [
        [2, -1],
        [-4, 2],
        [-9, 5],
      ],
      [
        [2, -1],
        [5, 4],
        [8, 9],
      ],
    ];
    weapon = [-9, 5];
    readyDir = [-0.91, 0.42];
  } else if (pose === 'rope-climb') {
    const flip = Math.sin(game.sceneTime * 13) * 2.5;
    head = [0, -10];
    neck = [0, -4];
    hip = [0, 5];
    legs = [
      [
        [0, 5],
        [-6, 8 + flip],
        [-5, 14],
      ],
      [
        [0, 5],
        [5, 8 - flip],
        [7, 13],
      ],
    ];
    arms = [
      [
        [0, -4],
        [3, -10 + flip],
        [3, -15 + flip],
      ],
      [
        [0, -4],
        [-4, -7 - flip],
        [-2, -14 - flip],
      ],
    ];
    weapon = [3, -15 + flip];
    readyDir = [-0.89, 0.46];
  } else if (pose === 'rope-swing') {
    const lean = clamp(((a.vx || 0) * face) / 170, -3.8, 3.8);
    head = [lean, -11];
    neck = [lean * 0.7, -3];
    hip = [-lean * 0.35, 5];
    legs = [
      [
        [hip[0], 5],
        [-7, 8],
        [-10, 8 + Math.abs(bend) * 2],
      ],
      [
        [hip[0], 5],
        [6, 10],
        [11, 8 + Math.abs(bend) * 2],
      ],
    ];
    arms = [
      [
        [neck[0], -3],
        [1, -10],
        [3, -17],
      ],
      [
        [neck[0], -3],
        [-4, -10],
        [-2, -16],
      ],
    ];
    weapon = [-5, 2];
    readyDir = [-0.89, 0.46];
  } else if (pose === 'grip') {
    // Suspended from a katana hooked above the shoulder, feet planted on the wall.
    // Local +X faces the wall. One knee stays bent, the other leg braces lower.
    const hanging = Math.sin(time * 5) * 0.28;
    head = [-4, -11 + hanging];
    neck = [-3, -4 + hanging];
    hip = [-5, 5 + hanging];
    legs = [
      [
        [-5, 5 + hanging],
        [4, 3 + hanging],
        [11, 8 + hanging],
      ],
      [
        [-5, 5 + hanging],
        [1, 11 + hanging],
        [11, 14 + hanging],
      ],
    ];
    arms = [
      [
        [-3, -4 + hanging],
        [2, -12 + hanging],
        [8, -12 + hanging],
      ],
      [
        [-3, -4 + hanging],
        [-9, 0 + hanging],
        [-4, 7 + hanging],
      ],
    ];
    weapon = [8, -12 + hanging];
    // Reverse grip: fist above the shoulder, blade emerges beneath the fist,
    // angled downward along the wall rather than extending straight backward.
    readyDir = [0.24, 0.97];
  }
  // Place feet against the actual incline, rather than holding flat-floor
  // contact points over a ramp. This uses the same normal as movement physics.
  if (!enemy && a.onGround && a.groundNormal?.y < -0.4 && ground) {
    const t = Momentum.groundFrame(a.groundNormal).t;
    const gradient = clamp(t.y / Math.max(0.3, t.x), -1.3, 1.3);
    for (const leg of legs) {
      const foot = leg[2];
      foot[1] += clamp((foot[0] - hip[0]) * gradient, -7, 7) * 0.65;
    }
    head[0] += clamp(-gradient * 1.2, -1.8, 1.8);
  }
  if ((enemy ? a.type : a.who) === 'psion' && !a.onGround && (pose === 'rise' || pose === 'fall')) {
    // He does not jump so much as stop standing: chin up, arms open, feet trailing after him.
    const sway = Math.sin(game.worldTime * 3.1) * 1.4,
      open = a.hovering ? 1 : 0.55,
      trail = clamp((a.vx || 0) * face * 0.02, -3, 5);
    head = [2 + trail * 0.4, -12];
    neck = [0.5 + trail * 0.3, -5];
    hip = [-2, 4];
    legs = [
      [[-2, 4], [-1 - trail * 0.5, 10], [-7 - trail, 15 + sway * 0.6]],
      [[-2, 4], [-6 - trail * 0.6, 8], [-13 - trail, 11 - sway]],
    ]; // prettier-ignore
    arms = [
      [[0, -5], [7, -3 + sway * 0.4], [13, 3 - 7 * open + sway]],
      [[0, -5], [-7, -3 - sway * 0.4], [-13, 3 - 6 * open - sway]],
    ]; // prettier-ignore
    weapon = [13, 3 - 7 * open + sway];
    readyDir = [0.72, 0.69];
  }
  if (!enemy && a.mount) {
    // Astride: a knee each side, and a bounce in it.
    const jog = Math.abs(Math.sin((a.mount.step / 46) * Math.PI)) * 1.6;
    head = [2, -11 + jog];
    neck = [1, -4 + jog];
    hip = [-2, 6 + jog * 0.5];
    legs = [
      [[-2, 6 + jog * 0.5], [6, 8], [4, 15]],
      [[-2, 6 + jog * 0.5], [4, 9], [1, 16]],
    ]; // prettier-ignore
    arms = [
      [[1, -4 + jog], [5, 1], [10, 0 + jog]],
      [[1, -4 + jog], [3, 2], [9, 2 + jog]],
    ]; // prettier-ignore
    weapon = [6, -2 + jog];
    readyDir = [0.5, -0.87];
  }
  // Smooth visual transitions between locomotion states while keeping the physics
  // and katana hitboxes independent of rendering framerate.
  const targetRig = { head, hip, neck, legs, arms, weapon, readyDir };
  if (a._smoothRig && a._smoothRigFace === face) {
    const alpha = 1 - Math.exp(-(enemy ? 19 : 24) * game.visualDelta);
    function blend(current, target) {
      if (typeof target === 'number') return lerp(current, target, alpha);
      return target.map((v, i) => blend(current?.[i] ?? v, v));
    }
    for (const key of Object.keys(targetRig)) targetRig[key] = blend(a._smoothRig[key], targetRig[key]);
  }
  a._smoothRig = structuredClone(targetRig);
  a._smoothRigFace = face;
  ({ head, hip, neck, legs, arms, weapon, readyDir } = targetRig);
  if (enemy && (a.throwWindup || 0) > 0) {
    // Wind back with the katana held high, separate from melee posture.
    const draw = 1 - clamp(a.throwWindup / 0.65, 0, 1),
      wrist = [neck[0] - 1 + 6 * draw, -19 + draw];
    arms[0] = [[neck[0], neck[1]], [neck[0] - 4, -12 - 3 * draw], wrist];
    weapon = wrist;
    readyDir = [0.52, -0.85];
    head[0] -= 1.2;
  }
  // ---- Combat rig: laid over the locomotion pose, so legs keep running or jumping.
  const hold = (hand, dir, off) => {
    weapon = hand;
    readyDir = dir;
    arms[0] = [[neck[0], neck[1]], [(neck[0] + hand[0]) * 0.5 - 1.5, (neck[1] + hand[1]) * 0.5 + 2.5], hand];
    if (off) arms[1] = [[neck[0], neck[1]], [(neck[0] + off[0]) * 0.5 + 1, (neck[1] + off[1]) * 0.5 + 3.5], off];
  };
  const tilt = (amount) => {
    head[0] += amount * 20;
    head[1] += Math.abs(amount) * 4;
    neck[0] += amount * 14;
    hip[0] += amount * 3;
    for (const arm of arms) arm[0] = [neck[0], neck[1]];
    for (const leg of legs) leg[0] = [hip[0], hip[1]];
  };
  const locked = game.lock && (enemy ? game.lock.n === a : true);
  const broken = enemy && (a.brokenT > 0 || a.kneel > 0),
    reeling = enemy ? a.stun > 0 : a.staggerT > 0;
  const dual = !enemy && a.dualEquipped && a.swordsHeld >= 2 && a.weaponMode === 'katana';
  const kind = enemy ? a.type : a.who,
    twin = kind === 'berserker' || (enemy && a.twin),
    empty = enemy && MINDS[a.type]?.ranged;
  let stroke = null,
    offhand = null,
    second = null; // [hand, direction] of a second sword at rest
  if (locked) {
    const push = (enemy ? 1 - game.lock.meter : game.lock.meter) - 0.5,
      shiver = Math.sin(game.sceneTime * 60 + (enemy ? 2 : 0)) * 0.7;
    tilt(0.22 + push * 0.5);
    hold([10 + push * 6 + shiver, -8], [0.42, -0.91], [7 + push * 6 + shiver, -4]);
  } else if (broken) {
    // Down on one knee, blade trailing: the picture of an opening.
    const sway = Math.sin(game.sceneTime * 7) * 0.8;
    head = [3 + sway, -3];
    neck = [1 + sway * 0.6, 2];
    hip = [-2, 9];
    legs = [
      [
        [-2, 9],
        [6, 8],
        [6, 14],
      ],
      [
        [-2, 9],
        [-7, 13],
        [-13, 14],
      ],
    ];
    hold([9, 9], [0.94, 0.34], [4, 11]);
  } else if (reeling) {
    tilt(-0.28);
    hold([-8, -1], [-0.5, -0.86], [7, -6]);
  } else if ((!enemy || a.monk) && a.hand) {
    ({ head, neck, hip, legs, arms } = handRig(a));
  } else if (a.move?.boot) {
    ({ head, neck, hip, legs, arms } = handRig({ hand: { move: HAND_MOVES.teep, t: enemy ? a.moveT : moveTime(a) } }));
  } else if (a.move?.fist) {
    // Their timing is their own; the shape of the blow is the same as his.
    const at = phaseOf(a.move, a.moveT),
      m = HAND_MOVES[a.move.fist],
      t = at.name === 'windup' ? at.k * m.windup : at.name === 'active' ? m.windup + at.k * m.active : m.windup + m.active + at.k * m.recover; // prettier-ignore
    ({ head, neck, hip, legs, arms } = handRig({ hand: { move: m, t } }));
  } else if (a.move && !empty) {
    stroke = strokeAt(a, a.move, enemy ? a.moveT : moveTime(a));
    tilt(stroke.lean);
    const side = bodyTurn(stroke.facing),
      hand = [stroke.local.x / side / size, (stroke.local.y + lift) / size],
      drive = Math.abs(stroke.commit),
      twoHanded = a.move.damage > 1 || a.move.heavy || ['samurai', 'spearman', 'unbroken'].includes(a.type);
    hold(
      hand,
      [1, 0],
      twoHanded && !a.dualSweep
        ? [hand[0] - 3, hand[1] + 2.5]
        : [neck[0] - 8 * stroke.commit - 3, neck[1] + 5 - 4 * drive],
    );
    if (twin) {
      offhand = twinStroke(a, a.move, a.moveT);
      const grip = [offhand.local.x / side / size, (offhand.local.y + lift) / size];
      arms[1] = [[neck[0], neck[1]], [(neck[0] + grip[0]) * 0.5 - 1, (neck[1] + grip[1]) * 0.5 + 2], grip];
    }
    if (dual && a.dualSweep) {
      // The other arm really holds the other sword.
      offhand = offStroke(a, a.move, moveTime(a));
      const grip = [offhand.local.x / side / size, (offhand.local.y + lift) / size];
      arms[1] = [[neck[0], neck[1]], [(neck[0] + grip[0]) * 0.5 - 1, (neck[1] + grip[1]) * 0.5 + 2], grip];
    }
    if (stroke.tuck > 0) {
      // Knees to the chest through the middle of a somersault.
      const tucked = [
        [
          [hip[0], hip[1]],
          [hip[0] + 8, hip[1] - 1],
          [hip[0] + 3, hip[1] + 6],
        ],
        [
          [hip[0], hip[1]],
          [hip[0] + 6, hip[1] + 1.5],
          [hip[0] - 1, hip[1] + 6.5],
        ],
      ];
      legs = legs.map((leg, i) => leg.map((q, j) => q.map((v, k) => lerp(v, tucked[i][j][k], stroke.tuck))));
    } else if (a.onGround && stroke.hop < 1) {
      // Step into the cut: front knee bends, back leg drives.
      const stance = [
        [
          [hip[0], hip[1]],
          [hip[0] + 7, 8],
          [hip[0] + 13, 14],
        ],
        [
          [hip[0], hip[1]],
          [hip[0] - 6, 10],
          [hip[0] - 13, 14],
        ],
      ];
      legs = legs.map((leg, i) => leg.map((q, j) => q.map((v, k) => lerp(v, stance[i][j][k], j ? drive * 0.85 : 0))));
      hip[1] += drive * 1.5;
    }
  } else if (!enemy && a.handCharge > 0) {
    ({ head, neck, hip, legs, arms } = loadStance(a.handCharge, game.sceneTime));
  } else if (!enemy && a.guardT > 0 && a.swordLost) {
    ({ head, neck, hip, legs, arms } = blockStance((100 - (a.posture ?? 100)) / 60));
  } else if (enemy ? a.guard > 0 : a.guardT > 0) {
    if (enemy) tilt(0.08);
    // Which line it is on can be read from the blade.
    const line = enemy && fences(a) ? guardedLine(a) : null;
    if (line === 'high') hold([7, -13], [0.96, -0.28], [2, -12]);
    else if (line === 'low') hold([9, 3], [0.8, 0.6], [5, 0]);
    else if (line) hold([9, -5], [0.72, -0.69], [6, -1]);
    else hold([8, -5], [0.22, -0.97], [6, -1]);
  } else if (!enemy && (a.charge > 0 || (a.swordHeld && !a.move))) {
    const shiver = Math.sin(game.sceneTime * 55) * a.charge * 0.8;
    tilt(-0.12);
    hold([-9 + shiver, -7], [-0.55, -0.83], [-5 + shiver, -3]);
  } else if (!enemy && a.flourishT > 0) {
    const k = 1 - a.flourishT / 0.55,
      spin = -1.05 + (1 - (1 - k) ** 2) * TAU * 2;
    hold([10, -2], [Math.cos(spin), Math.sin(spin)]);
  } else if (!enemy && a.feintT > 0) {
    tilt(0.2);
    hold([6, -4], [0.7, -0.71]);
  } else if ((a.monk || kind === 'boxer' || (!enemy && a.swordLost && a.weaponMode === 'katana')) && pose === 'idle') {
    ({ head, neck, hip, legs, arms } = fightingStance(time));
  }
  if (twin && !stroke && !broken && !reeling) {
    // Arms wide, a blade in each, always bouncing on the balls of his feet.
    const bounce = Math.sin(time * 9) * 1.2;
    hold([10, -10 + bounce], [0.55, -0.84]);
    const grip = [-9, -3 - bounce];
    second = [grip, [-0.8, -0.6]];
    arms[1] = [[neck[0], neck[1]], [neck[0] - 6, neck[1] + 4], grip];
  } else if (kind === 'spearman' && !stroke && !broken && !reeling) {
    hold([5, 1], [0.985, -0.17], [-4, 3]); // couched at the hip, point forward
  } else if (enemy && kind === 'sickle' && !stroke && !broken && !reeling) {
    hold([10, 0], [1, 0], [3, 2]); // slack in the other hand
  } else if (kind === 'druid' && a.forceT > 0) {
    hold([4, -9], [0.25, -0.97], [15, -8]);
  } else if (kind === 'psion' && (a.psi?.mode || a.forceT > 0)) {
    // One open hand held out.
    const throwing = a.psi?.mode === 'throw';
    tilt(throwing ? -0.14 : 0.1);
    if (throwing) hold([-8, -12], [-0.5, -0.86], [9, -6]);
    else {
      hold([-5, 4], [-0.75, 0.66], [16, -9]);
    }
  } else if (a.hovering && kind === 'sickle') {
    hold([3, -18], [0, -1], [-6, -2]);
  } else if (a.gliding) {
    // Both hands up on the bar.
    arms = [
      [[neck[0], neck[1]], [-3, -11], [-5, -17]],
      a.weaponHold ? [[neck[0], neck[1]], [6, -4], [12, -4]] : [[neck[0], neck[1]], [6, -11], [7, -17]],
    ]; // prettier-ignore
  } else if (kind === 'gunslinger' && !broken && !reeling && !a.swordLost && (enemy || (!a.hand && !(a.guardT > 0)))) {
    const g = a.gun;
    if (g?.reload > 0) {
      tilt(0.1);
      hold([8, -1], [0, -1], [9 + Math.sin(time * 16) * 2, 2]); // thumbing them in
    } else if (g && (g.aim > 0 || g.left > 0)) {
      tilt(-0.1 - g.kick * 0.12);
      const up = Math.sin(g.angle) * 14;
      hold([(enemy ? 13 : 3 + Math.abs(Math.cos(g.angle)) * 10) - g.kick * 4, -8 + up - g.kick * 5], [1, 0], [-7, 3]);
    } else if (enemy) hold([6, 5], [1, 0], [-5, 4]); // low, by the holster
  } else if (kind === 'unbroken' && !stroke && !reeling) {
    hold([5, 4], [-0.8, -0.6], [8, 1]); // the great blade rests on one shoulder
  } else if (kind === 'thrower' && !broken && !reeling && a.arrowCD < 0.36 && a.sees) {
    const draw = 1 - a.arrowCD / 0.36;
    tilt(-0.16 * draw);
    hold([-4 - 5 * draw, -12 - 3 * draw], [0, -1], [9, -5]);
  }
  if (dual && !stroke && pose !== 'stealth') {
    // Two swords, two hands: a pose for each thing a pair of blades can do at rest.
    const breath = Math.sin(time * 2.3) * 0.5;
    if (locked || reeling)
      second = [
        [arms[1][2][0], arms[1][2][1]],
        [0.75, -0.66],
      ];
    else if (a.guardT > 0) {
      hold([5, 0], [0.56, -0.83]);
      second = [
        [13, 0],
        [-0.42, -0.91],
      ]; // crossed in front
    } else if (a.charge > 0 || a.swordHeld)
      second = [
        [-8, 1],
        [-0.93, -0.3],
      ];
    else if (a.flourishT > 0) {
      const spin = 2.2 - (1 - (a.flourishT / 0.55) ** 2) * TAU * 2;
      second = [
        [5, 4],
        [Math.cos(spin), Math.sin(spin)],
      ];
    } else if (pose === 'idle') {
      // One blade high over the shoulder, the other low and forward.
      hold([-4, -15 + breath], [0.93, -0.36]);
      second = [
        [10, 0 - breath],
        [0.9, 0.42],
      ];
    } else if (pose === 'run' || pose === 'dash' || pose === 'dash-start') {
      // Both swept back like wings.
      hold([neck[0] - 11, -5 + stride * 0.7], [-0.98, -0.2]);
      second = [
        [neck[0] - 9, 2 - stride * 0.7],
        [-0.9, 0.43],
      ];
    } else if (pose === 'rise' || pose === 'fall' || pose === 'double-jump') {
      hold([-9, -7], [-0.83, -0.56]);
      second = [
        [11, -4],
        [0.83, pose === 'fall' ? -0.56 : 0.56],
      ];
    } else
      second = [
        [arms[1][2][0], arms[1][2][1]],
        [0.8, -0.6],
      ];
    const [grip] = second;
    arms[1] = [[neck[0], neck[1]], [(neck[0] + grip[0]) * 0.5 + 1, (neck[1] + grip[1]) * 0.5 + 3], grip];
  }
  // Some jumps are somersaults: knees in, and the sword goes round with him.
  const turn = !enemy && a.flipT > 0 && !stroke && !a.hand && !a.rope && !(a.guardT > 0) ? flipTurn(a) : 0;
  if (turn) {
    const tuck = Math.sin(Math.PI * (1 - a.flipT / FLIP_TIME)) ** 0.6,
      knees = [
        [
          [hip[0], hip[1]],
          [hip[0] + 8, hip[1] - 1],
          [hip[0] + 3, hip[1] + 6],
        ],
        [
          [hip[0], hip[1]],
          [hip[0] + 6, hip[1] + 1.5],
          [hip[0] - 1, hip[1] + 6.5],
        ],
      ],
      round = ([x, y]) => [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
    legs = legs.map((leg, i) => leg.map((q, j) => q.map((v, k) => lerp(v, knees[i][j][k], tuck))));
    weapon = round(weapon);
    readyDir = round(readyDir);
    if (second) second = second.map(round);
  }
  c.save();
  c.translate(a.x, a.y - lift);
  c.rotate(turn * face);
  if (!enemy) {
    const settle = 1 - Momentum.smooth(a.anim?.blend || 1);
    const running = pose === 'run' || pose === 'brake' || pose === 'dash' || pose === 'dash-start';
    // A few degrees of shoulder inertia on pose transitions; feet remain planted.
    const recoil = clamp((a.vx || 0) / PHYS.groundMax, -1, 1);
    c.translate(0, settle * (pose === 'land' ? 1.4 : pose === 'rise' ? -1.2 : 0.5));
    if (running) c.rotate(recoil * 0.025 * settle);
  }
  if (!enemy && pose === 'roll') c.rotate(face * Math.sin(game.sceneTime * 14) * 0.38);
  if (stroke) {
    c.translate(0, -stroke.hop);
    c.rotate(stroke.roll);
    c.scale(bodyTurn(stroke.facing), 1);
  } else if (enemy && a.vault > 0 && !a.onGround) {
    // An assassin going over the top tucks into a somersault.
    c.rotate(face * TAU * Momentum.smooth(1 - a.vault / 0.5));
  }
  if (a.held) c.rotate(a.tumble);
  else if (a.downT > 0) {
    // Flat on their back, then up again over the last quarter second.
    const flat = Math.min(1, a.downT / 0.25);
    c.translate(0, 6 * flat);
    c.rotate(-1.45 * flat * face);
  }
  if ((!enemy || a.monk) && a.hand) {
    const held = holdBody(a.hand);
    if (held) {
      c.translate(held[1] * face, held[2]);
      c.rotate(held[0] * face);
    }
    c.rotate(handFlip(a.hand) * face);
    c.scale(bodyTurn(handSpin(a.hand)), 1);
  }
  c.scale(face * size, size);
  if (!enemy && !a.ghost && hidden()) c.globalAlpha = 0.33;
  if (enemy && a.faint) c.globalAlpha = 0.3;
  if (!enemy && a.inv > 0 && Math.floor(game.sceneTime * 18) % 2 === 0) {
    c.restore();
    return;
  }
  c.lineCap = c.lineJoin = 'round';
  const limb = ([a, b, d], width) => {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    c.quadraticCurveTo(b[0], b[1], (b[0] + d[0]) / 2, (b[1] + d[1]) / 2);
    c.lineTo(d[0], d[1]);
    c.lineWidth = width;
    c.stroke();
  };
  if (kind === 'psion')
    drawCloak(
      neck,
      hip,
      { vx: a.vx || 0, vy: a.vy || 0, face, onGround: a.onGround, hovering: a.hovering },
      game.worldTime,
      enemy ? '#1b1822' : '#121017',
    );
  if (kind === 'druid') drawWings(neck, a, enemy);
  const heavy = enemy && a.armored;
  // Enemies are painted twice: a slightly fatter dark figure, then the white one on top.
  // The one that cannot be hurt has a red edge.
  const edge = a.undying ? [EDGE, 2.1] : [OUTLINE, 1.3],
    coats = enemy && ink === INK.enemy ? [edge, [ink, 0]] : [[ink, 0]];
  for (const [color, grow] of coats) {
    c.strokeStyle = c.fillStyle = color;
    for (const joint of legs) limb(joint, (heavy ? 4.4 : 3.5) + grow * 2);
    limb(
      [neck, [(neck[0] + hip[0]) / 2, (neck[1] + hip[1]) / 2], hip],
      (a.undying ? 11 : a.invulnerable ? 9.5 : heavy ? 7.5 : 5.2) + grow * 2,
    );
    for (const joint of arms) limb(joint, (heavy ? 3.8 : 3) + grow * 2);
    if (kind === 'boxer')
      for (const [, , [gx, gy]] of arms) {
        const ink2 = grow ? '#4d0f18' : '#c02a3a';
        c.fillStyle = ink2;
        c.beginPath();
        c.arc(gx, gy, 2.8 + grow, 0, TAU);
        c.fill();
      }
    c.fillStyle = color;
    c.beginPath();
    c.arc(head[0], head[1], 5.6 + grow, 0, TAU);
    c.fill();
    headgear(a, enemy, head, speed, stride, time, grow);
  }
  if (kind === 'bulwark' && !a.held && !(a.downT > 0)) drawTowerShield(a, broken || reeling);
  if (a.gliding) {
    const flap = Math.sin(game.worldTime * 11) * 1.2;
    c.fillStyle = '#3f8a57';
    c.strokeStyle = '#1f4a2d';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-30, -14 + flap);
    c.quadraticCurveTo(-13, -36, 2, -31);
    c.quadraticCurveTo(18, -36, 32, -15 - flap);
    c.quadraticCurveTo(19, -23, 10, -19);
    c.quadraticCurveTo(1, -25, -8, -19);
    c.quadraticCurveTo(-18, -23, -30, -14 + flap);
    c.fill();
    c.stroke();
    line(2, -31, 1, -20, 1, '#1f4a2d');
    line(-14, -20, -4, -5, 1, '#5f4a35');
    line(17, -20, 6, -5, 1, '#5f4a35');
  }
  c.restore();
  // Every movement pose places the katana in a different hand location. Slashes
  // begin at that position, not at the character's center.
  const hand = { x: a.x + weapon[0] * face * size, y: a.y - lift + weapon[1] * size };
  if (kind === 'gunslinger' && !a.swordLost && !a.held && !(a.downT > 0) && a.weaponMode !== 'bow' && !unseenPlayer) {
    // Used as a club, it goes where the blow goes.
    const clubbed = stroke && a.move.butt;
    if (a.gun?.kind === 'twin') drawRevolver(a, { x: hand.x - face * 5, y: hand.y + 5 }, null);
    if (stroke && a.move.name === 'bullwhip') drawWhip(stroke);
    drawRevolver(a, clubbed ? stroke.hand : hand, clubbed ? stroke.angle : null);
    if (stroke && a.move.shot && !a.ghost) drawTracer(stroke);
  }
  if (kind === 'sickle' && a.downT > 0 && !a.swordLost) return drawKama(a.x + face * 14, a.y + 10, 0, 1);
  if (enemy && a.downT > 0 && !empty && !a.unarmed && !a.swordLost)
    // Knocked flat: the sword lies beside them until they are up.
    return drawBlade(
      { x: a.x + face * 6, y: a.y + 10 },
      face > 0 ? 0 : Math.PI,
      KATANA.length * (kind === 'spearman' ? 2 : 1),
      bladeColor,
      2.8,
      kind,
    );
  if (kind === 'thrower' && a.arrowCD < 0.5 && !reeling && !broken && !a.held && !(a.downT > 0))
    drawStar(hand.x, hand.y, 4.6, time * 6, '#111117');
  if (enemy && (empty || a.unarmed || a.swordLost || a.held)) return; // Empty hand until the thrown sword is retrieved.
  if (!enemy && kind === 'elf' && (!stroke || a.swordLost)) return; // the knife is out only while it cuts
  if (!enemy && kind !== 'elf' && (a.swordLost || a.weaponMode !== 'katana')) return; // No weapon drawn once BOTH swords have been thrown.
  if (a.psi?.saber) return; // on its way back to him
  if (!enemy && kind === 'gunslinger' && pose !== 'stealth') return;

  if (a.mount?.kind === 'dragon') return; // both hands full
  if (!enemy && pose === 'stealth') {
    // Short black sheath at the hip, not a usable drawn blade.
    line(a.x - 8 * face, a.y + 7, a.x + 4 * face, a.y + 1, 2.6, '#000000');
    return;
  }
  if (kind === 'sickle' && a.rope) return; // he is hanging from it
  if (kind === 'sickle') {
    const wound = enemy ? 0 : Math.max(a.charge || 0, a.swordHeld ? 0.15 : 0);
    if (a.twin === true) drawTwinChain(a, hand, stroke, wound);
    return drawLiveChain(a, hand, stroke, wound);
  }
  if (stroke && a.move.thrown && stroke.phase === 'active') {
    // It is out there, going round.
    const turn = game.sceneTime * 26 * face,
      long = kind === 'psion' ? 30 : 38,
      from = { x: stroke.tip.x - (Math.cos(turn) * long) / 2, y: stroke.tip.y - (Math.sin(turn) * long) / 2 };
    return drawBlade(from, turn, long, bladeColor);
  }
  if (stroke) {
    drawCut(a, enemy, stroke);
    if (offhand) drawCut(a, enemy, offhand, twin ? twinStroke : offStroke);
    return;
  }
  const mag = Math.hypot(readyDir[0], readyDir[1]) || 1,
    dir = { x: (readyDir[0] * face) / mag, y: readyDir[1] / mag };
  if (kind === 'spearman' || kind === 'unbroken')
    return drawBlade(hand, Math.atan2(dir.y, dir.x), KATANA.length * REACH[kind] * 1.3, bladeColor, 2.8, kind);
  const blade = enemy ? KATANA.length * (REACH[kind] || 1) : KATANA.playerLength * (kind === 'psion' ? 1.4 : 1);
  const length =
    !enemy && !dual && pose === 'idle' && !a.guardT && !a.charge ? blade * KATANA.readyMultiplier : blade * 1.12;
  drawBlade(hand, Math.atan2(dir.y, dir.x), length, bladeColor);
  if (enemy ? a.guard > 0 && !broken : a.guardT > 0) {
    // A short bright edge marks a live guard; it is widest inside the parry window.
    const fresh = !enemy && a.guardAge < PERFECT_PARRY;
    line(
      hand.x + dir.x * 6,
      hand.y + dir.y * 6,
      hand.x + dir.x * length,
      hand.y + dir.y * length,
      fresh ? 3.4 : 1.4,
      fresh ? '#fff4c2' : '#e9eef6',
    );
  }
  if (!enemy && a.charge > 0) {
    const full = a.charge >= 1;
    c.save();
    c.globalAlpha = 0.25 + a.charge * 0.6;
    line(
      hand.x,
      hand.y,
      hand.x + dir.x * length * a.charge,
      hand.y + dir.y * length * a.charge,
      full ? 3.6 : 2,
      full ? '#ffe08a' : '#ffffff',
    );
    c.restore();
  }
  if (second) {
    const [grip, way] = second;
    drawBlade(
      { x: a.x + grip[0] * face * size, y: a.y - lift + grip[1] * size },
      Math.atan2(way[1], way[0] * face),
      blade * 1.05,
      bladeColor,
    );
  }
}

// Drawn in the figure's own ink, so it only ever changes the outline.
export function headgear(a, enemy, [x, y], speed, stride, time, grow = 0) {
  const shape = (...points) => {
    c.beginPath();
    for (const [px, py] of points) c.lineTo(x + px, y + py);
    c.closePath();
    c.fill();
    if (!grow) return;
    c.lineWidth = grow * 2;
    c.stroke();
  };
  if (enemy && a.rival && a.type !== 'rival' && !grow)
    for (const drop of [0, 3.5]) {
      // You, but for the scarf.
      c.strokeStyle = '#6a4fc0';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x - 2, y + 5.5);
      c.quadraticCurveTo(x - 12, y + 4 + drop, x - 20 - speed * 6, y + 7 + drop - speed * 5 + Math.sin(time * 5 + drop) * 2); // prettier-ignore
      c.stroke();
    }
  const look = enemy ? a.type : a.who,
    detail = enemy ? OUTLINE : '#9a94a8'; // lines that show on white, or on black
  if (look === 'escort') return;
  if (look === 'boxer') {
    // A plain red band, knotted behind.
    if (grow) return;
    line(x - 5.4, y - 2.6, x + 5.6, y - 3, 2, '#c02a3a');
    line(x - 5.4, y - 2.6, x - 8.6, y - 0.6 + Math.sin(game.worldTime * 7) * 0.6, 1.6, '#c02a3a');
    return;
  }
  if (look === 'psion') {
    // A deep hood, nothing under it but two red points.
    const hood = enemy ? '#1b1822' : '#121017';
    if (grow) return;
    c.fillStyle = hood;
    c.beginPath();
    c.moveTo(x + 6.5, y - 3.5);
    c.quadraticCurveTo(x + 4, y - 9.5, x - 2, y - 9);
    c.quadraticCurveTo(x - 9.5, y - 7.5, x - 9.5, y + 3);
    c.quadraticCurveTo(x - 9, y + 8, x - 4, y + 9);
    c.lineTo(x + 5, y + 6.5);
    c.quadraticCurveTo(x + 8.5, y + 1, x + 6.5, y - 3.5);
    c.fill();
    c.strokeStyle = '#4a4356';
    c.lineWidth = 0.9;
    c.stroke();
    c.fillStyle = '#ff3048';
    c.fillRect(x + 1, y - 1.6, 2, 1.7);
    c.fillRect(x + 4.6, y - 1.6, 1.8, 1.7);
    return;
  }
  if (enemy && a.type === 'rival') {
    // A dark half mask, and a long scarf that never quite settles.
    c.lineWidth = 3 + grow * 2;
    for (const drop of [0, 4]) {
      c.beginPath();
      c.moveTo(x - 2, y + 5);
      c.quadraticCurveTo(
        x - 13,
        y + 3 + drop,
        x - 21 - speed * 6,
        y + 6 + drop - speed * 5 + Math.sin(time * 5 + drop) * 2,
      );
      c.stroke();
    }
    if (grow) return;
    c.fillStyle = OUTLINE;
    c.beginPath();
    c.arc(x, y, 5.6, -0.75, 0.75);
    c.fill();
    return;
  }
  if (enemy && a.monk) {
    // A shaved head, a long white beard, and beads.
    shape([3, 3], [8, 5], [6, 14], [1, 8]);
    if (!grow) {
      c.fillStyle = OUTLINE;
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(x - 6 + i * 2.6, y + 8 + Math.sin((i / 4) * Math.PI) * 3, 1.3, 0, TAU);
        c.fill();
      }
    }
    return;
  }
  if (enemy && a.type === 'spearman') return shape([-7.5, -1], [-5, -5.5], [0, -13], [5, -5.5], [7.5, -1]); // pointed helm
  if (look === 'sickle') {
    // The nón lá: a wide cone of palm leaf, tied under the chin.
    shape([-16, 1], [0, -13], [16, 1], [0, -1.5]);
    if (grow) return;
    c.strokeStyle = detail;
    c.lineWidth = 0.9;
    for (const [w, h] of [
      [9.5, -4.5],
      [5, -8.5],
    ]) {
      c.beginPath();
      c.moveTo(x - w, y + h);
      c.quadraticCurveTo(x, y + h + 2.4, x + w, y + h);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(x - 5.5, y);
    c.quadraticCurveTo(x, y + 9, x + 5.5, y);
    c.stroke();
    return;
  }
  if (look === 'elf') {
    // Long ears, a green cap with the point blown back, and a quiver.
    const blow = clamp((a.vx || 0) * (a.face || 1) * 0.012, -2, 4) + Math.sin(game.worldTime * 5) * 0.7;
    shape([-1, -1], [-11, -5.5], [-4, 2.6]);
    if (grow) return;
    c.fillStyle = '#3f8a57';
    c.beginPath();
    c.moveTo(x + 6.4, y - 2.6);
    c.quadraticCurveTo(x + 4, y - 9, x - 2, y - 8.4);
    c.quadraticCurveTo(x - 8, y - 9, x - 15, y - 4 - blow);
    c.quadraticCurveTo(x - 9, y - 4, x - 5.6, y - 2.2);
    c.fill();
    line(x + 1, y - 7, x - 5, y - 14 - blow * 0.5, 1.5, '#e9e2c8');
    line(x - 9, y + 6, x - 4, y + 17, 4.2, '#6b4d31');
    for (const q of [-1.6, 0.6, 2.8]) line(x - 9 + q, y + 6, x - 11 + q * 1.3, y + 1, 1.2, '#e9e2c8');
    return;
  }
  if (look === 'druid') {
    // A hood of leaves, and a stag's horns.
    shape([-6, 3], [-8, -3], [-3, -7.5], [3, -7], [6.5, -2], [3, -3.5], [-3, -3]);
    if (grow) return;
    c.fillStyle = '#4f7d4a';
    for (const [lx, ly, turn] of [
      [-6, 0, 2.2],
      [-5, -4.5, 2.9],
      [-1, -7, -2.4],
      [3.5, -5.8, -1.2],
    ]) {
      // prettier-ignore
      c.beginPath();
      c.ellipse(x + lx, y + ly, 4.2, 2.1, turn, 0, TAU);
      c.fill();
    }
    for (const back of [0, 4]) {
      line(x + 1 - back, y - 6, x - 3 - back, y - 13, 1.6, '#7a5b3a');
      line(x - 3 - back, y - 13, x + 0.5 - back, y - 18, 1.5, '#7a5b3a');
      line(x - 1.6 - back, y - 10.5, x - 6 - back, y - 13.5, 1.3, '#7a5b3a');
    }
    return;
  }
  if (look === 'gunslinger') {
    // A creased crown, a brim curled up at the sides, and a bandana.
    shape(
      [-16, -5.5],
      [-12, -2.5],
      [12, -2.5],
      [16, -5.5],
      [8, -4.5],
      [6.5, -13],
      [2, -11.4],
      [-1, -13.4],
      [-6, -12.6],
      [-7.5, -4.5],
    );
    shape([-3, 3], [6, 3], [2.5, 9.5]);
    if (grow) return;
    c.fillStyle = detail;
    c.fillRect(x - 7, y - 6.6, 14, 2);
    c.fillStyle = RED;
    c.beginPath();
    c.moveTo(x - 2.5, y + 3.4);
    c.lineTo(x + 6, y + 2.6);
    c.lineTo(x + 2.4, y + 8.6);
    c.fill();
    return;
  }
  if (enemy && a.type === 'berserker')
    // A mane that stands on end.
    return shape([-3, 5], [-13, 3], [-7, -1], [-14, -5], [-6, -5], [-9, -13], [-1, -7], [2, -14], [4, -5]);
  if (enemy && a.type === 'bulwark') return shape([-6.5, 1], [-6, -6], [0, -8.4], [6, -6], [7.5, 0]); // skullcap
  if (enemy && a.type === 'thrower') {
    shape([-5, -2.5], [6, -2.5], [6, -5.6], [0, -7.4], [-5, -5.6]); // cloth cap
    shape([-4, 1], [-12 - speed * 4, 7 + stride * 0.4], [-3, 5]);
    return;
  }
  if (enemy && a.undying) {
    // Great horns, wide plates, and one red eye.
    shape([-6, 0], [-12, 7], [-3, 5]);
    shape([-3, -4], [-11, -6], [-15, -13], [-9, -10.5], [-1, -8]);
    shape([1, -8], [9, -10.5], [15, -13], [12, -6], [4, -3]);
    shape([-9, 6], [8, 6], [12, 12.5], [6, 11], [-7, 11], [-13, 12.5]);
    if (grow) return;
    c.fillStyle = RED;
    c.fillRect(x + 1.4, y - 1.8, 4.6, 2.2);
    return;
  }
  if (enemy && a.type === 'novice') return shape([-11, -1.5], [0, -10], [11, -1.5]); // straw hat
  if (enemy && a.armored && a.invulnerable) {
    // The knight's flat-topped great helm, with the one slit he sees through.
    shape([-6, -7.5], [6, -7.5], [7, 4.5], [-6, 4.5]);
    if (grow) return;
    c.fillStyle = OUTLINE;
    c.fillRect(x, y - 2.6, 7, 1.7);
    return;
  }
  if (enemy && a.armored) {
    // The samurai's crescent crest and flared neck guard.
    shape([-6, -1], [-10, 5], [-3, 4]);
    c.beginPath();
    c.arc(x + 1, y - 11, 7, 0.35, Math.PI - 0.35);
    c.lineWidth = 2 + grow * 2;
    c.stroke();
    return;
  }
  if (enemy && a.type === 'assassin') shape([-5, 1], [-7, -8], [2, -5.4]); // peaked hood
  // The tails of a headband, streaming with speed.
  c.lineWidth = 1.6 + grow * 2;
  c.beginPath();
  c.moveTo(x - 4.2, y - 1.4);
  c.quadraticCurveTo(
    x - 8.4 - speed * 2.1,
    y - 3.6 + stride * 0.25,
    x - 11 - speed * 3.2,
    y - 4.7 + stride * 0.38 + Math.sin(time * 3.5) * 0.65,
  );
  c.stroke();
}

const twinStroke = (a, m, t) => strokeAt(a, m, t, { off: 'cross' });
// Rest it on the floor and it comes up to its owner's eyes.
function drawTowerShield(a, dropped) {
  const out = a.move && a.moveT > a.move.windup ? (a.move.shove ? 9 : -6) : 0,
    x = dropped ? 13 : 11 + out,
    y = dropped ? 8 : 0;
  c.save();
  c.translate(x, y);
  if (dropped) c.rotate(1.1);
  c.beginPath();
  c.moveTo(-3, -17);
  c.quadraticCurveTo(7, 0, -3, 16);
  c.lineTo(-7, 15);
  c.quadraticCurveTo(1, 0, -7, -16);
  c.closePath();
  c.strokeStyle = OUTLINE;
  c.lineWidth = 2.8;
  c.stroke();
  c.fillStyle = ENEMY_INK;
  c.fill();
  c.fillStyle = OUTLINE;
  c.beginPath();
  c.arc(1.6, 0, 2.4, 0, TAU);
  c.fill();
  c.restore();
}
// A spear is a shaft with a leaf of steel; a great sword is only a broader blade.
function drawBlade(hand, angle, length, color, width = 2.8, kind = null) {
  if (wielding === 'psion') return drawBeam(hand, angle, length);
  if (wielding === 'druid') return drawStaff(hand, angle, length, lit);
  kind ??= lent;
  const x = Math.cos(angle),
    y = Math.sin(angle);
  if (kind === 'unbroken') width = 4.4;
  if (kind === 'spearman') {
    const tip = { x: hand.x + x * length, y: hand.y + y * length },
      neck = { x: tip.x - x * 11, y: tip.y - y * 11 };
    line(hand.x - x * 17, hand.y - y * 17, neck.x, neck.y, 2.2, '#4a3a34');
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(tip.x, tip.y);
    c.lineTo(neck.x + x * 4 - y * 3.2, neck.y + y * 4 + x * 3.2);
    c.lineTo(neck.x, neck.y);
    c.lineTo(neck.x + x * 4 + y * 3.2, neck.y + y * 4 - x * 3.2);
    c.fill();
    return;
  }
  line(hand.x - x * 5, hand.y - y * 5, hand.x + x * 2, hand.y + y * 2, 3.5, '#111117');
  line(hand.x + x * 2, hand.y + y * 2, hand.x + x * length, hand.y + y * length, width, color);
  line(hand.x + x * 2 - y * 3, hand.y + y * 2 + x * 3, hand.x + x * 2 + y * 3, hand.y + y * 2 - x * 3, 1.9, '#09090c');
}

// The blade in motion: a tapering ribbon along the true path of its edge.
function drawCut(a, enemy, stroke, path = strokeAt) {
  const m = a.move,
    t = enemy ? a.moveT : moveTime(a),
    hot = m.heavy || m.damage > 1,
    ribbon = wielding === 'psion' ? '#ff3048' : enemy ? (m.heavy ? RED : '#c9808a') : hot ? '#ffd76a' : '#ffffff';
  if (a.ghost) return;
  const start = Math.max(m.windup, t - (m.finish ? 0.15 : m.flat || m.flip ? 0.12 : 0.085)),
    end = Math.min(t, m.windup + m.active + 0.05),
    steps = m.spin > 1 ? 48 : m.flat || m.flip ? 30 : 12;
  if (m.straight) {
    // A lunge leaves a needle of light along its line, not an arc.
    const fade = clamp(1 - (t - m.windup - m.active * 0.6) / 0.14, 0, 1);
    if (t > m.windup && fade > 0) {
      const x = Math.cos(stroke.angle),
        y = Math.sin(stroke.angle),
        back = 52;
      c.save();
      c.globalAlpha = 0.85 * fade;
      c.fillStyle = ribbon;
      c.beginPath();
      c.moveTo(stroke.tip.x + x * 5, stroke.tip.y + y * 5);
      c.lineTo(stroke.tip.x - x * 16 - y * 4, stroke.tip.y - y * 16 + x * 4);
      c.lineTo(stroke.tip.x - x * back, stroke.tip.y - y * back);
      c.lineTo(stroke.tip.x - x * 16 + y * 4, stroke.tip.y - y * 16 - x * 4);
      c.fill();
      c.restore();
    }
  } else if (end > start) {
    c.save();
    c.fillStyle = ribbon;
    let before = null;
    for (let i = 0; i <= steps; i++) {
      const s = path(a, m, lerp(start, end, i / steps)),
        inner = lerp(0.86, 0.3, i / steps); // thin at the tail, broad at the blade
      const q = { x: lerp(s.hand.x, s.tip.x, inner), y: lerp(s.hand.y, s.tip.y, inner), tip: s.tip };
      if (before) {
        c.globalAlpha = (i / steps) ** 1.6 * (path === offStroke ? 0.6 : hot ? 0.95 : 0.8);
        c.beginPath();
        c.moveTo(before.tip.x, before.tip.y);
        c.lineTo(q.tip.x, q.tip.y);
        c.lineTo(q.x, q.y);
        c.lineTo(before.x, before.y);
        c.closePath();
        c.fill();
      }
      before = q;
    }
    c.restore();
  }
  const danger = enemy && m.heavy && stroke.phase !== 'recover';
  drawBlade(
    stroke.hand,
    stroke.angle,
    Math.hypot(stroke.tip.x - stroke.hand.x, stroke.tip.y - stroke.hand.y),
    danger ? RED : '#09090c',
    danger ? 3.8 : 2.9,
    enemy ? a.type : null,
  );
  if (enemy && stroke.phase === 'windup' && stroke.k > 0.62 && !a.feint) {
    // The glint means it is coming. A fake never glints.
    const r = 9 * Math.sin(((stroke.k - 0.62) / 0.38) * Math.PI),
      color = m.heavy ? '#ff5a6a' : '#fff8dc';
    line(stroke.tip.x - r, stroke.tip.y, stroke.tip.x + r, stroke.tip.y, 1.8, color);
    line(stroke.tip.x, stroke.tip.y - r, stroke.tip.x, stroke.tip.y + r, 1.8, color);
  }
}

// Recent poses, stamped with scene time so the trail looks the same at any frame rate.
const TRAIL = [
  [0.15, 0.08],
  [0.1, 0.14],
  [0.05, 0.22],
];
let past = [];
const leavesTrail = () =>
  (p.move && (p.onBeat || p.move.damage > 1 || p.move.flip || p.move.spin)) ||
  p.dashStartup > 0 ||
  p.dashActive > 0 ||
  p.move?.pitch ||
  p.specials.slow.active > 0 ||
  p.hand?.move.trail ||
  isSliding();
export function drawNinja() {
  const now = game.sceneTime,
    last = past[past.length - 1];
  // A new room, a rewind or a teleport must not smear across the screen.
  if (p.dead || unseen() || (last && (last.at > now || Math.hypot(last.x - p.x, last.y - p.y) > 90))) past = [];
  past = past.filter((q) => now - q.at < 0.18);
  if (!p.dead && !unseen())
    past.push({
      ...p,
      anim: { ...p.anim },
      hand: p.hand && { ...p.hand },
      flipT: p.flipT,
      flipDir: p.flipDir,
      pose: getPose(),
      at: now,
      lit: leavesTrail(),
      ghost: true,
    });
  // Each ghost was lit when it was laid down, so a trail dissolves instead of vanishing.
  for (const [age, alpha] of TRAIL) {
    const ghost = past.find((q) => now - q.at <= age);
    if (
      !ghost?.lit ||
      now - ghost.at < age - 0.03 ||
      Math.hypot(ghost.x - p.x, ghost.y - p.y) + (p.move || p.hand ? 9 : 0) < 6
    )
      continue;
    c.save();
    c.globalAlpha = alpha;
    drawFigure(ghost);
    c.restore();
  }
  drawFigure(p, false);
}

// A body, from its joints. The clothes are the same ones he wore standing up.
//   nodes  head, neck, hip and both of everything else, as the ragdoll in ragdoll.js names them
const JOINTS = ['Knee', 'Foot', 'Elbow', 'Hand'];
export function drawFallen(a, nodes, enemy = false) {
  const kind = enemy ? a.type : a.who,
    { head, neck, hip } = nodes,
    face = a.face || 1,
    heavy = enemy && a.armored;
  c.save();
  c.lineCap = c.lineJoin = 'round';
  if (kind === 'psion') {
    // The cloak lies wherever it came down.
    c.fillStyle = enemy ? '#1b1822' : '#121017';
    c.strokeStyle = '#4a4356';
    c.lineWidth = 0.9;
    const { leftKnee: a1, leftFoot: a2, rightFoot: b2 } = nodes;
    c.beginPath();
    c.moveTo(neck.x, neck.y - 5);
    c.quadraticCurveTo(a1.x, a1.y - 7, a2.x - face * 3, a2.y + 2);
    c.lineTo((a2.x + b2.x) / 2, Math.max(a2.y, b2.y) + 3);
    c.lineTo(b2.x, b2.y + 2);
    c.quadraticCurveTo(hip.x + face * 5, hip.y - 3, neck.x + face * 3, neck.y + 3);
    c.closePath();
    c.fill();
    c.stroke();
  }
  const coats = enemy
    ? [
        [OUTLINE, 1.3],
        [ENEMY_INK, 0],
      ]
    : [[INK.player, 0]];
  for (const [ink, grow] of coats) {
    const limb = (from, to, width) => line(from.x, from.y, to.x, to.y, width + grow * 2, ink);
    for (const side of ['left', 'right']) {
      const [knee, foot, elbow, hand] = JOINTS.map((q) => nodes[side + q]);
      limb(hip, knee, 3.4);
      limb(knee, foot, 3.2);
      limb(neck, elbow, 3);
      limb(elbow, hand, 2.8);
      if (kind === 'boxer') {
        const red = grow ? '#4d0f18' : '#c02a3a';
        c.fillStyle = red;
        c.beginPath();
        c.arc(hand.x, hand.y, 2.5 + grow, 0, TAU);
        c.fill();
      }
    }
    limb(neck, hip, a.undying ? 11 : a.invulnerable ? 9 : heavy ? 7.5 : 5.2);
    // His head, and whatever he had on it, turned the way his neck now points.
    c.save();
    c.translate(head.x, head.y);
    c.rotate(Math.atan2(head.y - neck.y, head.x - neck.x) + Math.PI / 2);
    c.scale(face, 1);
    c.fillStyle = c.strokeStyle = ink;
    c.beginPath();
    c.arc(0, 0, 5.4 + grow, 0, TAU);
    c.fill();
    headgear({ ...a, vx: 0 }, enemy, [0, 0], 0, 0, 0, grow);
    c.restore();
  }
  c.restore();
}
// Enemies fall flat rather than in pieces. This is the one shape they all come to rest in, and
// what they were carrying, beside them.
const FLAT = {
  head: [0, -12], neck: [0, -5], hip: [0, 5], leftKnee: [-4, 10], leftFoot: [-6, 17], rightKnee: [5, 10], rightFoot: [6, 16], leftElbow: [-5, 0], leftHand: [-9, 4], rightElbow: [6, -2], rightHand: [11, 2],
}; // prettier-ignore
export function drawBody(b) {
  const nodes = Object.fromEntries(Object.entries(FLAT).map(([name, [x, y]]) => [name, { x, y }]));
  drawFallen({ ...b, face: 1 }, nodes, true);
  if (b.bare) return;
  const { type } = b;
  if (type === 'sickle') drawKama(15, 6, 1.2, 1);
  else if (type === 'gunslinger') line(11, 2, 13, 12, 2.8, '#09090c');
  else if (type === 'elf' || type === 'archer') {
    c.strokeStyle = type === 'elf' ? '#8a6236' : '#09090c';
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(8, 4, 12, -1, 1);
    c.stroke();
  } else if (type === 'psion') line(12, 2, 13, 8, 3.4, '#3a3740');
  else if (type === 'druid') line(12, -16, 13, 16, 2.8, '#6b4a2d');
  else if (!MINDS[type]?.ranged && type !== 'boxer' && type !== 'bulwark')
    line(12, -6, 13, KATANA.length * (REACH[type] || 1) - 8, 2.2, '#09090c');
}
