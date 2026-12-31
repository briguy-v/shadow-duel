import { FIGHTERS } from '../characters/index.js';
import { createStore } from '../engine/core/index.js';
import { THEMES } from '../engine/render/index.js';
import { fresh } from '../game/core/session.js';
import { game } from '../game/core/state.js';
import { overlay } from '../game/ui/hud.js';
import { OFFSET, SIZE, compile, validate } from '../levels/format.js';
import { DOCUMENTS, LAB, QUESTS, ROOMS } from '../levels/index.js';
import { DRAWERS, MISSIONS, itemOf, missionFor, missionId } from './catalog.js';
import {
  boxOf,
  clean,
  measureSet,
  moveThing,
  paintBox,
  paintRamp,
  putDecor,
  putForm,
  putObject,
  putSet,
  remove,
  resize,
  setSetting,
  settingsOf,
  sizeOf,
  starter,
  thing,
  under,
} from './document.js';
import { createPainter } from './paint.js';
import { asSource, drop, keep, readShelf, saved } from './shelf.js';
import { MACHINES, sprites, takePictures } from './sprites.js';

// The room editor: what is on the screen and what the pointer does. What can be done to a room is in
// document.js, what there is to put in one in catalog.js, and how it looks in paint.js.
const el = (id) => document.getElementById(id),
  root = el('workshop'),
  board = el('wBoard'),
  ctx = board.getContext('2d'),
  painter = createPainter(ctx),
  store = createStore(),
  DRAFT = 'shadowduel_draft',
  SELECT = { type: 'select', name: 'SELECT' },
  ERASE = { type: 'erase', name: 'ERASE' };
const html = (text) => String(text).replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

let doc = null, // the room on the board
  level = null, // the same, compiled
  eye = { x: 0, y: 0, k: 1 }, // top left of the view, and pixels to a unit
  tool = SELECT,
  picked = null, // { list, at }
  past = [],
  future = [],
  drag = null,
  pointer = null, // where the pointer is, in tiles
  open = false,
  back = 0, // the room he was in
  testing = -1, // where the room being tried is in ROOMS
  waiting = false;

// ---------------------------------------------------------------- the room
const text = () => JSON.stringify(doc);
let before = '';
// Something has changed. Every change goes through here, so every change can be undone.
function commit(note) {
  const now = text();
  if (now !== before) {
    past.push(before);
    if (past.length > 120) past.shift();
    future = [];
    before = now;
    store.write(DRAFT, doc);
  }
  rebuild();
  if (note) say(note);
}
function rebuild() {
  if (picked && !thing(doc, picked)) picked = null;
  level = compile(doc);
  showPicked();
  showRoom();
  paint();
}
function travel(from, to) {
  if (!from.length) return;
  to.push(before);
  before = from.pop();
  doc = JSON.parse(before);
  picked = null;
  rebuild();
}
const undo = () => travel(past, future),
  redo = () => travel(future, past);
function take(next, note) {
  doc = next;
  before = text();
  past = [];
  future = [];
  picked = null;
  rebuild();
  fit();
  if (note) say(note);
}
function say(message, bad = false) {
  el('wSay').textContent = message;
  el('wSay').classList.toggle('bad', bad);
}
function check() {
  const { errors } = validate(doc);
  say(
    errors.length ? errors.slice(0, 3).join('  ·  ') : 'It can be finished, as far as the map shows.',
    !!errors.length,
  );
  return errors;
}

// ---------------------------------------------------------------- looking at it
const pixels = () => Math.min(2, devicePixelRatio || 1);
function measure() {
  const { width, height } = board.parentElement.getBoundingClientRect(),
    q = pixels();
  board.width = Math.max(1, Math.round(width * q));
  board.height = Math.max(1, Math.round(height * q));
  paint();
}
function fit() {
  const { cols, rows } = sizeOf(doc),
    q = pixels(),
    k = Math.min(board.width / (cols * SIZE + 60), board.height / (rows * SIZE + 60));
  eye.k = Math.min(1.4 * q, k);
  eye.x = OFFSET + (cols * SIZE) / 2 - board.width / eye.k / 2;
  eye.y = (rows * SIZE) / 2 - board.height / eye.k / 2;
  paint();
}
function zoom(by, x = board.width / 2, y = board.height / 2) {
  const k = Math.max(0.12, Math.min(5, eye.k * by));
  eye.x += x / eye.k - x / k;
  eye.y += y / eye.k - y / k;
  eye.k = k;
  paint();
}
function paint() {
  if (waiting || !open) return;
  waiting = true;
  requestAnimationFrame(() => {
    waiting = false;
    if (open) draw();
  });
}
const X = (c) => OFFSET + c * SIZE,
  Y = (r) => r * SIZE;
