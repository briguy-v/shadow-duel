import { c } from '../core/canvas.js';
import { TAU, clamp } from '../core/math.js';
import { game, p, world } from '../core/state.js';
import { gust } from '../room/contraptions.js';
import { drawCord } from './draw-chain.js';
import { line, tracePoly, viewport } from './draw-shapes.js';
import { stoneFill, theme } from './theme.js';

const WOOD = '#6b5f5c',
  METAL = '#5d6470',
  BRASS = '#d3a83c';

const inView = (minX, maxX, minY, maxY) => {
  const v = viewport();
  return maxX > v.x - 40 && minX < v.x + v.width + 40 && maxY > v.y - 40 && minY < v.y + v.height + 40;
};
const path = (points) => {
  c.beginPath();
  points.forEach((v, i) => (i ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y)));
};
// Hills, bowls, arches and stones, each drawn whole so no seam shows.
// Tall grass, in front of whoever is standing in it. It leans out of the way of anyone inside.
export function drawCovers() {
  for (const q of world.covers) {
    if (!inView(q.x, q.x + q.w, q.y, q.y + q.h)) continue;
    const foot = q.y + q.h,
      blades = Math.round(q.w / 4.5);
    c.lineCap = 'round';
    for (const [ink, set, tall] of [
      ['rgba(47,90,66,.92)', 0, 1],
      ['rgba(78,133,92,.88)', 0.5, 0.8],
    ]) {
      c.strokeStyle = ink;
      c.lineWidth = 2.6;
      c.beginPath();
      for (let i = 0; i < blades; i++) {
        const x = q.x + ((i + set) / blades) * q.w,
          near = clamp(1 - Math.abs(x - p.x) / 22, 0, 1) * (p.y > q.y - 10 && p.y < foot + 10 ? 1 : 0),
          high = q.h * tall * (0.72 + 0.28 * Math.sin(i * 2.4 + set * 5)),
          lean = Math.sin(game.worldTime * 1.5 + i * 0.7) * 3 + near * 11 * (Math.sign(x - p.x) || 1);
        c.moveTo(x, foot + 1);
        c.quadraticCurveTo(x + lean * 0.2, foot - high * 0.6, x + lean, foot - high);
      }
      c.stroke();
    }
  }
}
// A thin curve to stand on: a bough, a bank of cloud, a tiled eave, a stretched canvas, or a rope bridge.
const RAILS = {
  forest: 'bough',
  garden: 'bough',
  snow: 'bough',
  swamp: 'bough',
  sky: 'cloud',
  temple: 'eave',
  dojo: 'eave',
  circus: 'canvas',
  harbor: 'spar',
};
function drawRail(pts) {
  const first = pts[0],
    last = pts[pts.length - 1],
    mid = pts[pts.length >> 1],
    humped = mid.y < (first.y + last.y) / 2 - 5,
    stroke = (dy, width, ink) => {
      path(pts.map((v) => ({ x: v.x, y: v.y + dy })));
      c.lineWidth = width;
      c.strokeStyle = ink;
      c.stroke();
    };
  let kind = RAILS[world.theme] || 'rope';
  if (kind === 'bough' && humped) kind = world.theme === 'swamp' ? 'cap' : 'crown';
  c.lineCap = c.lineJoin = 'round';
  if (kind === 'bough') {
    stroke(4, 8, '#4f3826');
    stroke(2, 3, '#80603f');
    for (let i = 1; i < pts.length; i += 3) {
      c.fillStyle = i % 2 ? '#4f8a4d' : '#6fa65c';
      c.beginPath();
      c.ellipse(pts[i].x, pts[i].y + 9 + (i % 3), 8, 4.5, i % 2 ? 0.5 : -0.5, 0, TAU);
      c.fill();
    }
  } else if (kind === 'crown') stroke(3, 5, 'rgba(47,84,48,.75)');
  else if (kind === 'cap') stroke(2, 3, 'rgba(255,240,230,.55)');
  else if (kind === 'cloud') {
    c.fillStyle = 'rgba(255,255,255,.96)';
    for (let i = 0; i < pts.length; i++) {
      const edge = Math.min(i, pts.length - 1 - i),
        r = 8 + Math.min(edge, 4) * 2.2 + (i % 2) * 2;
      c.beginPath();
      c.arc(pts[i].x, pts[i].y + r - 1, r, 0, TAU);
      c.fill();
    }
    stroke(1, 2, '#ffffff');
  } else if (kind === 'eave') {
    stroke(5, 11, '#5c3a30');
    stroke(1.5, 4, '#a4503f');
    for (let i = 1; i < pts.length - 1; i++) line(pts[i].x, pts[i].y + 3, pts[i].x, pts[i].y + 10, 2, '#3f2822');
  } else if (kind === 'canvas') {
    stroke(3, 6, '#f1e3cf');
    c.lineCap = 'butt';
    for (let i = 1; i < pts.length; i += 2) line(pts[i - 1].x, pts[i - 1].y + 3, pts[i].x, pts[i].y + 3, 6, '#c2504c');
  } else if (kind === 'spar') {
    stroke(3, 6, '#6b4a30');
    stroke(1.5, 2, '#a67a4c');
  } else {
    stroke(3, 6, '#7b7b88');
    c.lineCap = 'butt';
    for (let i = 1; i < pts.length - 1; i++) line(pts[i].x, pts[i].y, pts[i].x, pts[i].y + 6, 1.2, '#cfced6');
    for (const v of [first, last]) {
      c.fillStyle = WOOD;
      c.fillRect(v.x - 3, v.y - 5, 6, 13);
    }
  }
  c.lineCap = 'butt';
  c.lineJoin = 'miter';
}
export function drawForms() {
  const STONE = stoneFill(),
    LIT = theme().lit;
  for (const look of world.looks) {
    if (look.disc) {
      const { x, y, R } = look.disc;
      if (!inView(x - R, x + R, y - R, y + R)) continue;
      c.fillStyle = STONE;
      c.beginPath();
      c.arc(x, y, R, 0, TAU);
      c.fill();
      c.strokeStyle = LIT;
      c.lineWidth = 3;
      c.beginPath();
      if (look.turn) c.arc(x, y, R - 1.5, 0, TAU);
      else c.arc(x, y, R - 1.5, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();
      if (!look.turn) continue;
      // Marks that show which way it turns.
      for (let i = 0; i < 6; i++) {
        const a = (look.angle || 0) + (i / 6) * TAU;
        line(
          x + Math.cos(a) * R * 0.55,
          y + Math.sin(a) * R * 0.55,
          x + Math.cos(a) * (R - 7),
          y + Math.sin(a) * (R - 7),
          4,
          '#8d8b97',
        );
      }
      c.fillStyle = '#615f6a';
      c.beginPath();
      c.arc(x, y, R * 0.16, 0, TAU);
      c.fill();
      continue;
    }
    if (look.rail) {
      drawRail(look.rail);
      continue;
    }
    tracePoly(look.outline);
    c.fillStyle = STONE;
    c.fill();
    if (look.lit) {
      path(look.lit.map((v) => ({ x: v.x, y: v.y + 1.5 })));
      c.strokeStyle = LIT;
      c.lineWidth = 3;
      c.stroke();
    }
  }
}
export function drawContraptions() {
  for (const w of world.wheels) {
    const at = (i) => ({
      x: w.x + Math.cos((w.phase + i / 6) * TAU) * w.R,
      y: w.y + Math.sin((w.phase + i / 6) * TAU) * w.R,
    });
    c.strokeStyle = 'rgba(93,100,112,.5)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(w.x, w.y, w.R, 0, TAU);
    c.stroke();
    for (let i = 0; i < 6; i++) line(w.x, w.y, at(i).x, at(i).y, 3, 'rgba(93,100,112,.5)');
    c.fillStyle = METAL;
    c.beginPath();
    c.arc(w.x, w.y, 10, 0, TAU);
    c.fill();
  }
  for (const m of world.movers) {
    if (!m.tilt) continue;
    // The post under a seesaw.
    c.fillStyle = WOOD;
    c.beginPath();
    c.moveTo(m.tilt.x, m.tilt.y - 2);
    c.lineTo(m.tilt.x + 13, m.tilt.y + 34);
    c.lineTo(m.tilt.x - 13, m.tilt.y + 34);
    c.fill();
  }
  for (const s of world.solids) {
    if (!s.cracked) continue;
    const { minX, maxX, minY, maxY } = s.bounds;
    c.save();
    tracePoly(s.poly);
    c.clip();
    c.fillStyle = '#8f8a92';
    c.fillRect(minX, minY, maxX - minX, maxY - minY);
    for (let y = minY; y < maxY; y += 20) {
      line(minX, y + 4, (minX + maxX) / 2, y + 11, 1.6, '#4f4c57');
      line((minX + maxX) / 2, y + 11, maxX, y + 3, 1.6, '#4f4c57');
      line((minX + maxX) / 2, y + 11, (minX + maxX) / 2 - 4, y + 22, 1.6, '#4f4c57');
    }
    c.restore();
  }
  for (const [n, d] of world.drafts.entries()) {
    const blow = gust(n);
    // Streaks going up, and grit with them.
    c.fillStyle = 'rgba(111,163,175,.07)';
    c.fillRect(d.x, d.y, d.w, d.h);
    const lanes = Math.max(3, Math.round(d.w / 17));
    for (let i = 0; i < lanes; i++) {
      const at = 1 - ((game.worldTime * (0.32 + ((i * 7) % 5) * 0.05) + i * 0.37) % 1),
        x = d.x + ((i + 0.5) / lanes) * d.w + Math.sin(game.worldTime * 1.6 + i) * 3,
        y = d.y + at * d.h;
      line(
        x,
        y,
        x + Math.sin(y * 0.03) * 3,
        Math.min(d.y + d.h, y + 12 + 44 * blow),
        1 + blow,
        `rgba(90,150,165,${0.18 + 0.4 * blow})`,
      );
    }
  }
  for (const q of world.hangers) {
    line(q.x - 7, q.y - 6, q.x + 7, q.y - 6, 4, METAL);
    if (p.rope?.hook === q) continue;
    const sway = Math.sin(game.worldTime * 1.1 + q.x) * 4;
    drawCord([{ x: q.x, y: q.y - 4 }, { x: q.x + sway * 0.4, y: q.y + q.hangs * 0.5 }, { x: q.x + sway, y: q.y + q.hangs }]); // prettier-ignore
    line(q.x + sway, q.y + q.hangs - 4, q.x + sway, q.y + q.hangs + 3, 5, '#5f4a35');
  }
  for (const ring of world.rings) {
    if (ring.to) line(ring.from.x, ring.from.y - 9, ring.to.x, ring.to.y - 9, 1.6, '#8b8995');
    else if (!ring.home)
      for (let i = 0; i < 6; i++) {
        c.strokeStyle = i % 2 ? '#a77a1f' : '#e3b341';
        c.lineWidth = 1.8;
        c.beginPath();
        c.ellipse(ring.x, ring.y - 12 - i * 7, i % 2 ? 1.6 : 3, 4.6, 0, 0, TAU);
        c.stroke();
      }
    else line(ring.home.x, ring.home.y - 26, ring.x, ring.y - 8, 2, METAL);
    c.strokeStyle = ring.done ? '#61998d' : ring.home ? '#b8862a' : BRASS;
    c.lineWidth = 3.6;
    c.beginPath();
    c.arc(ring.x, ring.y, 7.5, 0, TAU);
    c.stroke();
    if (ring.home && !ring.done) {
      // How far it has been drawn.
      c.strokeStyle = '#fff1b8';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(ring.x, ring.y, 12, -Math.PI / 2, -Math.PI / 2 + TAU * ring.pulled);
      c.stroke();
    }
  }
  for (const b of world.boulders) {
    if (!b.alive) continue;
    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.angle);
    c.fillStyle = '#5c5966';
    c.beginPath();
    c.arc(0, 0, b.r, 0, TAU);
    c.fill();
    c.strokeStyle = '#3d3b46';
    c.lineWidth = 2;
    c.stroke();
    line(-13, -9, 2, -3, 2, '#474551');
    line(2, -3, 7, 11, 2, '#474551');
    line(9, -14, 13, -5, 2, '#474551');
    c.restore();
  }
}

