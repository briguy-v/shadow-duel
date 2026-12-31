import { c } from '../core/canvas.js';
import { TAU, clamp } from '../core/math.js';
import { game, p, world } from '../core/state.js';
import { OUTLINE, drawFigure } from './draw-figure.js';
import { line, viewport } from './draw-shapes.js';

const PAPER = '#ffffff',
  RED = '#c62f42',
  BRASS = '#e0b13f';

export function drawBoss() {
  for (const w of world.waves) drawWave(w);
  if (world.abbot && (world.boss.alive || world.abbot.bow)) drawAbbot(world.abbot);
  if (world.dragon && world.boss.alive) drawDragon(world.dragon);
  for (const n of world.ninjas) {
    if (!(n.kneel > 0)) continue;
    // How long until he is up again.
    c.strokeStyle = 'rgba(179,48,60,.85)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(n.x, n.y - 42, 8, -Math.PI / 2, -Math.PI / 2 + (TAU * n.kneel) / 12);
    c.stroke();
  }
  if (world.king?.alive && world.king.says) words(world.king, world.king.y - 62);
}
function words(o, y) {
  c.save();
  c.globalAlpha = clamp(o.says.t * 5, 0, 1);
  c.textAlign = 'center';
  c.font = '800 12px ui-monospace,monospace';
  c.lineWidth = 4;
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(230,228,233,.9)';
  c.strokeText(o.says.text, o.x, y);
  c.fillStyle = o.says.color;
  c.fillText(o.says.text, o.x, y);
  c.restore();
}
function drawWave(w) {
  const h = 20 * Math.min(1, w.age * 6) * clamp(w.life * 3, 0, 1);
  c.save();
  c.translate(w.x, w.y);
  c.scale(w.dir, 1);
  c.fillStyle = 'rgba(179,48,60,.85)';
  c.beginPath();
  c.moveTo(-26, 2);
  c.quadraticCurveTo(-4, 0, 3, -h);
  c.quadraticCurveTo(14, -h * 0.8, 9, -h * 0.35);
  c.quadraticCurveTo(8, 0, 15, 2);
  c.fill();
  c.restore();
}

function drawAbbot(a) {
  if (a.open > 0.25 && a.downT <= 0) {
    // Out of breath: this is the moment.
    c.strokeStyle = `rgba(211,168,60,${0.45 + 0.3 * Math.sin(game.sceneTime * 16)})`;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(a.x, a.y - 2, 25, 0, TAU);
    c.stroke();
  }
  const m = a.hand?.move,
    winding = m && a.hand.t < m.windup;
  if (winding && (m.low || m.high)) {
    // Low blows and high ones are marked, so there is time to choose.
    const y = m.low ? a.y + 9 : a.y - 14;
    line(a.x + a.face * 14, y, a.x + a.face * 46, y, 2.5, 'rgba(198,47,66,.7)');
  }
  drawFigure(a, true);
  if (a.says) words(a, a.y - 40);
}