function draw() {
  const { cols, rows } = sizeOf(doc),
    hair = 1 / eye.k;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2a2731';
  ctx.fillRect(0, 0, board.width, board.height);
  painter.room(level, eye, eye.k, board.width, board.height);
  if (eye.k > 0.45) {
    ctx.strokeStyle = 'rgba(30,25,40,.1)';
    ctx.lineWidth = hair;
    ctx.beginPath();
    for (let c = 0; c <= cols; c++) (ctx.moveTo(X(c), 0), ctx.lineTo(X(c), Y(rows)));
    for (let r = 0; r <= rows; r++) (ctx.moveTo(X(0), Y(r)), ctx.lineTo(X(cols), Y(r)));
    ctx.stroke();
  }
  for (const o of doc.objects) {
    const x = X(o.c + 0.5),
      y = Y(o.r + 0.5),
      picture = sprites.get(o.kind);
    if (o.toC !== undefined) {
      const x2 = X(o.toC + 0.5),
        y2 = Y(o.toR + 0.5);
      ctx.setLineDash([6 * hair, 5 * hair]);
      painter.pen.line(x, y, x2, y2, 2 * hair, 'rgba(63,122,128,.9)');
      ctx.setLineDash([]);
      ctx.fillStyle = '#3f7a80';
      ctx.fillRect(x2 - 4 * hair, y2 - 4 * hair, 8 * hair, 8 * hair);
    }
    if (picture) ctx.drawImage(picture.image, x - picture.size / 2, y - picture.size / 2, picture.size, picture.size);
    else if (o.kind === 'spawn') painter.standing(x, y);
    else if (!MACHINES.has(o.kind)) painter.label(x, y, itemOf(o.kind)?.name || o.kind.toUpperCase());
    if (o.key) {
      ctx.fillStyle = '#e0a92e';
      ctx.strokeStyle = '#4a3208';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x - 11, y - 34, 22, 11, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2b1f06';
      ctx.font = '800 8px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('KEY', x, y - 25.5);
    }
  }
  if (picked) frameIt(boxOf(doc, picked), '#ffb52e', 2.5);
  preview();
}
function frameIt({ c, r, w, h }, ink, wide = 2) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = wide / eye.k;
  ctx.strokeRect(X(c), Y(r), w * SIZE, h * SIZE);
}
// What would happen if he let go, or pressed.
function preview() {
  if (!pointer) return;
  const a = drag?.from || pointer,
    b = pointer,
    cell = (q) => ({ c: Math.floor(q.c), r: Math.floor(q.r) });
  if (tool.type === 'set') {
    const { w } = measureSet(tool.id);
    frameIt({ c: Math.round(b.c - w / 2), r: Math.floor(b.r) - 12, w, h: 13 }, '#3f7a80');
  } else if (tool.type === 'decor' && !drag)
    frameIt({ c: b.c - tool.w / 2, r: b.r - tool.h / 2, w: tool.w, h: tool.h }, '#3f7a80');
  else if (drag?.way === 'put' || (!drag && tool.type !== 'select')) {
    const [p, q] = [cell(a), cell(b)];
    frameIt({ c: Math.min(p.c, q.c), r: Math.min(p.r, q.r), w: Math.abs(p.c - q.c) + 1, h: Math.abs(p.r - q.r) + 1 }, tool.type === 'erase' ? '#c4384c' : '#3f7a80'); // prettier-ignore
  }
}

