import { BARE, CALLS, LABELS, STRINGS } from '../../characters/boxer/hands.js';
import { FIGHTERS } from '../../characters/index.js';
import { c } from '../core/canvas.js';
import { has, inkOf } from '../core/fighters.js';
import { TAU, clamp } from '../core/math.js';
import { settings } from '../core/settings.js';
import { game, p, world } from '../core/state.js';
import { view } from '../core/view.js';
import { clinching } from '../fight/clinch.js';
import { GUNS } from '../fight/guns.js';
import { gun } from '../fight/heroes.js';
import { kitOf, kitPath } from '../fight/kits.js';
import { majorOf, restOf } from '../fight/majors.js';
import { bowPerfectPower, bowSpec } from '../fight/ranged.js';
import { UNWAITED, comboPace } from '../fight/rhythm.js';
import { bladed } from '../fight/sword.js';
import { drawStar, line, pen, viewport } from './draw-shapes.js';

// The combo bar, the same for everyone: a line that runs from the first key to the last, a mark for each of
// them where it landed, and the box the next one has to land in. Above it, the keys so far and what they add up to.
const WIDTH = view.phone ? 520 : 600,
  LONGEST = 3.6; // seconds from one end to the other: room for the longest string there is
const TEAL = '#6fc3c4',
  GOLD = '#ffd76a',
  RED = '#e0566a',
  VIOLET = '#c9a2ff',
  ORANGE = '#ff9d5c',
  PALE = '#e8e5ee';

// Sized down where the board is narrower than the strip. On a phone it sits along the very
// bottom of the screen, wherever the thumbs are.
export function drawRhythm() {
  const seen = viewport(),
    k = Math.min(1, (seen.width - 12) / WIDTH),
    x = seen.x + seen.width / 2,
    y = seen.y + seen.height;
  c.save();
  if (view.phone) c.translate(game.cameraX + view.w / 2, game.cameraY + view.h - view.foot);
  else c.translate(x, y);
  c.scale(k, k);
  c.translate(-x, -y);
  drawStrip();
  c.restore();
}
// On a full page it has a place of its own, under the board, where it covers nothing. It is
// drawn on the board first, before the room goes over it, and copied out.
const shelf = document.getElementById('strip'),
  shelfInk = shelf.getContext('2d'),
  SHELF = { w: WIDTH + 20, h: 60 };