// In a room bigger than the screen, small arrows at its edge show the way to what matters.
function targets() {
  const kind = world.mission?.kind,
    out = [];
  if (world.unlocked) return [[world.exit, '#3d9d91']];
  const gold = (list) => list.forEach((o) => out.push([o, '#c79a25']));
  gold(world.crates.filter((b) => b.alive && b.item === 'key'));
  if (world.quest || kind === 'hunt') gold(world.ninjas.filter((n) => n.alive && n.requiredKey && !n.keyReleased));
  if (kind === 'bowTargets') gold(world.bowTargets.filter((t) => !t.hit));
  if (kind === 'batHunt') gold(world.bats.filter((b) => b.alive));
  if ((world.quest || kind === 'relic') && !world.mainGoldCollected && world.mainGold) gold([world.mainGold]);
  if (world.quest) world.ninjas.forEach((n) => n.alive && n.rival && !n.clone && out.push([n, '#4b3a86']));
  if (kind === 'courier' && world.courier?.alive && !world.courierCaptured) gold([world.courier]);
  if (world.escort?.alive && !world.escort.rescued) gold([world.escort]);
  return out.length ? out : [[world.exit, '#696b75']];
}
export function drawPointers() {
  const v = viewport();
  if (world.endless || world.sandbox || p.dead || v === world.playfield) return;
  for (const [o, ink] of targets()) {
    const cx = v.x + v.width / 2,
      cy = v.y + v.height / 2,
      dx = o.x - cx,
      dy = o.y - cy,
      k = Math.max(Math.abs(dx) / (v.width / 2 - 26), Math.abs(dy) / (v.height / 2 - 40));
    if (k <= 1.02) continue;
    c.save();
    c.translate(cx + dx / k, cy + dy / k);
    c.rotate(Math.atan2(dy, dx));
    c.globalAlpha = 0.75 + 0.2 * Math.sin(game.sceneTime * 4);
    c.fillStyle = ink;
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(-7, -9);
    c.lineTo(-3, 0);
    c.lineTo(-7, 9);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.7)';
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
  }
}