// ---------------------------------------------------------------- the pointer
const at = (e) => {
  const b = board.getBoundingClientRect(),
    x = ((e.clientX - b.left) / b.width) * board.width,
    y = ((e.clientY - b.top) / b.height) * board.height;
  return { x, y, c: (eye.x + x / eye.k - OFFSET) / SIZE, r: (eye.y + y / eye.k) / SIZE };
};
const cellOf = (q) => {
  const { cols, rows } = sizeOf(doc);
  return { c: Math.max(1, Math.min(cols - 2, Math.floor(q.c))), r: Math.max(1, Math.min(rows - 3, Math.floor(q.r))) };
};
const fingers = new Map();
let held = false; // space is down: the board moves under the pointer
function use(a, b) {
  const p = cellOf(a),
    q = cellOf(b);
  switch (tool.type) {
    case 'tile':
      return '/\\'.includes(tool.id) ? paintRamp(doc, p, q, tool.id) : paintBox(doc, p, q, tool.id);
    case 'erase': {
      const box = { c0: Math.min(p.c, q.c), c1: Math.max(p.c, q.c), r0: Math.min(p.r, q.r), r1: Math.max(p.r, q.r) };
      if (p.c === q.c && p.r === q.r) {
        const what = under(doc, a.c, a.r);
        if (what && (what.list !== 'decor' || doc.tiles[p.r][p.c] === '.')) return remove(doc, what);
      } else doc.objects = doc.objects.filter((o) => o.c < box.c0 || o.c > box.c1 || o.r < box.r0 || o.r > box.r1);
      return paintBox(doc, p, q, '.');
    }
    case 'object':
      return putObject(doc, tool, q);
    case 'track':
      return putObject(doc, tool, p, q);
    case 'form':
      return putForm(doc, tool, a, b);
    case 'decor':
      return putDecor(doc, tool, a, b);
    case 'set':
      return putSet(doc, tool.id, b.c, q.r);
  }
  return false;
}
board.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  board.focus({ preventScroll: true });
  try {
    board.setPointerCapture(e.pointerId);
  } catch {
    /* a pointer that has already gone */
  }
  fingers.set(e.pointerId, at(e));
  const here = at(e);
  if (fingers.size === 2) {
    const [one, two] = [...fingers.values()];
    drag = {
      way: 'pinch',
      far: Math.hypot(one.x - two.x, one.y - two.y),
      x: (one.x + two.x) / 2,
      y: (one.y + two.y) / 2,
    };
    return;
  }
  if (e.button === 1 || held) drag = { way: 'look', from: here };
  else if (e.button === 2 || tool.type === 'select') {
    // The far end of something with two places, or its near one.
    const o = picked?.list === 'objects' && thing(doc, picked);
    if (o && o.toC !== undefined && Math.hypot(o.toC + 0.5 - here.c, o.toR + 0.5 - here.r) < 0.9)
      drag = { way: 'end', from: here };
    else {
      picked = under(doc, here.c, here.r);
      if (picked && e.button === 2) choose(SELECT);
      drag = picked ? { way: 'move', from: here, moved: { c: 0, r: 0 } } : { way: 'look', from: here };
      showPicked();
    }
  } else drag = { way: 'put', from: here };
  paint();
});
board.addEventListener('pointermove', (e) => {
  const here = at(e);
  pointer = here;
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, here);
  el('wWhere').textContent = `${Math.floor(here.c)}, ${Math.floor(here.r)}`;
  if (!drag) return paint();
  if (drag.way === 'pinch' && fingers.size === 2) {
    const [one, two] = [...fingers.values()],
      far = Math.hypot(one.x - two.x, one.y - two.y),
      x = (one.x + two.x) / 2,
      y = (one.y + two.y) / 2;
    eye.x -= (x - drag.x) / eye.k;
    eye.y -= (y - drag.y) / eye.k;
    zoom(far / (drag.far || far), x, y);
    Object.assign(drag, { far, x, y });
  } else if (drag.way === 'look') {
    eye.x -= (here.x - drag.from.x) / eye.k;
    eye.y -= (here.y - drag.from.y) / eye.k;
    drag.from = at(e);
  } else if (drag.way === 'move') {
    const grain = picked.list === 'objects' ? 1 : 0.5,
      c = Math.round((here.c - drag.from.c) / grain) * grain,
      r = Math.round((here.r - drag.from.r) / grain) * grain;
    if (c !== drag.moved.c || r !== drag.moved.r) {
      moveThing(doc, picked, c - drag.moved.c, r - drag.moved.r);
      drag.moved = { c, r };
      level = compile(doc);
    }
  } else if (drag.way === 'end') {
    const o = thing(doc, picked),
      q = cellOf(here);
    if (o.toC !== q.c || o.toR !== q.r) {
      Object.assign(o, { toC: q.c, toR: q.r });
      level = compile(doc);
    }
  }
  paint();
});
const letGo = (e) => {
  fingers.delete(e.pointerId);
  const was = drag;
  if (!was) return;
  if (was.way === 'pinch') {
    if (!fingers.size) drag = null;
    return;
  }
  drag = null;
  if (e.type === 'pointercancel') return paint();
  if (was.way === 'put') {
    const done = use(was.from, at(e));
    if (typeof done === 'string') say(done, true);
    else if (done) {
      if (['object', 'track', 'form', 'decor'].includes(tool.type)) {
        const list = { form: 'forms', decor: 'decor' }[tool.type] || 'objects';
        picked = { list, at: doc[list].length - 1 };
      }
      commit(tool.type === 'erase' ? 'Gone.' : `${tool.name}.`);
      return;
    }
  } else if (was.way !== 'look') commit();
  paint();
};
board.addEventListener('pointerup', letGo);
board.addEventListener('pointercancel', letGo);
board.addEventListener('pointerleave', () => {
  pointer = null;
  paint();
});
board.addEventListener('contextmenu', (e) => e.preventDefault());
board.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const q = at(e);
    // Two fingers on a trackpad move the board; a wheel, or a pinch, zooms.
    if (e.ctrlKey || e.metaKey || (!e.deltaX && Math.abs(e.deltaY) >= 60)) return zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), q.x, q.y); // prettier-ignore
    eye.x += (e.deltaX * pixels()) / eye.k;
    eye.y += (e.deltaY * pixels()) / eye.k;
    paint();
  },
  { passive: false },
);

