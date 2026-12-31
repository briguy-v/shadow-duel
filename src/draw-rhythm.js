import { c } from './canvas.js';
import { clinching } from './clinch.js';
import { line, viewport } from './draw-shapes.js';
import { GUNS } from './guns.js';
import { gun } from './heroes.js';
import { CALLS, LABELS, STRINGS } from './karate.js';
import { KITS, kitPath } from './kits.js';
import { TAU, clamp } from './math.js';
import { bowPerfectPower, bowSpec } from './ranged.js';
import { COMBOS, beatWindow, nextBeats } from './rhythm.js';
import { game, p, world } from './state.js';
import { bladed } from './sword.js';
import { view } from './view.js';

// The combo bar, the same for everyone: a line of time with a mark for every press and a window
// for the next one, and on a tab above it what each key would do now.
const WIDTH = 520,
  SPAN = 1.3; // seconds shown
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
const HANDS = { u: ['↑S', TEAL], l: ['↓S', TEAL], k: ['↑D', GOLD], w: ['↓D', GOLD] },
  KIT = { u: ['↑S', TEAL], l: ['↓S', TEAL], w: ['↑D', GOLD], x: ['↓D', GOLD], E: ['A', VIOLET], P: ['↓A', VIOLET] },
  PLAIN = { S: ['S', TEAL], D: ['D', GOLD], A: ['A', VIOLET], C: ['S+D', ORANGE], T: ['ASD', ORANGE] };
const look = (token) => (p.swordLost ? HANDS : KIT)[token] || PLAIN[token] || [token, PALE];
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
const HINTS = {
  shadow: [
    ['↑ S · ↓ S', 'HIGH, LOW'],
    ['HOLD S', 'HEAVY CUT'],
    ['A + D', 'BOOT'],
    ['S, THEN D OR A', 'BOOT, OR TURN'],
    ['S + D TOGETHER', 'CHARGE'],
    ['W', 'ROPE'],
    ['D', 'THROW THE SWORD'],
    ['↓ S IN THE AIR', 'PLUNGE'],
    ['→ + S', 'LUNGE'],
  ],
  gunslinger: [
    ['HOLD D', 'FAN THE HAMMER'],
    ['ARROWS + D', 'AIM'],
    ['A', 'RELOAD'],
    ['W', 'NEXT GUN'],
    ['W IN THE AIR', 'LASSO'],
    ['S + D TOGETHER', 'WHIP'],
    ['↓ S', 'KICK'],
    ['→ ↑ AT A WALL', 'CLIMB'],
  ],
  elf: [
    ['HOLD D', 'LONG SHOT'],
    ['HOLD A', 'SNEAK, JUMPING TOO'],
    ['S + D TOGETHER', 'GALE'],
    ['SNEAKING: S', 'A KILL NOBODY HEARS'],
    ['HOLD JUMP, FALLING', 'GLIDE, AND D SHOOTS'],
  ],
  sickle: [
    ['HOLD A', 'SPIN, AND LEAN IT WITH THE ARROWS'],
    ['W, UNDER GOLD', 'SWING'],
    ['HOLD S', 'HEAVY THROW'],
    ['S + D TOGETHER', 'CIRCLE'],
    ['↑ D', 'ZIP IN'],
  ],
  psion: [
    ['HOLD A', 'LIFT SOMEONE'],
    ['HOLD JUMP', 'HOVER'],
    ['S + D TOGETHER', 'TEMPEST'],
    ['DOUBLE TAP', 'BLINK'],
  ],
  druid: [
    ['TAP A', 'TAKE CONTROL'],
    ['HOLD A', 'PLAY AS IT'],
    ['TAP A, BY AN ANIMAL', 'RIDE IT'],
    ['JUMP, JUMP', 'STAY UP'],
    ['HOLD S', 'BIG SWING'],
    ['S D S D A', 'SIX BATS'],
    ['↓ D', 'ROOTS'],
  ],
  boxer: [
    ['HOLD S', 'BIG UPPERCUT'],
    ['A, UP CLOSE', 'GRAB'],
    ['A + D', 'SWEEP'],
    ['S + D TOGETHER', 'SUPERMAN'],
    ['JUMP, THEN S S', 'FIGHT IN THE AIR'],
    ['A DROPPED SWORD', 'WALK OVER IT'],
  ],
};
const steps = () => (p.swordLost ? STRINGS : KITS[p.who] || {});
const labelOf = (path) => (p.swordLost ? LABELS[STRINGS[path]] : KITS[p.who]?.[path]?.label);
const callOf = (path) => (p.swordLost ? CALLS[path] : KITS[p.who]?.[path]?.call)?.[0];
const pathNow = () =>
  p.swordLost ? p.hand?.path || (game.sceneTime < p.handUntil ? p.handPath : '') || '' : kitPath();
const ORDER = 'SulDwkxEPACT';
const onward = (path) => [...ORDER].filter((q) => steps()?.[path + q]);

