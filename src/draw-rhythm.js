import { c } from './canvas.js';
import { clinching } from './clinch.js';
import { line, viewport } from './draw-shapes.js';
import { GUNS } from './guns.js';
import { gun, keepsWeapon } from './heroes.js';
import { CALLS, LABELS, STRINGS } from './karate.js';
import { KITS, kitPath } from './kits.js';
import { TAU, clamp } from './math.js';
import { COMBOS, beatWindow, nextBeats } from './rhythm.js';
import { game, p, world } from './state.js';
import { bladed } from './sword.js';
import { view } from './view.js';

// The combo timeline, set into the floor stone along the bottom of every room.
const WIDTH = 520,
  SPAN = 1.3; // seconds shown
const TEAL = '#6fc3c4',
  GOLD = '#ffd76a',
  RED = '#e0566a';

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
function drawStrip() {
  const beat = p.beat;
  if (!bladed() || world.sandbox === undefined) return;
  if (p.swordLost) return drawStrings();
  if (keepsWeapon()) return drawKit();
  if (p.who === 'psion') drawMind();
  const field = viewport(),
    left = field.x + (field.width - WIDTH) / 2,
    y = field.y + field.height - 27,
    at = (t) => left + 22 + (t / SPAN) * (WIDTH - 44);
  c.save();
  c.textAlign = 'center';
  c.fillStyle = 'rgba(28,25,34,.82)';
  c.beginPath();
  c.roundRect(left, y - 17, WIDTH, 34, 8);
  c.fill();
  c.globalAlpha = beat ? (beat.state === 'live' ? 1 : clamp(beat.fade * 3, 0, 1)) : 0.4;
  line(at(0), y, at(SPAN), y, 2, '#6c6776');
  if (!beat) {
    // At rest: the eight rhythms, as a reminder.
    const wide = WIDTH / COMBOS.length;
    c.font = '700 9.5px ui-monospace,monospace';
    COMBOS.forEach((combo, i) => {
      const x = left + (i + 0.5) * wide;
      c.fillStyle = 'rgb(28,25,34)';
      c.fillRect(x - wide / 2 + 1, y - 12, wide - 2, 24);
      c.fillStyle = '#e8e5ee';
      c.fillText(combo.name, x, y - 2);
      const gaps = [...combo.beats].map((b) => (b === 'S' ? 9 : 17));
      let q = x - gaps.reduce((a, b) => a + b) / 2;
      c.fillStyle = TEAL;
      dot(q, y + 7, 2.6);
      for (const gap of gaps) dot((q += gap), y + 7, 2.6);
    });
    c.restore();
    return;
  }
  c.fillStyle = '#e8e5ee';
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
    const x = at(Math.min(beat.clock, SPAN));
    line(x, y - 16, x, y + 16, 3, '#ffffff');
  } else if (beat.state === 'miss') {
    const x = at(Math.min(beat.missAt, SPAN));
    line(x - 7, y - 7, x + 7, y + 7, 3.5, RED);
    line(x + 7, y - 7, x - 7, y + 7, 3.5, RED);
  } else if (beat.state === 'done') {
    c.font = '900 17px ui-monospace,monospace';
    c.fillStyle = GOLD;
    c.fillText(beat.name, at(SPAN) - 48, y + 6);
  }
  c.restore();
}
function dot(x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

// The strings of kits.js: what has been pressed, what the next key would do, and at rest a
// few of the named ones. The cowboy's cylinder has the left end of the strip.
// The cowboy's second key is E: his D reloads.
const KEYS = { S: 'S', D: 'D', E: 'E', P: '↓E' };
const keyFor = (token, who = p.who) => (who === 'gunslinger' && token === 'D' ? 'E' : KEYS[token]);
const TINT = { S: TEAL, D: GOLD, E: '#c9a2ff', P: '#c9a2ff' };
const HINTS = {
  gunslinger: [
    ['HOLD S', 'FAN THE HAMMER'],
    ['ARROWS + S', 'AIM'],
    ['→ ↑ AT A WALL', 'CLIMB'],
    ['W', 'LASSO'],
  ],
  elf: [
    ['HOLD S', 'LONG SHOT'],
    ['HOLD E', 'SNEAK'],
    ['HOLD JUMP, FALLING', 'GLIDE'],
  ],
  sickle: [
    ['↑ S', 'THROW'],
    ['↓ S', 'CIRCLE'],
    ['HOLD S', 'HEAVY THROW'],
    ['W', 'SWING FROM THE CHAIN'],
  ],
  psion: [['HOLD E', 'LIFT SOMEONE']],
};
const LISTS = Object.fromEntries(
  Object.entries(KITS).map(([who, kit]) => [
    who,
    [
      ...HINTS[who],
      ...Object.entries(kit)
        .filter(([, step]) => step.call)
        .map(([path, step]) => [[...path].map((q) => keyFor(q, who)).join(' '), step.call[0]]),
    ],
  ]),
);
function keyBadge(token, x, y, lit) {
  c.fillStyle = TINT[token];
  c.globalAlpha = lit ? 1 : 0.55;
  dot(x, y, 9);
  c.globalAlpha = 1;
  c.fillStyle = '#1c1922';
  c.textAlign = 'center';
  c.font = '900 11px ui-monospace,monospace';
  c.fillText(keyFor(token), x, y + 4);
}
function panel(x, y, width, height, radius) {
  c.fillStyle = 'rgba(28,25,34,.82)';
  c.beginPath();
  c.roundRect(x, y, width, height, radius);
  c.fill();
}
function drawKit() {
  const field = viewport(),
    left = field.x + (field.width - WIDTH) / 2,
    y = field.y + field.height - 27,
    path = kitPath(),
    kit = KITS[p.who];
  c.save();
  c.textAlign = 'center';
  panel(left, y - 17, WIDTH, 34, 8);
  let from = left + 8;
  if (p.who === 'gunslinger') {
    const { rounds, reload, kind, spare } = gun(),
      spec = GUNS[kind];
    if (kind !== 'revolver') {
      // Something he has found: what is in it, and what is left for it.
      c.textAlign = 'left';
      c.font = '900 12px ui-monospace,monospace';
      c.fillStyle = reload > 0 || !rounds ? (reload > 0 ? GOLD : RED) : GOLD;
      c.fillText(
        reload > 0 ? 'LOADING' : rounds ? `${rounds} / ${spare}` : view.phone ? 'RELOAD!' : 'D: RELOAD',
        left + 14,
        y + 4,
      );
      c.fillStyle = '#e8e5ee';
      c.fillText(spec.name, left + 124, y + 4);
      c.fillStyle = TEAL;
      c.fillText(spec.auto ? 'HOLD S' : 'S · ↓ S JUMPS', left + 236, y + 4);
      c.fillStyle = GOLD;
      c.fillText('E  GUN BUTT', left + 390, y + 4);
      c.restore();
      return;
    }
    if (reload > 0 || !rounds) {
      c.font = '900 12px ui-monospace,monospace';
      c.fillStyle = reload > 0 ? GOLD : RED;
      c.fillText(reload > 0 ? 'LOADING' : view.phone ? 'RELOAD!' : 'D: RELOAD', left + 56, y + 4);
    } else
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i < rounds ? GOLD : '#4a4553';
        dot(left + 18 + i * 16, y, 6);
      }
    from = left + 116;
  }
  const room = left + WIDTH - 8 - from;
  if (!path) {
    const list = LISTS[p.who],
      shown = p.who === 'gunslinger' ? 2 : 3,
      first = Math.floor(game.sceneTime / 5) * shown;
    for (let i = 0; i < shown; i++) {
      const [pressed, name] = list[(first + i) % list.length],
        x = from + ((i + 0.5) * room) / shown;
      c.font = '700 9.5px ui-monospace,monospace';
      c.fillStyle = '#e8e5ee';
      c.fillText(name, x, y - 4);
      c.font = '900 11px ui-monospace,monospace';
      c.fillStyle = TEAL;
      c.fillText(pressed, x, y + 10);
    }
    c.restore();
    return;
  }
  [...path].forEach((q, i) => keyBadge(q, from + 12 + i * 22, y, true));
  const next = ['S', 'D'].filter((q) => kit[path + q]),
    start = from + 24 + path.length * 22;
  c.textAlign = 'left';
  if (!next.length && kit[path]?.call) {
    c.font = '900 14px ui-monospace,monospace';
    c.fillStyle = GOLD;
    c.fillText(kit[path].call[0], start + 6, y + 5);
  }
  next.forEach((q, i) => {
    const x = start + 14 + i * 145;
    keyBadge(q, x, y, false);
    c.textAlign = 'left';
    c.font = '800 12px ui-monospace,monospace';
    c.fillStyle = '#e8e5ee';
    c.fillText(kit[path + q].label, x + 14, y + 4);
  });
  c.restore();
}
// The psychic keeps the ninja's timeline. What his mind can add to it sits on a tab above.
function drawMind() {
  const field = viewport(),
    left = field.x + (field.width - WIDTH) / 2,
    y = field.y + field.height - 57,
    path = kitPath(),
    kit = KITS.psion,
    list = LISTS.psion;
  let words;
  if (p.grasp) words = [['E', 'HURL · THEY TAKE THE BLOWS FOR YOU']];
  else if (path) {
    words = ['E', 'P', 'S']
      .filter((q) => kit[path + q] && path + q !== 'SS')
      .map((q) => [KEYS[q], kit[path + q].label]);
    if (!words.length && kit[path]?.call) words = [['', kit[path].call[0]]];
  } else if (!p.beat) words = [list[Math.floor(game.sceneTime / 4) % list.length]];
  if (!words?.length) return;
  c.save();
  c.font = '800 11px ui-monospace,monospace';
  c.textAlign = 'left';
  const gap = 14,
    size = (text) => c.measureText(text).width,
    total = words.reduce((sum, [pressed, name]) => sum + size(`${pressed} ${name}`) + gap, 10);
  let x = left + (WIDTH - total) / 2;
  panel(x, y - 10, total, 19, 6);
  x += 12;
  for (const [pressed, name] of words) {
    c.fillStyle = '#c9a2ff';
    if (pressed) c.fillText(pressed, x, y + 4);
    x += pressed ? size(pressed + ' ') : 0;
    c.fillStyle = pressed ? '#e8e5ee' : GOLD;
    c.fillText(name, x, y + 4);
    x += size(name) + gap;
  }
  c.restore();
}

