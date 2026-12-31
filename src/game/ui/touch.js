import { FIGHTERS } from '../../characters/index.js';
import { canvas } from '../core/canvas.js';
import { has } from '../core/fighters.js';
import { send } from '../core/input.js';
import { clamp } from '../core/math.js';
import { fresh } from '../core/session.js';
import { settings } from '../core/settings.js';
import { barrierUp, game, guardKey, keys, p, unseen } from '../core/state.js';
import { view } from '../core/view.js';
import { cameraGoal } from '../draw/draw-shapes.js';
import { clinching } from '../fight/clinch.js';
import { gunAtFeet } from '../fight/heroes.js';
import { gating } from '../fight/ranged.js';
import { possessing, thrall } from '../fight/thrall.js';
import { hasRope } from '../room/rope.js';

// Phones and tablets: a stick under the left thumb, buttons under the right, and a board
// that fills the screen. Everything still goes through send(), so runs replay the same.
const layer = document.getElementById('touch'),
  stick = document.getElementById('stick'),
  knob = document.getElementById('knob'),
  board = document.querySelector('.board'),
  buttons = [...layer.querySelectorAll('[data-key]')];
const REACH = 42, // how far the knob travels
  FOLLOW = 30, // past this the base comes too, so turning back is never far
  LIFT = 22, // and how far up it must go to jump
  QUIET = 6; // pixels of slack in the middle

// ---------------------------------------------------------------- the size of things
function fit() {
  if (!view.phone) return;
  const w = board.clientWidth,
    h = board.clientHeight;
  if (!w || !h) return;
  const { paddingBottom } = getComputedStyle(layer), // whatever the phone keeps for itself
    size = clamp(Math.min(w / 520, h / 540), 0.4, 1.05), // screen pixels to a unit
    sharp = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * sharp);
  canvas.height = Math.round(h * sharp);
  const foot = parseFloat(paddingBottom) || 0;
  Object.assign(view, {
    w: w / size,
    h: h / size,
    k: size * sharp,
    foot: foot / size,
    pad: (foot + (wide ? 36 : 236)) / size,
  });
  const eye = p && cameraGoal();
  if (eye) Object.assign(game, { cameraX: eye.x, cameraY: eye.y });
}
// Upright, the controls are under the board; wide, they are in its top corners. Where the
// app around the game will not turn with the phone, TURN lays the page on its side instead.
const TURNED = 'shadowduel_turned';
let wide = false,
  turned = false,
  wantsTurn = false;
try {
  wantsTurn = localStorage.getItem(TURNED) === '1';
} catch {
  /* storage blocked */
}
function arrange() {
  if (!view.phone) return;
  const sideways = window.innerWidth > window.innerHeight;
  turned = wantsTurn && !sideways;
  wide = sideways || turned;
  const { classList } = document.documentElement;
  classList.toggle('wide', wide);
  classList.toggle('turned', turned);
  classList.toggle('sideways', sideways);
  letStickGo();
  fit();
}
export function turnPage() {
  wantsTurn = !wantsTurn;
  try {
    localStorage.setItem(TURNED, wantsTurn ? '1' : '0');
  } catch {
    /* storage blocked */
  }
  arrange();
}
// From the screen's idea of across and down to the page's.
const across = (dx, dy) => (turned ? [dy, -dx] : [dx, dy]);
function onPage(x, y) {
  const box = layer.getBoundingClientRect();
  return turned ? [y - box.top, box.right - x] : [x - box.left, y - box.top];
}
function goPhone() {
  if (view.phone || game.state === 'editing') return;
  view.phone = true;
  document.documentElement.classList.add('phone');
  layer.hidden = false;
  arrange();
}
// A laptop with a touch screen finds out when it is first touched.
new ResizeObserver(fit).observe(board);
window.addEventListener('resize', arrange);
window.addEventListener('pointerdown', (e) => e.pointerType === 'touch' && goPhone(), { capture: true });

// Safari zooms on a pinch whatever the page asks for.
for (const kind of ['gesturestart', 'gesturechange'])
  document.addEventListener(kind, (e) => view.phone && e.preventDefault(), { passive: false });