// [key, what it does] for the tab. A key of one letter is drawn as a badge.
function advice() {
  if (clinching())
    return [
      ['S', 'PUNCH'],
      ['D', 'KNEE'],
      ['A', 'THROW · ← →'],
    ];
  if (p.grasp) return [['E', 'HURL · HE TAKES THE BLOWS FOR YOU']];
  const path = pathNow();
  if (path && steps()) {
    const next = onward(path);
    // The star psychic's S is on the line already.
    if (p.who === 'psion' && !p.swordLost) next.splice(0, next.length, ...next.filter((q) => path + q !== 'SS'));
    if (next.length) return next.map((q) => [q, labelOf(path + q)]);
    if (callOf(path)) return p.who === 'psion' && !p.swordLost ? [['', callOf(path)]] : []; // or the bar says it
  }
  if (p.beat) return [];
  const list = HINTS[p.swordLost ? 'boxer' : p.who];
  return [list[Math.floor(game.sceneTime / 4) % list.length]];
}
function drawTab() {
  const field = viewport(),
    left = field.x + (field.width - WIDTH) / 2,
    y = field.y + field.height - 57,
    ammo = p.who === 'gunslinger' && !p.swordLost ? drawRounds(left, y) : 0,
    words = advice();
  if (!words.length) return;
  c.save();
  font(11);
  const gap = 12,
    wide = ([key, text]) => (key.length === 1 ? 20 : key ? c.measureText(key + ' ').width : 0) + c.measureText(text).width, // prettier-ignore
    total = words.reduce((sum, w) => sum + wide(w) + gap, 8),
    room = WIDTH - ammo,
    k = Math.min(1, room / total);
  c.translate(left + ammo + (room - total * k) / 2, y);
  c.scale(k, 1);
  panel(0, -10, total, 19, 6);
  let x = 10;
  for (const [key, text] of words) {
    font(11);
    const step = wide([key, text]) + gap;
    if (key.length === 1) {
      badge(key, x + 7, 0, 8);
      x += 20;
    } else if (key) {
      c.textAlign = 'left';
      c.fillStyle = TEAL;
      c.fillText(key, x, 4);
      x += c.measureText(key + ' ').width;
    }
    font(11);
    c.textAlign = 'left';
    c.fillStyle = key ? PALE : GOLD;
    c.fillText(text, x, 4);
    x += step - (key.length === 1 ? 20 : key ? c.measureText(key + ' ').width : 0);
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
          ? `${spec.name} ${rounds}${spare < 1e9 ? `/${spare}` : ''}${gunsHeld() > 1 && !view.phone ? ' · W' : ''}`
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
function drawStrip() {
  if ((!bladed() && !p.swordLost) || world.sandbox === undefined) return;
  const field = viewport(),
    left = field.x + (field.width - WIDTH) / 2,
    y = field.y + field.height - 27;
  drawTab();
  c.save();
  panel(left, y - 17, WIDTH, 34, 8);
  c.textAlign = 'center';
  // The blades keep a beat of their own; for everything else it is the keys as they land.
  const timed = !p.swordLost && ['shadow', 'psion', 'boxer'].includes(p.who),
    keyed = p.strip && p.strip.shut + 0.25 > game.sceneTime && p.strip.marks.some((m) => m.token !== 'S');
  if (p.weaponHold && p.rangedMode === 'bow') drawDraw(left, y);
  else if (game.sceneTime < (p.tangled || 0)) drawTangled(left, y);
  else if (timed && !keyed) drawBeats(left, y);
  else if (clinching() || p.handCharge > 0) drawHeld(left, y);
  else drawPresses(left, y);
  c.restore();
}
const along = (left) => (t) => left + 22 + (t / SPAN) * (WIDTH - 44);
// At rest: a few names, with the keys or the rhythm under each.
function drawNames(left, y, cells, mark) {
  const wide = WIDTH / cells.length;
  cells.forEach(([name, ...rest], i) => {
    const x = left + (i + 0.5) * wide;
    c.textAlign = 'center';
    c.fillStyle = PALE;
    font(9.5, 700);
    const k = Math.min(1, (wide - 8) / c.measureText(name).width);
    c.save();
    c.translate(x, y - 5);
    c.scale(k, 1);
    c.fillText(name, 0, 0);
    c.restore();
    mark(x, ...rest);
  });
}
// Missed it with the chain, and it is round his own feet for a moment.
function drawTangled(left, y) {
  font(17, 900);
  c.fillStyle = RED;
  c.fillText('TANGLED', left + WIDTH / 2, y + 6);
}
function drawBeats(left, y) {
  const beat = p.beat,
    slip = beat ? Math.max(0, Math.max(beat.clock || 0, beat.marks.at(-1)?.t || 0) - (SPAN - 0.62)) : 0,
    at = (t) => along(left)(t - slip);
  if (!beat) {
    drawNames(
      left,
      y,
      COMBOS.map((combo) => [combo.name, combo.beats]),
      (x, beats) => {
        const gaps = [...beats].map((b) => (b === 'S' ? 9 : 17));
        let q = x - gaps.reduce((a, b) => a + b) / 2;
        c.fillStyle = TEAL;
        dot(q, y + 6, 2.8);
        for (const gap of gaps) dot((q += gap), y + 6, 2.8);
      },
    );
    return;
  }
  c.globalAlpha = beat.state === 'live' ? 1 : clamp(beat.fade * 3, 0, 1);
  c.beginPath();
  c.rect(left + 6, y - 17, WIDTH - 12, 34);
  c.clip();
  line(at(slip), y, at(slip + SPAN), y, 2, '#6c6776');
  c.fillStyle = PALE;
  dot(at(0), y, 5);
  for (const mark of beat.marks) {
    c.fillStyle = mark.perfect ? GOLD : TEAL;
    dot(at(mark.t), y, mark.perfect ? 8 : 6.5);
  }
  if (beat.state === 'live') {
    // Open beats: the bar is exactly the window in which a press counts.
    for (const [letter, t] of nextBeats(beat)) {
      const w = beatWindow(),
        inside = Math.abs(beat.clock - t) <= w;
      c.fillStyle = inside ? GOLD : 'rgba(111,195,196,.55)';
      c.fillRect(at(t - w), y - 11, at(t + w) - at(t - w), 22);
      line(at(t), y - 13, at(t), y + 13, 1.5, '#ffffff');
      // What would follow, fainter.
      for (const [, later] of nextBeats({ path: beat.path + letter, at: t })) {
        c.fillStyle = 'rgba(232,229,238,.28)';
        dot(at(later), y, 3);
      }
    }
    const x = at(beat.clock);
    line(x, y - 16, x, y + 16, 3, '#ffffff');
  } else if (beat.state === 'miss') {
    const x = at(beat.missAt);
    line(x - 7, y - 7, x + 7, y + 7, 3.5, RED);
    line(x + 7, y - 7, x - 7, y + 7, 3.5, RED);
  } else if (beat.state === 'done') nameIt(beat.name, left, y);
}
function nameIt(name, left, y) {
  font(17, 900);
  c.textAlign = 'right';
  c.fillStyle = GOLD;
  c.fillText(name, left + WIDTH - 16, y + 6);
}
// The named strings of whoever is being played, four at a time.
const lists = {};
const named = () =>
  (lists[p.swordLost ? 'hands' : p.who] ??= Object.keys(steps())
    .filter(callOf)
    .map((path) => [callOf(path), path]));
function drawPresses(left, y) {
  const s = p.strip,
    now = game.sceneTime,
    fade = s ? clamp((s.shut + 0.25 - now) * 4, 0, 1) : 0;
  if (!(fade > 0)) {
    const all = named(),
      from = Math.floor(now / 5) * 4;
    drawNames(
      left,
      y,
      [0, 1, 2, 3].map((i) => all[(from + i) % all.length]),
      (x, path) => {
        const keysShown = [...path].filter((q) => q !== 'a');
        if (path[0] === 'a') {
          font(8, 900);
          c.fillStyle = VIOLET;
          c.fillText('JUMP', x - keysShown.length * 7.5 - 8, y + 9);
        }
        keysShown.forEach((q, i) => badge(q, x + (i - (keysShown.length - 1) / 2) * (keysShown.some((k) => 'CT'.includes(k)) ? 17 : 15) + (path[0] === 'a' ? 8 : 0), y + 6.5, 6.4)); // prettier-ignore
      },
    );
    return;
  }
  // The line runs on under a long string.
  const slip = Math.max(0, s.shut - s.from - SPAN),
    at = (t) => along(left)(t - slip),
    path = pathNow(),
    next = !s.miss && path && onward(path).length > 0,
    done = path && !next && callOf(path);
  c.globalAlpha = fade;
  c.save();
  c.beginPath();
  c.rect(left + 6, y - 17, WIDTH - 12, 34);
  c.clip();
  line(at(slip), y, at(slip + SPAN), y, 2, '#6c6776');
  if (next && now < s.shut) {
    const inside = now >= s.open;
    c.fillStyle = inside ? GOLD : 'rgba(111,195,196,.55)';
    c.fillRect(at(s.open - s.from), y - 11, at(s.shut - s.from) - at(s.open - s.from), 22);
    line(at(s.due - s.from), y - 13, at(s.due - s.from), y + 13, 1.5, '#ffffff');
  }
  for (const { t, token, perfect } of s.marks) {
    if (perfect) {
      c.fillStyle = '#ffffff';
      dot(at(t), y, 11.5);
    }
    badge(token, at(t), y, 9);
  }
  if (s.miss) {
    const x = at(s.miss - s.from);
    line(x - 7, y - 7, x + 7, y + 7, 3.5, RED);
    line(x + 7, y - 7, x - 7, y + 7, 3.5, RED);
  } else if (!done) {
    const x = at(Math.min(now, s.shut) - s.from);
    line(x, y - 16, x, y + 16, 3, '#ffffff');
  }
  c.restore();
  if (done) nameIt(done, left, y);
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