// Bare hands: what the next S or D will be, and the way there so far.
const ARROWED = { u: ['↑', 'S'], k: ['↑', 'D'], l: ['↓', 'S'], w: ['↓', 'D'] };
const spell = (path) => [...path].map((q) => (ARROWED[q] ? ARROWED[q].join('') : q)).join(' ');
// A few at a time, short and long together, turning over while his hands are down.
const NAMED = Object.entries(CALLS).map(([path, [name]]) => [spell(path), name]);
const SHOWN = 3;
function drawStrings() {
  const field = viewport(),
    left = field.x + (field.width - WIDTH) / 2,
    y = field.y + field.height - 27,
    path = p.hand?.path || (game.sceneTime < p.handUntil ? p.handPath : '') || '';
  c.save();
  c.textAlign = 'center';
  c.fillStyle = 'rgba(28,25,34,.82)';
  c.beginPath();
  c.roundRect(left, y - 17, WIDTH, 34, 8);
  c.fill();
  const badge = (token, x, lit) => {
    const letter = ARROWED[token]?.[1] || token;
    c.fillStyle = letter === 'S' ? TEAL : GOLD;
    c.globalAlpha = lit ? 1 : 0.55;
    dot(x, y, 9);
    c.globalAlpha = 1;
    c.fillStyle = '#1c1922';
    c.font = '900 11px ui-monospace,monospace';
    c.fillText(ARROWED[token] ? ARROWED[token].join('') : letter, x, y + 4);
  };
  if (clinching()) {
    // Hold of somebody: what each key does, over how much longer it will last.
    c.fillStyle = 'rgba(111,195,196,.25)';
    c.fillRect(left + 6, y + 11, (WIDTH - 12) * p.hand.grip, 3);
    [
      ['S', 'PUNCH'],
      ['D', 'KNEE'],
      ['A', 'THROW · ← →'],
    ].forEach(([key, name], i) => {
      const x = left + 40 + i * 160;
      c.fillStyle = key === 'S' ? TEAL : key === 'D' ? GOLD : '#c9a2ff';
      dot(x, y, 9);
      c.fillStyle = '#1c1922';
      c.font = '900 11px ui-monospace,monospace';
      c.fillText(key, x, y + 4);
      c.fillStyle = '#e8e5ee';
      c.textAlign = 'left';
      c.font = '800 13px ui-monospace,monospace';
      c.fillText(name, x + 16, y + 5);
      c.textAlign = 'center';
    });
    c.restore();
    return;
  }
  if (p.handCharge > 0) {
    const full = p.handCharge >= 1;
    c.fillStyle = '#6c6776';
    c.fillRect(left + 150, y - 5, WIDTH - 180, 10);
    c.fillStyle = full ? GOLD : TEAL;
    c.fillRect(left + 150, y - 5, (WIDTH - 180) * p.handCharge, 10);
    c.font = '800 12px ui-monospace,monospace';
    c.fillText(full ? 'LET GO' : 'UPPERCUT', left + 78, y + 5);
    c.restore();
    return;
  }
  if (!path) {
    const from = Math.floor(game.sceneTime / 5) * SHOWN;
    for (let i = 0; i < SHOWN; i++) {
      const [keysDown, name] =
          i < SHOWN - 1 || from % 2 ? NAMED[(from + i) % NAMED.length] : ['HOLD S', 'BIG UPPERCUT'],
        x = left + ((i + 0.5) * WIDTH) / SHOWN;
      c.font = '700 9.5px ui-monospace,monospace';
      c.fillStyle = '#e8e5ee';
      c.fillText(name, x, y - 4);
      c.font = '900 11px ui-monospace,monospace';
      c.fillStyle = TEAL;
      c.fillText(keysDown, x, y + 10);
    }
    c.restore();
    return;
  }
  [...path].forEach((q, i) => badge(q, left + 26 + i * 25, true));
  const next = ['S', 'D'].filter((q) => STRINGS[path + q]);
  c.font = '800 13px ui-monospace,monospace';
  if (!next.length) {
    c.fillStyle = GOLD;
    c.fillText(LABELS[STRINGS[path]], left + WIDTH - 110, y + 5);
  }
  next.forEach((q, i) => {
    const x = left + Math.max(190, 36 + path.length * 25) + i * 165;
    badge(q, x, false);
    c.textAlign = 'left';
    c.font = '800 13px ui-monospace,monospace';
    c.fillStyle = '#e8e5ee';
    c.fillText(path + q === 'SSS' ? 'HOOK · ↔ ELBOW' : LABELS[STRINGS[path + q]], x + 16, y + 5);
    c.textAlign = 'center';
  });
  // What an arrow would add, on a tab above.
  const aimed = Object.keys(ARROWED).filter((q) => STRINGS[path + q]);
  if (aimed.length) {
    const text = aimed.map((q) => `${ARROWED[q].join('')} ${LABELS[STRINGS[path + q]]}`).join('   ');
    c.font = '800 11px ui-monospace,monospace';
    c.fillStyle = 'rgba(28,25,34,.82)';
    const w = c.measureText(text).width + 20;
    c.beginPath();
    c.roundRect(left + 176, y - 37, w, 18, 6);
    c.fill();
    c.fillStyle = TEAL;
    c.textAlign = 'left';
    c.fillText(text, left + 186, y - 24);
    c.textAlign = 'center';
  }
  c.restore();
}