// ---------------------------------------------------------------- drawers
const tabs = el('wTabs'),
  drawer = el('wItems');
let shownDrawer = '';
function choose(next) {
  tool = next;
  root.dataset.tool = tool.type;
  for (const b of root.querySelectorAll('[data-item]')) b.classList.toggle('on', items.get(b) === tool);
  el('wSelect').classList.toggle('on', tool === SELECT);
  el('wErase').classList.toggle('on', tool === ERASE);
  if (tool.type !== 'select') picked = null;
  showPicked();
  const how = {
    tile: 'Drag a box.',
    form: 'Drag from corner to corner.',
    object: tool.stands ? 'Press where. It stands on the floor below.' : 'Press where.',
    track: 'Drag from the first place to the second.',
    decor: 'Press where, or drag it to size.',
    set: 'Press on the floor it should stand on.',
    erase: 'Press on something, or drag a box.',
    select: 'Press on something to move it or change it. Drag nothing to look around.',
  }[tool.type];
  say(`${tool.name}: ${how}`);
  paint();
}
const items = new Map();
function showDrawer(name) {
  if (shownDrawer === name) return;
  shownDrawer = name;
  for (const b of tabs.children) b.setAttribute('aria-selected', b.textContent === name);
  drawer.replaceChildren();
  items.clear();
  for (const item of DRAWERS.find((d) => d.name === name).items) {
    const b = document.createElement('button'),
      icon = document.createElement('canvas');
    b.dataset.item = item.id;
    b.type = 'button';
    icon.width = 132;
    icon.height = 88;
    icon.setAttribute('aria-hidden', 'true');
    b.append(icon, item.name);
    b.addEventListener('click', () => choose(tool === item ? SELECT : item));
    items.set(b, item);
    drawer.append(b);
    picture(icon, item);
  }
  choose(tool);
}
function picture(icon, item) {
  const g = icon.getContext('2d'),
    known = sprites.get(item.id);
  if (known && (item.type === 'object' || item.type === 'track')) {
    const [x, y, w, h] = known.box,
      k = Math.min(2.4, 110 / w, 76 / h);
    g.drawImage(known.image, x, y, w, h, 66 - (w * k) / 2, 44 - (h * k) / 2, w * k, h * k);
    return;
  }
  if (item.id === 'spawn' || item.id === 'bossAt') {
    g.setTransform(2.4, 0, 0, 2.4, 66, 48);
    const own = createPainter(g);
    return item.id === 'spawn' ? own.standing(0, 0) : own.label(0, 0, 'BOSS');
  }
  const d = starter('', 120, 90);
  Object.assign(d, { objects: [], theme: ['set', 'decor'].includes(item.type) ? 'canyon' : null });
  let box = { c: 40, r: 40, w: 9, h: 6 };
  if (item.type === 'tile') {
    if ('/\\'.includes(item.id)) paintRamp(d, { c: 42, r: 44 }, { c: 45, r: 41 }, item.id);
    else paintBox(d, { c: 42, r: 42 }, { c: 46, r: '=cs'.includes(item.id) ? 42 : 44 }, item.id);
  } else if (item.type === 'form') {
    const flat = ['rail', 'beam'].includes(item.id);
    putForm(d, item, item.id === 'disc' ? { c: 46, r: 46 } : { c: 40, r: flat ? 43 : 41 }, item.id === 'disc' ? { c: 49, r: 46 } : { c: 52, r: flat ? 42 : 45 }); // prettier-ignore
    box = boxOf(d, { list: 'forms', at: 0 });
  } else if (item.type === 'decor') {
    putDecor(d, item, { c: 60, r: 45 }, { c: 60, r: 45 });
    box = boxOf(d, { list: 'decor', at: 0 });
  } else if (item.type === 'track' || item.type === 'object') {
    const tall = ['rope', 'draft', 'pull', 'seal-paw', 'seal-hand', 'seal-wing'].includes(item.id);
    putObject(d, item, { c: 46, r: 40 }, { c: item.id === 'rope' ? 46 : 51, r: tall ? 45 : 41 });
    box = item.id === 'moving' ? { c: 45, r: 38, w: 7, h: 5 } : boxOf(d, { list: 'objects', at: 0 });
    if (item.id === 'wheel') box = { c: 40, r: 34, w: 13, h: 13 };
  } else if (item.type === 'set') {
    putSet(d, item.id, 60, 87);
    const { w } = measureSet(item.id);
    box = { c: 60 - w / 2, r: 88 - Math.max(8, w * 0.62), w, h: Math.max(8, w * 0.62) };
  }
  createPainter(g).bit(compile(d), box, icon.width, icon.height);
}

