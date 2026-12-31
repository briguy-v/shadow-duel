import { createRagdolls } from '../../engine/physics/index.js';
import { c } from '../core/canvas.js';
import { DT, KATANA, PHYS } from '../core/config.js';
import { inkOf, looksOf } from '../core/fighters.js';
import { clamp } from '../core/math.js';
import { p, world } from '../core/state.js';
import { nearby } from '../room/collision.js';
import { drawKama } from './draw-arms.js';
import { drawFallen } from './draw-figure.js';
import { line, pen } from './draw-shapes.js';

// Everyone who falls is one of these (engine/physics/ragdoll.js); this file draws his.
const ragdolls = createRagdolls({
  tick: DT,
  gravity: () => PHYS.gravityRelease * PHYS.gravityCoefficient,
  near: nearby,
  size: () => world,
});
export const ragdollFor = ragdolls.fall,
  stepRagdoll = ragdolls.step;
export const updateDeathRagdoll = (dt) => p?.ragdoll && stepRagdoll(p.ragdoll, dt);

export function drawDeathRagdoll() {
  const r = p?.ragdoll;
  if (!r) return;
  if (p.deadT < 0.75) pen.unravel(p, inkOf(p.who), 0.75 - p.deadT);
  c.save();
  c.globalAlpha = clamp(0.25 + p.deadT * 1.6, 0, 1);
  drawFallen(p, r.nodes);
  c.restore();
  // What he was holding goes down with his wrist.
  const { rightHand: hand, rightElbow: elbow } = r.nodes,
    angle = Math.atan2(hand.y - elbow.y, hand.x - elbow.x),
    out = (length, width, ink, from = 0) =>
      line(hand.x + Math.cos(angle) * from, hand.y + Math.sin(angle) * from, hand.x + Math.cos(angle) * length, hand.y + Math.sin(angle) * length, width, ink); // prettier-ignore
  c.save();
  c.lineCap = 'round';
  if (p.swordLost) {
    c.restore();
    return;
  }
  if (looksOf(p.who) === 'psion')
    out(6, 3.4, '#3a3740'); // it went out when he did
  else if (looksOf(p.who) === 'gunslinger') {
    out(11, 2.8, '#09090c');
    out(4, 4.4, '#4a3a34', -1);
  } else if (looksOf(p.who) === 'sickle') {
    c.strokeStyle = '#55525d';
    c.lineWidth = 1.6;
    c.setLineDash([3, 2]);
    c.beginPath();
    c.moveTo(r.nodes.leftHand.x, r.nodes.leftHand.y);
    c.quadraticCurveTo((r.nodes.leftHand.x + hand.x) / 2, Math.max(r.nodes.leftHand.y, hand.y) + 6, hand.x, hand.y);
    c.stroke();
    c.setLineDash([]);
    drawKama(hand.x, hand.y, angle, p.face);
  } else if (looksOf(p.who) === 'elf') {
    c.translate(hand.x, hand.y);
    c.rotate(angle);
    c.strokeStyle = '#8a6236';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(0, -13);
    c.quadraticCurveTo(11, 0, 0, 13);
    c.stroke();
    line(0, -13, 0, 13, 0.9, '#817471');
  } else if (looksOf(p.who) === 'druid') {
    out(30, 2.8, '#6b4a2d', -18);
    out(34, 5, '#8fe39a', 30);
  } else out(KATANA.playerLength, 2.4, '#050506');
  c.restore();
}