// ---------------------------------------------------------------- keys held by a thumb
const mine = new Set();
const ready = () => game.state === 'playing' && !game.replaying && p && !p.dead;
// Two thumbs cannot hold A and fight as well, so while the druid is somebody else A stays down by
// itself until it is tapped again.
let latched = false;
function press(code) {
  if (latched && code === 'KeyA') {
    latched = false;
    return keys.has(code) && send('release', code);
  }
  if (!ready() || keys.has(code)) return;
  mine.add(code);
  if (code === 'Dash') return send('dash');
  if (code === 'ArrowUp' && !settings.stickJumps) return send('look', true);
  send('press', code);
}
function release(code) {
  if (!mine.delete(code) || code === 'Dash') return;
  if (code === 'KeyA' && possessing()) return (latched = true);
  if (code === 'ArrowUp' && game.stickUp) send('look', false);
  else if (keys.has(code)) send('release', code);
}

// ---------------------------------------------------------------- the stick
const lean = { id: null, x: 0, y: 0, ways: new Set() };
function pushStick(e) {
  let dx = e.clientX - lean.x,
    dy = e.clientY - lean.y,
    far = Math.hypot(dx, dy);
  if (far > FOLLOW) {
    // The base comes along rather than losing the thumb.
    const slip = (far - FOLLOW) / far;
    lean.x += dx * slip;
    lean.y += dy * slip;
    dx = e.clientX - lean.x;
    dy = e.clientY - lean.y;
    far = Math.hypot(dx, dy);
  }
  [dx, dy] = across(dx, dy);
  const x = dx / (far || 1),
    y = dy / (far || 1),
    ways = new Set();
  if (far > QUIET) {
    if (x > 0.24) ways.add('ArrowRight');
    if (x < -0.24) ways.add('ArrowLeft');
    if (y > 0.62 && far > 16) ways.add('ArrowDown');
    if (y < -0.62 && far > LIFT) ways.add('ArrowUp'); // this jumps, so it has to be meant
  }
  lean.ways = ways;
  const shown = Math.min(1, REACH / (far || 1));
  place(dx * shown, dy * shown);
  steer();
}
function place(dx, dy) {
  const [x, y] = onPage(lean.x, lean.y);
  stick.style.left = lean.id === null ? '' : `${x}px`;
  stick.style.top = lean.id === null ? '' : `${y}px`;
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
}
const WAYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
function steer() {
  for (const code of WAYS) if (!lean.ways.has(code)) release(code);
  for (const code of WAYS) if (lean.ways.has(code)) press(code);
}
function letStickGo() {
  lean.id = null;
  lean.ways = new Set();
  place(0, 0);
  stick.classList.remove('held');
  steer();
}

// ---------------------------------------------------------------- the buttons
const thumbs = new Map(); // pointer id → the codes it is holding down
function under(x, y) {
  const near = [];
  for (const b of buttons) {
    if (b.hidden) continue;
    const r = b.getBoundingClientRect(),
      over = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) - r.width / 2;
    if (over < 16) near.push([over, b.dataset.key]);
  }
  near.sort((a, b) => a[0] - b[0]);
  const [first, second] = near;
  if (!first) return [];
  // One thumb across two buttons presses both: hands and feet together, or a guard and a strike.
  const pair = second && second[0] < 7 && [first[1], second[1]];
  if (pair && pair.includes('KeyS') && pair.includes('KeyD')) return pair;
  return guardKey() === 'KeyA' && pair && pair.includes('KeyA') && (pair.includes('KeyS') || pair.includes('KeyD'))
    ? pair
    : [first[1]];
}
function hold(id, codes) {
  const was = thumbs.get(id) || [];
  for (const code of was) if (!codes.includes(code)) release(code);
  for (const code of codes) if (!was.includes(code)) press(code);
  if (codes.length) thumbs.set(id, codes);
  else thumbs.delete(id);
  const all = new Set([...thumbs.values()].flat());
  for (const b of buttons) b.classList.toggle('held', all.has(b.dataset.key));
}