// ---------------------------------------------------------------- the panel on the right
const field = (label, input) => `<label><span>${label}</span>${input}</label>`,
  pick = (id, list, now) =>
    `<select id="${id}">${list.map(([value, name]) => `<option value="${value}"${value === now ? ' selected' : ''}>${name}</option>`).join('')}</select>`,
  tick = (id, label, on) =>
    `<label class="tick"><input type="checkbox" id="${id}"${on ? ' checked' : ''} />${label}</label>`;
function showRoom() {
  const { cols, rows } = sizeOf(doc);
  if (document.activeElement !== el('wName')) el('wName').value = doc.name;
  el('wUndo').disabled = !past.length;
  el('wRedo').disabled = !future.length;
  el('wRoom').innerHTML =
    '<h2>THE ROOM</h2>' +
    `<div class="two">${field('WIDE', `<input id="wCols" type="number" min="40" max="260" value="${cols}" />`)}${field('HIGH', `<input id="wRows" type="number" min="53" max="130" value="${rows}" />`)}</div>` +
    field(
      'MADE OF',
      pick('wTheme', [['', 'PLAIN STONE'], ...Object.keys(THEMES).map((q) => [q, q.toUpperCase()])], doc.theme || ''),
    ) +
    field(
      'PLAYED BY',
      pick('wWho', [['', 'ANYONE'], ...Object.values(FIGHTERS).map((q) => [q.id, q.name])], doc.who || ''),
    ) +
    field('TO GET OUT', pick('wMission', MISSIONS, missionId(doc.mission))) +
    field('SECONDS', `<input id="wTime" type="number" min="20" max="900" value="${doc.initialTime}" />`) +
    field('A HINT', `<input id="wTip" maxlength="160" value="${html(doc.tip || '')}" />`) +
    tick('wRopes', 'EVERYBODY GETS A ROPE', doc.ropes) +
    tick('wRival', 'YOUR NEMESIS TURNS UP', doc.rival);
}
el('wRoom').addEventListener('change', ({ target: { id, value, checked } }) => {
  if (id === 'wCols' || id === 'wRows') {
    const { cols, rows } = sizeOf(doc);
    resize(doc, id === 'wCols' ? value : cols, id === 'wRows' ? value : rows);
    commit();
    return fit();
  }
  if (id === 'wTheme') doc.theme = value || null;
  if (id === 'wWho') doc.who = value || null;
  if (id === 'wMission') doc.mission = missionFor(value);
  if (id === 'wTime') doc.initialTime = Math.max(20, Math.min(900, Number(value) || 150));
  if (id === 'wTip') doc.tip = value;
  if (id === 'wRopes') doc.ropes = checked;
  if (id === 'wRival') doc.rival = checked;
  commit();
});
function showPicked() {
  const q = picked && thing(doc, picked);
  el('wPicked').hidden = !q;
  if (!q) return;
  const kind = q.kind || q[0],
    known = DRAWERS.flatMap((d) => d.items).find((item) => item.id === kind);
  el('wPicked').innerHTML =
    `<h2>${html(known?.name || kind.toUpperCase())}</h2>` +
    settingsOf(doc, picked)
      .map(
        ({ i, name, value, step = 1, least, most, flag, text: words }) =>
        flag
          ? `<label class="tick"><input type="checkbox" data-set="${i}"${value ? ' checked' : ''} />${name}</label>`
          : field(name, words ? `<input data-set="${i}" data-words maxlength="40" value="${html(value)}" />` : `<input type="number" data-set="${i}" step="${step}"${least ? ` min="${least}" max="${most}"` : ''} value="${Math.round(value * 100) / 100}" />`), // prettier-ignore
      )
      .join('') +
    '<div class="two"><button data-do="copy">COPY</button><button data-do="remove">REMOVE</button></div>';
}
el('wPicked').addEventListener('change', ({ target }) => {
  const { set } = target.dataset;
  if (set === undefined) return;
  const i = /^\d+$/.test(set) ? Number(set) : set;
  setSetting(
    doc,
    picked,
    i,
    target.type === 'checkbox' ? target.checked : 'words' in target.dataset ? target.value : Number(target.value),
  );
  commit();
});
function another() {
  if (!picked) return;
  const { list } = picked,
    q = structuredClone(thing(doc, picked));
  doc[list].push(q);
  picked = { list, at: doc[list].length - 1 };
  moveThing(doc, picked, 2, 0);
  choose(SELECT);
  picked = { list, at: doc[list].length - 1 };
  commit('One more.');
}
function away() {
  if (!picked) return;
  remove(doc, picked);
  picked = null;
  commit('Gone.');
}
el('wPicked').addEventListener('click', ({ target }) => {
  if (target.dataset.do === 'copy') another();
  if (target.dataset.do === 'remove') away();
});