// White paper over dark ink, like everyone else here, and a long way from being a snake.
function drawDragon(d) {
  const { links } = d,
    n = links.length,
    width = (i) => (i < 3 ? 13 + i * 1.6 : 17.5 * (1 - ((i - 3) / (n - 1)) ** 1.6) + 2.5);
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [grow, ink] of [
    [2.6, OUTLINE],
    [0, PAPER],
  ]) {
    for (let i = n - 1; i > 0; i--)
      line(links[i].x, links[i].y, links[i - 1].x, links[i - 1].y, (width(i) + grow) * 1.55, ink);
    // Tail fan.
    const t = links[n - 1],
      s = links[n - 2],
      a = Math.atan2(t.y - s.y, t.x - s.x);
    c.fillStyle = c.strokeStyle = ink;
    c.lineWidth = grow * 1.6;
    for (const side of [-0.55, 0, 0.55]) {
      c.beginPath();
      c.moveTo(t.x, t.y);
      c.lineTo(t.x + Math.cos(a + side) * 26, t.y + Math.sin(a + side) * 26);
      c.lineTo(t.x + Math.cos(a + side + 0.28) * 15, t.y + Math.sin(a + side + 0.28) * 15);
      c.closePath();
      c.fill();
      if (grow) c.stroke();
    }
  }
  // Fins along the back, and folds in the paper.
  for (let i = 2; i < n - 1; i++) {
    const q = links[i],
      r = links[i - 1],
      a = Math.atan2(r.y - q.y, r.x - q.x),
      up = Math.cos(a) >= 0 ? -1 : 1,
      nx = -Math.sin(a) * -up,
      ny = Math.cos(a) * -up,
      w = width(i) * 0.78;
    c.fillStyle = OUTLINE;
    c.beginPath();
    c.moveTo(q.x + Math.cos(a) * 7 - nx * w * up * up, q.y + Math.sin(a) * 7 - ny * w);
    c.lineTo(q.x - Math.cos(a) * 9 - nx * (w + 8), q.y - Math.sin(a) * 9 - ny * (w + 8));
    c.lineTo(q.x - Math.cos(a) * 6 - nx * w, q.y - Math.sin(a) * 6 - ny * w);
    c.fill();
    line(q.x - nx * w * 0.7, q.y - ny * w * 0.7, q.x + nx * w * 0.9, q.y + ny * w * 0.9, 1.1, 'rgba(43,40,50,.32)');
  }
  for (const plate of d.plates) {
    if (!plate.alive) continue;
    const glow = 0.5 + 0.5 * Math.sin(game.sceneTime * 6 + plate.link);
    c.fillStyle = `rgba(224,177,63,${0.16 + glow * 0.16})`;
    c.beginPath();
    c.arc(plate.x, plate.y, 19, 0, TAU);
    c.fill();
    c.fillStyle = BRASS;
    c.strokeStyle = '#7c5a18';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(plate.x, plate.y - 12);
    c.lineTo(plate.x + 10, plate.y);
    c.lineTo(plate.x, plate.y + 12);
    c.lineTo(plate.x - 10, plate.y);
    c.closePath();
    c.fill();
    c.stroke();
  }
  drawHead(d);
  c.restore();
  if (d.says) words({ ...d.head, says: d.says }, d.head.y - 46);
}
function drawHead(d) {
  const { head } = d,
    down = d.mode === 'fallen',
    a = down && d.landed ? (Math.cos(d.angle) >= 0 ? 0 : Math.PI) : d.angle,
    flip = Math.cos(a) >= 0 ? 1 : -1,
    gape =
      d.mode === 'dive'
        ? 0.55
        : d.mode === 'aim'
          ? 0.2 + 0.3 * Math.min(1, d.t)
          : d.breath < 0.35
            ? 0.4
            : down
              ? 0.3
              : 0.08;
  c.save();
  c.translate(head.x, head.y);
  c.rotate(a);
  c.scale(1.12, flip * 1.12);
  const jaw = (points, turn) => {
    c.save();
    c.rotate(turn);
    c.beginPath();
    points.forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    c.strokeStyle = OUTLINE;
    c.lineWidth = 3.4;
    c.stroke();
    c.fillStyle = d.flash > 0 ? '#e9a3ab' : PAPER;
    c.fill();
    c.restore();
  };
  // Horns and whiskers behind, lower jaw, then the skull.
  for (const [x, y, lift] of [
    [-6, -9, -24],
    [-1, -10, -30],
  ]) {
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x - 14, y - 6, x - 24, lift);
    c.stroke();
  }
  jaw([[-8, 4], [24, 6], [30, 3], [22, 13], [2, 15], [-9, 10]], gape * 0.7); // prettier-ignore
  jaw([[-13, 8], [-14, -8], [-4, -14], [10, -11], [20, -7], [33, -6], [35, 1], [26, 4], [6, 5]], -gape * 0.45); // prettier-ignore
  c.rotate(-gape * 0.45);
  for (const x of [28, 22, 16]) {
    c.fillStyle = PAPER;
    c.beginPath();
    c.moveTo(x - 2, 3);
    c.lineTo(x, 9);
    c.lineTo(x + 2, 3);
    c.fill();
  }
  c.fillStyle = down ? OUTLINE : RED;
  c.beginPath();
  if (down) c.rect(3, -6, 9, 2);
  else c.ellipse(8, -5, 4.4, 3, 0.2, 0, TAU);
  c.fill();
  c.strokeStyle = OUTLINE;
  c.lineWidth = 1.8;
  const sway = Math.sin(game.sceneTime * 3) * 4;
  for (const s of [0, 5]) {
    c.beginPath();
    c.moveTo(30, 0);
    c.quadraticCurveTo(22, 16 + s, 4 - s * 2, 21 + sway + s);
    c.stroke();
  }
  c.restore();
  if (d.mode === 'aim' && !p.dead)
    line(head.x, head.y, p.x, p.y, 1.5, `rgba(198,47,66,${0.2 + 0.5 * Math.min(1, d.t)})`);
  if (down && d.landed) {
    c.strokeStyle = `rgba(211,168,60,${0.5 + 0.35 * Math.sin(game.sceneTime * 14)})`;
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(head.x, head.y, 38, 0, TAU);
    c.stroke();
  }
}