layer.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (p?.dead) {
    if (p.deadT <= 0 && !game.replaying && game.state === 'playing') fresh(game.levelIndex);
    return;
  }
  const codes = under(e.clientX, e.clientY);
  layer.setPointerCapture(e.pointerId);
  if (codes.length) return hold(e.pointerId, codes);
  if (lean.id !== null || onPage(e.clientX, e.clientY)[0] > layer.clientWidth * 0.5) return;
  lean.id = e.pointerId;
  lean.x = e.clientX;
  lean.y = e.clientY;
  stick.classList.add('held');
  pushStick(e);
});
layer.addEventListener('pointermove', (e) => {
  if (e.pointerId === lean.id) pushStick(e);
  else if (thumbs.has(e.pointerId)) {
    const codes = under(e.clientX, e.clientY);
    if (codes.length) hold(e.pointerId, codes);
  }
});
function lift(e) {
  if (e.pointerId === lean.id) letStickGo();
  else if (thumbs.has(e.pointerId)) hold(e.pointerId, []);
}
for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) layer.addEventListener(kind, lift);
// Nothing on the pad may scroll, zoom, or raise a magnifying glass.
for (const kind of ['touchstart', 'touchmove'])
  layer.addEventListener(kind, (e) => e.preventDefault(), { passive: false });
layer.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------------------------------------------------------- each frame
export function updateTouch() {
  if (!view.phone || !p) return;
  // A restart lets go of everything; a thumb still on the stick takes hold again.
  for (const code of mine) if (code !== 'Dash' && !keys.has(code)) mine.delete(code);
  if (lean.id !== null && ready()) steer();
  if (latched && !possessing()) {
    latched = false;
    if (keys.has('KeyA')) send('release', 'KeyA');
  }
  const bow = p.rangedMode === 'bow',
    bare = p.swordLost && !bow,
    { queue, dual } = p.specials;
  const words = {
    KeyS: bow && !has('bow') ? 'DRAW' : bare ? 'PUNCH' : FIGHTERS[p.who].words.S,
    KeyD: bow && !has('bow') ? 'DROP' : bare ? (clinching() ? 'KNEE' : 'KICK') : FIGHTERS[p.who].words.D,
    KeyA: possessing()
      ? 'BE ME'
      : thrall()
        ? 'HOLD: BE IT'
        : clinching()
          ? 'THROW'
          : p.grasp
            ? 'HURL'
            : p.forceAt >= 0
              ? 'LIFT'
              : bare
                ? 'BLOCK'
                : FIGHTERS[p.who].words.A,
    KeyW: p.rope ? 'LET GO' : FIGHTERS[p.who].words.W,
    KeyE: FIGHTERS[p.who].words.E,
    KeyF: has('guns') && (queue.pending.length || unseen() || barrierUp()) ? 'POWER' : gating() ? 'GATE' : 'CHAIN',
    KeyQ: has('guns')
      ? gunAtFeet()
        ? 'TAKE'
        : 'GUNS'
      : (unseen() || barrierUp() ? 'END' : queue.pending[0] || 'POWER').toUpperCase().slice(0, 8),
    Dash: has('mind') ? 'BLINK' : 'DASH',
  };
  const shown = {
    KeyQ: has('guns') ? p.guns?.length > 1 || !!gunAtFeet() : queue.pending.length > 0 || unseen() || barrierUp(),
    KeyE: guardKey() === 'KeyE' || dual.active > 0,
    KeyW: hasRope() || !!p.rope || has('mind'),
    KeyF:
      (has('guns') && (queue.pending.length > 0 || unseen() || barrierUp())) || gating() || p.rangedMode === 'chain',
  };
  for (const b of buttons) {
    const code = b.dataset.key,
      label = b.lastElementChild;
    if (words[code] && label.textContent !== words[code]) label.textContent = words[code];
    if (code in shown && b.hidden === shown[code]) b.hidden = !shown[code];
  }
  const off = game.state !== 'playing' || game.replaying;
  if (layer.classList.contains('off') !== off) layer.classList.toggle('off', off);
}

// Last, so that everything above is there to be used.
if (matchMedia('(pointer: coarse)').matches) goPhone();