// ---------------------------------------------------------------- opening, keeping, sharing
const sheet = el('wSheet');
const close = () => (sheet.hidden = true);
function showSheet(inside) {
  sheet.innerHTML = `<div class="page"><button class="shut" data-do="shut" aria-label="Close">×</button>${inside}</div>`;
  sheet.hidden = false;
}
function openList(words = '') {
  const has = (name) => name.toLowerCase().includes(words.toLowerCase()),
    row = (attrs, name, more = '') => `<li><button ${attrs}>${html(name)}</button>${more}</li>`,
    mine = saved.filter((q) => has(q.name)).map((q) => row(`data-mine="${html(q.id)}"`, q.name, `<button data-drop="${html(q.id)}" aria-label="Delete ${html(q.name)}">DELETE</button>`)), // prettier-ignore
    theirs = DOCUMENTS.map((q, i) => (has(q.name) ? row(`data-room="${i}"`, `${i + 1}  ${q.name}`) : '')).join('');
  return `<h3>MADE HERE</h3><ul>${mine.join('') || '<li class="none">Nothing kept yet.</li>'}</ul><h3>A COPY OF ONE OF THE GAME'S</h3><ul>${theirs}</ul>`;
}
function showOpen() {
  showSheet(
    '<h2>OPEN A ROOM</h2><input id="wFind" placeholder="FIND" aria-label="Find a room" /><div id="wList"></div>',
  );
  el('wList').innerHTML = openList();
  el('wFind').addEventListener('input', () => (el('wList').innerHTML = openList(el('wFind').value)));
  el('wFind').focus();
}
function showShare() {
  showSheet(
    '<h2>SHARE</h2><p>The whole room, as text. Send it to somebody, and they can paste it into theirs.</p>' +
      `<textarea id="wText" spellcheck="false" aria-label="The room as text">${html(JSON.stringify(clean(doc)))}</textarea>` +
      '<div class="row"><button data-do="copyText">COPY IT</button><button data-do="useText">OPEN WHAT IS PASTED HERE</button></div>' +
      '<div class="row"><button data-do="saveFile">SAVE A FILE</button><label class="file">OPEN A FILE<input type="file" id="wFile" accept=".json,application/json" /></label><button data-do="copySource">COPY AS A ROOM FOR THE CODE</button></div>',
  );
}
const fromText = (words) => {
  try {
    take(Object.assign(clean(JSON.parse(words)), { id: null }), 'Opened. SAVE keeps it here.');
    close();
  } catch (e) {
    say(`Could not open it: ${e.message}`, true);
  }
};
const copyWords = (words) =>
  navigator.clipboard.writeText(words).then(
    () => say('Copied.'),
    () => say('The browser would not copy it. Select the text and copy it yourself.', true),
  );