export function drawStripBelow() {
  const field = viewport(),
    k = shelf.width / SHELF.w;
  c.save();
  c.setTransform(k, 0, 0, k, 0, 0);
  c.fillStyle = '#e6e4e9';
  c.fillRect(0, 0, SHELF.w, SHELF.h);
  c.translate(-(field.x + field.width / 2 - SHELF.w / 2), -(field.y + field.height - SHELF.h - 8));
  drawStrip();
  c.restore();
  shelfInk.drawImage(c.canvas, 0, 0, shelf.width, shelf.height, 0, 0, shelf.width, shelf.height);
}
const font = (size, weight = 800) => (c.font = `${weight} ${size}px ui-monospace,monospace`);
function dot(x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
function panel(x, y, width, height, radius) {
  c.fillStyle = 'rgba(28,25,34,.82)';
  c.beginPath();
  c.roundRect(x, y, width, height, radius);
  c.fill();
}

// ---------------------------------------------------------------- keys
// Strings are written in single letters. This is what each one looks like, and its colour.
const WAITED_KEYS = new Set(Object.keys(UNWAITED));
const HANDS = { u: ['↑S', TEAL], l: ['↓S', TEAL], k: ['↑D', GOLD], w: ['↓D', GOLD] },
  KIT = { u: ['↑S', TEAL], l: ['↓S', TEAL], w: ['↑D', GOLD], x: ['↓D', GOLD], E: ['A', VIOLET], P: ['↓A', VIOLET] },
  PLAIN = { S: ['S', TEAL], D: ['D', GOLD], A: ['A', VIOLET], C: ['S+D', ORANGE], T: ['ASD', ORANGE] };
const look = (written) => {
  const token = UNWAITED[written] || written;
  return (p.swordLost ? HANDS : KIT)[token] || PLAIN[token] || [token, PALE];
};
function badge(token, x, y, r = 9, lit = true) {
  const [text, color] = look(token);
  c.fillStyle = color;
  c.globalAlpha *= lit ? 1 : 0.55;
  if (text.length > 2) {
    // Keys that go down together share a longer one.
    c.beginPath();
    c.roundRect(x - r * 1.25, y - r * 0.9, r * 2.5, r * 1.8, r * 0.7);
    c.fill();
  } else dot(x, y, r);
  c.globalAlpha /= lit ? 1 : 0.55;
  c.fillStyle = '#1c1922';
  c.textAlign = 'center';
  font(text.length > 2 ? r * 1.05 : text.length > 1 ? r * 1.02 : r * 1.25, 900);
  c.fillText(text, x, y + r * 0.42);
}

// ---------------------------------------------------------------- what to say about it
const FISTS = [
    ['S', 'JAB'],
    ['D', 'KICK'],
    ['l', 'BODY'],
    ['A', 'SLIP, OR GRAB'],
    ['C', 'SUPERMAN'],
  ],
  BARE_HANDS = [
    ['S', 'PUNCH'],
    ['D', 'KICK'],
    ['A', 'BLOCK, OR GRAB'],
  ],
  BLADES = [
    ['S', 'CUT'],
    ['D', 'THROW'],
    ['A', 'GUARD, AND CUT BACK'],
    ['C', 'CHARGE'],
  ];
const steps = () => (p.swordLost ? (has('fists') ? STRINGS : BARE) : kitOf()) || {};
const labelOf = (path) => (p.swordLost ? LABELS[steps()[path]] : steps()[path]?.label);
function callOf(path) {
  if (p.swordLost) return has('fists') ? CALLS[path]?.[0] : undefined;
  return steps()[path]?.call?.[0];
}
const pathNow = () =>
  p.swordLost ? p.hand?.path || (game.sceneTime < p.handUntil ? p.handPath : '') || '' : kitPath();
const ORDER = 'SulDwkxEPACTsdae';
const onward = (path) => [...ORDER].filter((q) => steps()[path + q]);
// What he is in the middle of: the string he has finished, or the nearest one with a name ahead of him.
function nameOf(path) {
  const own = callOf(path);
  if (own) return { name: own, done: true };
  const ahead = Object.keys(steps())
    .filter((q) => q.startsWith(path) && callOf(q))
    .sort((a, b) => a.length - b.length)[0];
  return ahead ? { name: callOf(ahead), done: false } : null;
}

// Above the bar: at rest, what each key would start; in a string, the keys so far and its name.
function advice() {
  if (clinching())
    return [
      ['S', 'PUNCH'],
      ['D', 'KNEE'],
      ['A', 'THROW · ← →'],
    ];
  if (p.grasp) return [['E', 'HURL · HE TAKES THE BLOWS FOR YOU']];
  if (p.swordLost) return has('fists') ? FISTS : BARE_HANDS;
  if (has('blade') || !kitOf()) return BLADES;
  const first = onward('');
  return first.map((q) => [q, labelOf(q)]);
}
const live = () => !!p.strip && p.strip.end + 0.25 > game.sceneTime;
function drawProgress(left, y, ammo) {
  const { marks, miss } = p.strip,
    path = pathNow(),
    said = !miss && path ? nameOf(path) : null,
    step = (token) => (WAITED_KEYS.has(token) ? 31 : 20);
  font(12, 900);
  const words = miss ? 'MISSED' : said ? said.name : '',
    keysWide = marks.reduce((sum, m) => sum + step(m.token), 0),
    total = keysWide + (words ? c.measureText(words).width + 10 : 0) + 14,
    room = WIDTH - ammo,
    k = Math.min(1, room / total);
  c.save();
  c.translate(left + ammo + (room - total * k) / 2, y);
  c.scale(k, 1);
  panel(0, -11, total, 21, 6);
  let x = 6;
  for (const { token, perfect } of marks) {
    if (WAITED_KEYS.has(token)) {
      c.fillStyle = PALE;
      for (let i = 0; i < 2; i++) dot(x + 2 + i * 5, 0, 1.5);
      x += 11;
    }
    if (perfect) {
      c.fillStyle = '#ffffff';
      dot(x + 9, 0, 9.6);
    }
    badge(token, x + 9, 0, 8);
    x += 20;
  }
  font(12, 900);
  c.textAlign = 'left';
  c.fillStyle = miss ? RED : said?.done ? GOLD : PALE;
  c.globalAlpha *= miss || said?.done ? 1 : 0.7;
  if (words) c.fillText(words, x + 5, 4.5);
  c.restore();
}
function drawTab() {
  const field = viewport(),
    left = field.x + (field.width - WIDTH) / 2,
    y = field.y + field.height - 57,
    ammo = has('guns') && !p.swordLost ? drawRounds(left, y) : 0;
  if (live() && !clinching() && !p.grasp) return drawProgress(left, y, ammo);
  const words = advice();
  if (!words.length) return;
  c.save();
  font(11);
  const gap = 12,
    wide = ([, text]) => 20 + c.measureText(text).width,
    total = words.reduce((sum, w) => sum + wide(w) + gap, 8),
    room = WIDTH - ammo,
    k = Math.min(1, room / total);
  c.translate(left + ammo + (room - total * k) / 2, y);
  c.scale(k, 1);
  panel(0, -10, total, 19, 6);
  let x = 10;
  for (const [key, text] of words) {
    badge(key, x + 7, 0, 8);
    font(11);
    c.textAlign = 'left';
    c.fillStyle = PALE;
    c.fillText(text, x + 20, 4);
    x += wide([key, text]) + gap;
  }
  c.restore();
}
const gunsHeld = () => p.guns?.length || 1;
// What is in the gun, on a tab of its own. Returns how much of the row it takes.
function drawRounds(left, y) {
  const { rounds, reload, kind, spare } = gun(),
    spec = GUNS[kind],
    drum = kind === 'revolver' && gunsHeld() < 2 && !(reload > 0) && rounds > 0,
    text =
      reload > 0
        ? 'LOADING'
        : rounds
          ? `${spec.name} ${rounds}${spare < 1e9 ? `/${spare}` : ''}${gunsHeld() > 1 && !view.phone ? ' · Q' : ''}`
          : view.phone
            ? 'EMPTY'
            : 'A: RELOAD';
  c.save();
  font(11, 900);
  const wide = drum ? 88 : c.measureText(text).width + 18;
  panel(left, y - 10, wide, 19, 6);
  if (drum)
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i < rounds ? GOLD : '#4a4553';
      dot(left + 12 + i * 13, y - 0.5, 4.6);
    }
  else {
    c.fillStyle = reload > 0 || rounds ? GOLD : RED;
    c.textAlign = 'left';
    c.fillText(text, left + 9, y + 4);
  }
  c.restore();
  return wide + 6;
}