// One bar for all of them, with a notch where each stage ends.
export function drawBossBar() {
  const k = world.king,
    b =
      world.boss ||
      (k && { name: 'THE CYCLOPS', alive: k.alive, hp: k.hp, maxHP: k.maxHP, shown: k.hp, notches: [k.maxHP / 2] });
  if (!b?.alive || world.sandbox) return;
  const v = viewport(),
    w = Math.min(430, v.width - 90),
    x = v.x + (v.width - w) / 2,
    y = v.y + 40;
  c.save();
  c.textAlign = 'center';
  c.font = '800 14px ui-monospace,monospace';
  c.lineJoin = 'round';
  c.lineWidth = 5;
  c.strokeStyle = 'rgba(230,228,233,.92)';
  c.strokeText(b.name, v.x + v.width / 2, y - 7);
  c.fillStyle = '#36333d';
  c.fillText(b.name, v.x + v.width / 2, y - 7);
  c.fillStyle = 'rgba(38,35,45,.85)';
  c.fillRect(x - 2, y - 2, w + 4, 12);
  c.fillStyle = '#e7c36a';
  c.fillRect(x, y, w * clamp(b.shown / b.maxHP, 0, 1), 8);
  c.fillStyle = RED;
  c.fillRect(x, y, w * clamp(Math.min(b.hp, b.shown) / b.maxHP, 0, 1), 8);
  c.fillStyle = '#efedf2';
  for (const n of b.notches) c.fillRect(x + (w * n) / b.maxHP - 1, y - 2, 2, 12);
  c.restore();
}
// What he has left, in rooms where one mistake is not the end.
// How many hits he has left, over his head. A lost one jumps off, breaks and falls.
function heart(x, y, r) {
  c.beginPath();
  c.moveTo(x, y + r);
  c.bezierCurveTo(x - r * 1.9, y - r * 0.2, x - r * 0.9, y - r * 1.5, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.5, x + r * 1.9, y - r * 0.2, x, y + r);
}
export function drawHearts() {
  if (p.dead || game.maxLives < 2 || world.sandbox) return;
  const top = p.y - (p.mount ? 52 : 36),
    gap = 10,
    at = (i) => p.x + (i - (game.maxLives - 1) / 2) * gap,
    since = 1 - (p.hurtT || 0);
  c.save();
  c.lineWidth = 1;
  for (let i = 0; i < game.maxLives; i++) {
    heart(at(i), top, 4);
    c.fillStyle = i < game.lives ? '#d8324a' : 'rgba(60,50,66,.2)';
    c.fill();
    c.strokeStyle = i < game.lives ? '#7c1526' : 'rgba(60,50,66,.35)';
    c.stroke();
  }
  if (p.hurtT > 0)
    for (const side of [-1, 1]) {
      const x = at(game.lives) + side * since * 14,
        y = top - Math.sin(Math.min(1, since * 1.6) * Math.PI) * 20 + since * since * 34;
      c.save();
      c.globalAlpha = Math.min(1, p.hurtT * 2);
      c.beginPath();
      c.rect(side < 0 ? x - 12 : x, y - 12, 12, 24);
      c.clip();
      heart(x, y, 6);
      c.fillStyle = '#e0465c';
      c.fill();
      c.restore();
    }
  c.restore();
}