sheet.addEventListener('click', ({ target }) => {
  const { mine, drop: gone, room } = target.dataset;
  if (target === sheet || target.dataset.do === 'shut') return close();
  if (mine) {
    take(clean(saved.find((q) => q.id === mine)), 'Opened.');
    close();
  } else if (gone) {
    if (target.textContent !== 'SURE?') return void (target.textContent = 'SURE?');
    drop(gone);
    el('wList').innerHTML = openList(el('wFind').value);
  } else if (room !== undefined) {
    const copy = clean({ ...DOCUMENTS[room], quest: DOCUMENTS[room].quest || QUESTS[room] });
    take(
      Object.assign(copy, { id: null, name: `${copy.name} AGAIN`.slice(0, 60) }),
      'A copy of it. The game keeps its own.',
    );
    close();
  }
  if (target.dataset.do === 'copyText') copyWords(el('wText').value);
  if (target.dataset.do === 'copySource') copyWords(asSource(doc));
  if (target.dataset.do === 'useText') fromText(el('wText').value);
  if (target.dataset.do === 'saveFile') {
    const url = URL.createObjectURL(new Blob([JSON.stringify(clean(doc), null, 1)], { type: 'application/json' })),
      a = Object.assign(document.createElement('a'), {
        href: url,
        download: `${doc.name.replace(/[^a-z0-9_-]+/gi, '-') || 'room'}.json`,
      });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
});
sheet.addEventListener('change', async ({ target }) => {
  if (target.id === 'wFile' && target.files[0]) fromText(await target.files[0].text());
});
function save() {
  const kept = keep(doc);
  if (typeof kept === 'string') return say(kept, true);
  doc.id = kept.id;
  before = text();
  const { errors } = validate(doc);
  say(
    errors.length ? `Kept. Not finished yet: ${errors[0]}` : 'Kept. It is under LEVELS, with the others.',
    !!errors.length,
  );
}

// ---------------------------------------------------------------- in and out
function show() {
  open = true;
  root.hidden = false;
  document.documentElement.classList.add('building');
  overlay.classList.add('hidden');
  game.state = 'editing';
  measure();
}
function hide() {
  open = false;
  root.hidden = true;
  document.documentElement.classList.remove('building');
}
function start() {
  if (open) return;
  const again = testing >= 0 && game.levelIndex === testing;
  if (!again) back = game.levelIndex;
  takePictures();
  readShelf();
  show();
  el('openEditor').textContent = 'EDIT';
  if (again && doc) return rebuild();
  const own = saved[back - LAB - 1];
  let draft = null;
  try {
    draft = clean(store.read(DRAFT));
  } catch {
    /* nothing was left open */
  }
  if (!shownDrawer) showDrawer('GROUND');
  take(
    own ? clean(own) : draft || starter(),
    own || !draft ? 'Pick something on the left and put it in the room.' : 'Where you left off. NEW starts another.',
  );
  choose(SELECT);
}
function play() {
  if (!doc.objects.some((o) => o.kind === 'spawn')) return say('It has no START yet.', true);
  hide();
  testing = LAB + 1 + saved.length;
  ROOMS[testing] = compile(doc);
  fresh(testing);
  el('openEditor').textContent = 'BACK TO THE EDITOR';
}
function leave() {
  hide();
  testing = -1;
  el('openEditor').textContent = 'EDIT';
  fresh(back < ROOMS.length ? back : 0);
}
const ACTS = {
  wPlay: play,
  wSave: save,
  wCheck: check,
  wUndo: undo,
  wRedo: redo,
  wOpen: showOpen,
  wShare: showShare,
  wLeave: leave,
  wFit: fit,
  wIn: () => zoom(1.25),
  wOut: () => zoom(0.8),
  wSelect: () => choose(SELECT),
  wErase: () => choose(ERASE),
  wNew: () => take(starter(), 'A new room. The last one is gone unless you saved it: UNDO will not bring it back.'),
};
for (const [id, act] of Object.entries(ACTS)) el(id).addEventListener('click', act);
el('wName').addEventListener('change', ({ target }) => {
  doc.name = target.value.trim().slice(0, 60) || 'UNTITLED ROOM';
  commit();
});
for (const { name } of DRAWERS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = name;
  b.setAttribute('role', 'tab');
  b.addEventListener('click', () => showDrawer(name));
  tabs.append(b);
}
el('openEditor').addEventListener('click', start);
addEventListener('resize', () => open && measure());
addEventListener('keydown', (e) => {
  if (!open) return;
  const typing = e.target.matches?.('input, textarea, select');
  if (e.key === 'Escape') {
    if (!sheet.hidden) return close();
    if (typing) return e.target.blur();
    if (tool !== SELECT) return choose(SELECT);
    picked = null;
    showPicked();
    return paint();
  }
  if (e.ctrlKey || e.metaKey) {
    const act = { z: e.shiftKey ? redo : undo, y: redo, s: save, d: another }[e.key.toLowerCase()];
    if (!act || (typing && e.key !== 's')) return;
    e.preventDefault();
    return act();
  }
  if (typing || !sheet.hidden) return;
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (step && picked) {
    moveThing(doc, picked, ...step);
    commit();
  } else if (step) {
    eye.x += (step[0] * 60) / eye.k;
    eye.y += (step[1] * 60) / eye.k;
    paint();
  } else if (e.key === 'Delete' || e.key === 'Backspace') away();
  else if (e.key === ' ') held = true;
  else if (e.key === '+' || e.key === '=') zoom(1.25);
  else if (e.key === '-') zoom(0.8);
  else if (e.key === '0') fit();
  else if (e.key === 'v') choose(SELECT);
  else if (e.key === 'e') choose(ERASE);
  else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => e.key === ' ' && (held = false));

readShelf();
export const editor = {
  start,
  play,
  leave,
  take,
  get eye() {
    return eye;
  },
  get doc() {
    return doc;
  },
  get open() {
    return open;
  },
};