// ---------------------------------------------------------------- the bar
// The whole of a string from its first key to its last, on a bar that is always one length. An inch of it is
// always the same stretch of time: nothing on it moves but the line, and it starts again only with a new string.
const span = () => LONGEST / comboPace();
const at = (left, t) => left + 22 + (clamp(t, 0, span()) / span()) * (WIDTH - 44);
function drawStrip() {
  if ((!bladed() && !p.swordLost) || world.sandbox === undefined) return;
  const field = viewport(),
    left = field.x + (field.width - WIDTH) / 2,
    y = field.y + field.height - 27;
  drawTab();
  c.save();
  panel(left, y - 17, WIDTH, 34, 8);
  c.textAlign = 'center';
  if (p.weaponHold && p.rangedMode === 'bow') drawDraw(left, y);
  else if (game.sceneTime < (p.tangled || 0)) drawTangled(left, y);
  else if (clinching() || p.handCharge > 0) drawHeld(left, y);
  else if (live()) drawTiming(left, y);
  else drawRest(left, y);
  c.restore();
}
// The great ones: a star each, at the end of the line, that fills up again after it has been used.
function drawRests(left, y) {
  const all = Object.keys(FIGHTERS[p.who].majors || {});
  if (p.swordLost && !has('fists')) return;
  all.forEach((id, i) => {
    const x = left + WIDTH - 24 - (all.length - 1 - i) * 25,
      k = 1 - restOf(id) / majorOf(id).rest,
      ink = inkOf(p.who);
    c.fillStyle = '#1c1922';
    dot(x, y, 11.5);
    drawStar(x, y, k >= 1 ? 8.5 : 5.5, k >= 1 ? 0.4 : 0, k >= 1 ? GOLD : '#6c6776');
    pen.ring(x, y, k, k >= 1 ? GOLD : ink, 10);
  });
}
const track = (left, y) => {
  line(at(left, 0), y, at(left, span()), y, 2, '#6c6776');
  c.fillStyle = PALE;
  dot(at(left, 0), y, 5);
};
function drawRest(left, y) {
  track(left, y);
  drawRests(left, y);
}
// Missed it with the chain, and it is round his own feet for a moment.
function drawTangled(left, y) {
  font(17, 900);
  c.fillStyle = RED;
  c.fillText('TANGLED', left + WIDTH / 2, y + 6);
}
// One box and, for those who want telling, the keys that go on from here.
function drawBox(x, y, { open, due, shut }, tokens) {
  const s = p.strip,
    now = game.sceneTime,
    inside = !s.miss && now >= open && now <= shut,
    [x0, mid, x1] = [open, due, shut].map((t) => x(t - s.from));
  c.fillStyle = inside ? 'rgba(255,215,106,.95)' : 'rgba(111,195,196,.42)';
  c.beginPath();
  c.roundRect(x0, y - 14, Math.max(2, x1 - x0), 28, 4);
  c.fill();
  line(mid, y - 16, mid, y - 11, 2, '#ffffff');
  line(mid, y + 11, mid, y + 16, 2, '#ffffff');
  if (!settings.nextKeys) return;
  const rows = tokens.length > 2 ? 2 : 1,
    across = Math.ceil(tokens.length / rows),
    step = Math.min(17, (x1 - x0 - 2) / across),
    r = Math.min(rows > 1 ? 6.2 : 8, step / 2);
  tokens.forEach((token, i) => {
    const row = Math.floor(i / across),
      inRow = Math.min(across, tokens.length - row * across);
    badge(token, (x0 + x1) / 2 + ((i % across) - (inRow - 1) / 2) * step, y + (rows > 1 ? row * 13 - 6.5 : 0), r);
  });
}
function drawTiming(left, y) {
  const s = p.strip,
    now = game.sceneTime,
    path = pathNow(),
    next = !s.miss && path ? onward(path) : [],
    // Only somebody very slow gets to the end of it. Then it moves along to make room.
    over = Math.max(0, (next.length ? s.end : s.last + 0.1) - s.from - span()),
    x = (t) => at(left, t - over);
  c.globalAlpha = clamp((s.end + 0.25 - now) * 4, 0, 1);
  track(left, y);
  const soon = next.filter((q) => !WAITED_KEYS.has(q)),
    later = next.filter((q) => WAITED_KEYS.has(q));
  if (soon.length) drawBox(x, y, s, soon);
  if (later.length && s.later) drawBox(x, y, s.later, later);
  for (const { t, token, perfect } of s.marks) {
    if (t < over) continue;
    if (perfect) {
      c.fillStyle = '#ffffff';
      dot(x(t), y, 10.4);
    }
    badge(token, x(t), y, 8.5);
  }
  if (s.miss) {
    const at = x(s.miss - s.from);
    line(at - 7, y - 7, at + 7, y + 7, 3.5, RED);
    line(at + 7, y - 7, at - 7, y + 7, 3.5, RED);
  } else if (next.length) {
    const at = x(now - s.from);
    line(at, y - 17, at, y + 17, 3, '#ffffff');
  }
}
// The bow being drawn: how far it will go, and the narrow band where it goes through everybody.
function drawDraw(left, y) {
  const { drawTime, perfectStart, perfectEnd } = bowSpec(),
    k = p.bowResetT > 0 ? 0 : clamp(p.bowCharge / drawTime, 0, 1),
    right = bowPerfectPower(),
    from = left + 92,
    wide = WIDTH - 112;
  c.fillStyle = '#6c6776';
  c.fillRect(from, y - 7, wide, 14);
  c.fillStyle = 'rgba(143,224,184,.55)';
  c.fillRect(from + wide * perfectStart, y - 11, wide * (perfectEnd - perfectStart), 22);
  c.fillStyle = right ? '#8fe0b8' : k > 0.8 ? GOLD : TEAL;
  c.fillRect(from, y - 7, wide * k, 14);
  line(from + wide * k, y - 14, from + wide * k, y + 14, 3, '#ffffff');
  font(13);
  c.fillStyle = right ? '#8fe0b8' : PALE;
  c.fillText(p.bowResetT > 0 ? 'AGAIN' : right ? 'NOW' : `${Math.round(k * 100)}%`, left + 48, y + 5);
}
// Hold of somebody, or a punch being wound up: one bar, and how full it is.
function drawHeld(left, y) {
  const holding = clinching(),
    k = holding ? p.hand.grip : p.handCharge,
    word = holding ? 'GRIP' : k >= 1 ? 'LET GO' : 'UPPERCUT';
  c.fillStyle = '#6c6776';
  c.fillRect(left + 110, y - 6, WIDTH - 130, 12);
  c.fillStyle = holding ? (k < 0.3 ? RED : TEAL) : k >= 1 ? GOLD : TEAL;
  c.fillRect(left + 110, y - 6, (WIDTH - 130) * clamp(k, 0, 1), 12);
  font(13);
  c.fillStyle = PALE;
  c.fillText(word, left + 57, y + 5);
}
