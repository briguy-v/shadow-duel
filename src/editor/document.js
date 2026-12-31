import { Brush, SETS } from '../engine/maps/index.js';
import { COLS, OFFSET, ROWS, SIZE, blank, isPerson, kinds, parseTiles, setCell } from '../levels/format.js';
import { FORM_FIELDS, itemOf } from './catalog.js';

// What can be done to a room, without a screen. A room here is a document (see engine/maps), and
// every function that changes one returns true if it did, or a sentence saying why not.
export const MOST = { cols: 260, rows: 130, things: 1500 };
const tidy = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  half = (v) => Math.round(v * 2) / 2,
  number = (v, otherwise = 0) => (Number.isFinite(Number(v)) ? Number(v) : otherwise);

export const sizeOf = (doc) => ({ cols: doc.tiles[0].length, rows: doc.tiles.length });
export function starter(name = 'UNTITLED ROOM', cols = 60, rows = ROWS) {
  const doc = Object.assign(blank(name, cols, rows), {
      forms: [],
      decor: [],
      mission: { kind: 'keys' },
      initialTime: 150,
    }),
    f = rows - 3;
  doc.objects.push(
    { kind: 'spawn', c: 4, r: f },
    { kind: 'exit', c: cols - 5, r: f },
    { kind: 'star', c: cols >> 1, r: f - 6 },
  );
  return doc;
}
// Anything from outside: a file, a paste, something saved long ago. Keeps what makes sense.
export function clean(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tiles)) throw Error('that is not a room');
  const cols = clamp(raw.tiles[0]?.length || COLS, COLS, MOST.cols),
    rows = clamp(raw.tiles.length, ROWS, MOST.rows),
    tiles = parseTiles({ tiles: raw.tiles.slice(0, rows).map((row) => String(row).slice(0, cols)) }),
    text = (v, most) => String(v ?? '').replace(/[<>]/g, '').slice(0, most), // prettier-ignore
    inRoom = (q) => clamp(Math.floor(number(q.c, -1)), 0, cols - 1) === Math.floor(number(q.c, -1)),
    objects = [];
  for (const o of (raw.objects || []).slice(0, MOST.things)) {
    if (!Object.hasOwn(kinds, o?.kind) || !inRoom(o)) continue;
    const q = { kind: o.kind, c: Math.floor(o.c), r: clamp(Math.floor(number(o.r)), 0, rows - 1) };
    if (o.toC !== undefined)
      Object.assign(q, { toC: Math.floor(number(o.toC, q.c)), toR: Math.floor(number(o.toR, q.r)) });
    if (o.size) q.size = clamp(number(o.size, 5), 1, 40);
    if (o.rate) q.rate = clamp(number(o.rate, 5), 1.8, 15);
    if (o.key && isPerson(o.kind)) q.key = true;
    objects.push(q);
  }
  // A room of the game says who carries the keys by number, and where the star is in units.
  if (raw.quest) {
    const folk = objects.filter((o) => isPerson(o.kind)),
      cell = (x, y) => ({ c: Math.floor((x - OFFSET) / SIZE), r: Math.floor(y / SIZE) });
    for (const [kind, x, y] of raw.quest.add || []) {
      const extra = { kind, ...cell(x, y) };
      objects.push(extra);
      folk.push(extra);
    }
    for (const i of raw.quest.keys || []) if (folk[i]) folk[i].key = true;
    if (raw.quest.star && !objects.some((o) => o.kind === 'star'))
      objects.push({ kind: 'star', ...cell(...raw.quest.star) });
  }
  const forms = (raw.forms || [])
    .filter(([kind, ...n]) => FORM_FIELDS[kind] && n.length >= FORM_FIELDS[kind].length - 1 && n.every(Number.isFinite))
    .slice(0, 400)
    .map((f) => f.map((v) => (typeof v === 'number' ? tidy(v) : v)));
  const decor = (raw.decor || [])
    .filter(([kind, ...n]) => /^[a-z]+$/.test(kind) && n.slice(0, 4).every(Number.isFinite))
    .slice(0, 800)
    .map(([kind, c, r, w = 1, h = 1, more]) => [kind, c, r, w, h, ...(more === undefined ? [] : [text(more, 40)])]);
  return {
    version: 2,
    id: typeof raw.id === 'string' ? raw.id.slice(0, 60) : null,
    name: text(raw.name || 'UNTITLED ROOM', 60),
    tiles: tiles.map((row) => row.join('')),
    objects,
    forms,
    decor,
    mission: raw.mission?.kind ? structuredClone(raw.mission) : { kind: 'keys' },
    initialTime: clamp(number(raw.initialTime, 150), 20, 900),
    ...(raw.startingWeapon && { startingWeapon: text(raw.startingWeapon, 12) }),
    tip: text(raw.tip, 160),
    theme: raw.theme ? text(raw.theme, 20) : null,
    who: raw.who ? text(raw.who, 20) : null,
    ropes: !!raw.ropes,
    rival: !!raw.rival,
    updated: Date.now(),
  };
}

// ---------------------------------------------------------------- things
// One thing in a room, whichever list it is in: { list: 'objects' | 'forms' | 'decor', at }.
export const thing = (doc, { list, at }) => doc[list]?.[at];
export function remove(doc, { list, at }) {
  if (!doc[list][at]) return false;
  doc[list].splice(at, 1);
  return true;
}
export function moveThing(doc, { list, at }, dc, dr) {
  const q = thing(doc, { list, at });
  if (list === 'objects') {
    q.c += dc;
    q.r += dr;
    if (q.toC !== undefined) Object.assign(q, { toC: q.toC + dc, toR: q.toR + dr });
  } else if (list === 'decor') {
    q[1] = tidy(q[1] + dc);
    q[2] = tidy(q[2] + dr);
  } else FORM_FIELDS[q[0]].forEach(({ at: way }, i) => way && (q[i + 1] = tidy(q[i + 1] + (way === 'c' ? dc : dr))));
}
// The box round something, in tiles.
export function boxOf(doc, what) {
  const q = thing(doc, what);
  if (what.list === 'decor') return { c: q[1], r: q[2], w: q[3], h: q[4] };
  if (what.list === 'objects') {
    const c = Math.min(q.c, q.toC ?? q.c),
      r = Math.min(q.r, q.toR ?? q.r);
    return { c, r, w: Math.abs((q.toC ?? q.c) - q.c) + 1, h: Math.abs((q.toR ?? q.r) - q.r) + 1 };
  }
  const [kind, a, b, x, y, z] = q;
  if (kind === 'disc') return { c: a - x, r: b - x, w: x * 2, h: x * 2 };
  if (kind === 'rail') {
    const top = Math.min(b, y, (b + y) / 2 + (z ?? 2)),
      low = Math.max(b, y, (b + y) / 2 + (z ?? 2));
    return { c: a, r: top - 0.5, w: x - a, h: low - top + 1 };
  }
  if (kind === 'ramp') return { c: a, r: Math.min(b, y), w: x - a, h: z - Math.min(b, y) };
  if (kind === 'beam') return { c: a, r: Math.min(b, y), w: x - a, h: Math.abs(y - b) + (z ?? 1) };
  if (kind === 'bowl') return { c: a, r: b, w: x, h: z - b };
  if (kind === 'arch') return { c: a, r: z, w: x, h: b - z };
  return { c: a, r: b - y, w: x, h: Math.max(1, (kind === 'hill' ? z : q[6]) - b + y) };
}
// What is under the pointer, the smallest and nearest first: people and things, then curves, then scenery.
export function under(doc, c, r) {
  const inside = ({ c: x, r: y, w, h }, pad = 0) =>
      c >= x - pad && c <= x + w + pad && r >= y - pad && r <= y + h + pad,
    pick = (list, pad, far) =>
      doc[list]
        .map((q, at) => ({ list, at }))
        .filter((q) => inside(boxOf(doc, q), pad))
        .map((q) => ({ ...q, far: far(q) }))
        .sort((a, b) => a.far - b.far || b.at - a.at)[0];
  const near = (q) => {
      const o = thing(doc, q),
        ends = [[o.c, o.r], ...(o.toC === undefined ? [] : [[o.toC, o.toR]])];
      return Math.min(...ends.map(([x, y]) => Math.hypot(x + 0.5 - c, y + 0.5 - r)));
    },
    area = (q) => {
      const b = boxOf(doc, q);
      return b.w * b.h;
    },
    first = pick('objects', 0.4, near);
  const found = (first && first.far < 1.6 && first) || pick('forms', 0, area) || first || pick('decor', 0, area);
  return found ? { list: found.list, at: found.at } : null;
}

// ---------------------------------------------------------------- putting things in
export function paintBox(doc, a, b, ch) {
  const tiles = parseTiles(doc),
    { cols, rows } = sizeOf(doc);
  for (let r = Math.max(1, Math.min(a.r, b.r)); r <= Math.min(rows - 3, Math.max(a.r, b.r)); r++)
    for (let c = Math.max(1, Math.min(a.c, b.c)); c <= Math.min(cols - 2, Math.max(a.c, b.c)); c++)
      setCell(tiles, c, r, ch);
  doc.tiles = tiles.map((row) => row.join(''));
  return true;
}
// A ramp of tiles follows the drag, and is filled in underneath.
export function paintRamp(doc, a, b, ch) {
  const tiles = parseTiles(doc),
    { rows } = sizeOf(doc),
    left = Math.min(a.c, b.c),
    long = Math.abs(a.c - b.c),
    foot = Math.min(rows - 3, Math.max(a.r, b.r));
  for (let i = 0; i <= long; i++) {
    const r = foot - (ch === '/' ? i : long - i);
    if (r < 1) continue;
    setCell(tiles, left + i, r, ch);
    for (let y = r + 1; y <= foot; y++) setCell(tiles, left + i, y, '#');
  }
  doc.tiles = tiles.map((row) => row.join(''));
  return true;
}
const brushOf = (doc) => {
  const { cols, rows } = sizeOf(doc),
    g = new Brush(cols, rows);
  Object.assign(g, { t: parseTiles(doc), forms: doc.forms, tracks: [], decor: [] });
  return g;
};
// Down to the first thing he can stand on.
export function floorBelow(doc, c, r) {
  const g = brushOf(doc);
  while (r < g.rows - 3 && !g.holds(c, r)) r++;
  return r;
}
export function putObject(doc, item, a, b = a) {
  let { c, r } = a;
  if (doc.objects.length >= MOST.things) return 'That is as many things as a room can hold.';
  if (doc.tiles[r]?.[c] !== '.') return 'There is ground there. Clear it first.';
  if (item.stands) r = floorBelow(doc, c, r);
  const there = doc.objects.find((o) => o.toC === undefined && o.c === c && o.r === r);
  if (there && there.kind !== item.id && itemOf(there.kind)?.only)
    return `The ${itemOf(there.kind).name} is there. Move it first.`;
  if (item.only) doc.objects = doc.objects.filter((o) => o.kind !== item.id);
  doc.objects = doc.objects.filter((o) => o.toC !== undefined || o.c !== c || o.r !== r);
  const o = { kind: item.id, c, r };
  if (item.type === 'track') {
    const same = a.c === b.c && a.r === b.r;
    Object.assign(o, { toC: same ? c + 6 : b.c, toR: same ? r + (item.id === 'rope' ? 8 : 0) : b.r });
    if (same && item.id === 'rope') o.toC = c;
  }
  if (item.size) o.size = item.size[1];
  if (item.rate) o.rate = item.rate[1];
  doc.objects.push(o);
  return true;
}
// From one corner of the drag to the other, in halves of a tile.
export function putForm(doc, item, a, b) {
  const left = half(Math.min(a.c, b.c)),
    right = half(Math.max(a.c, b.c, left + 3)),
    top = half(Math.min(a.r, b.r)),
    low = half(Math.max(a.r, b.r, top + 1)),
    w = right - left,
    h = low - top,
    [from, to] = a.c <= b.c ? [half(a.r), half(b.r)] : [half(b.r), half(a.r)];
  const made = {
    ramp: () => [left, from === to ? low : from, right, from === to ? top : to, low],
    hill: () => [left, low, w, h, low],
    wave: () => [left, low, w, h, Math.max(2, Math.round(w / 8)), low],
    bowl: () => [left, top, w, Math.min(h, w / 2), low + 1],
    pipe: () => [left, low, w, h, b.c >= a.c ? 1 : -1, low],
    arch: () => [left, low, w, Math.max(1, h - 1), top],
    disc: () => [
      half(a.c),
      half(a.r),
      Math.max(1.5, half(Math.hypot(b.c - a.c, b.r - a.r))),
      ...(item.turn ? [item.turn] : []),
    ],
    beam: () => [left, from, right, to, 1],
    rail: () => [left, from, right, to, Math.min(2, w * 0.09)],
  }[item.id]();
  doc.forms.push([item.id, ...made]);
  return true;
}
export function putDecor(doc, item, a, b) {
  const dragged = Math.abs(b.c - a.c) > 1 || Math.abs(b.r - a.r) > 1,
    w = dragged ? Math.max(0.5, half(Math.abs(b.c - a.c))) : item.w,
    h = dragged ? Math.max(0.5, half(Math.abs(b.r - a.r))) : item.h,
    c = dragged ? half(Math.min(a.c, b.c)) : half(a.c - w / 2),
    r = dragged ? half(Math.min(a.r, b.r)) : half(a.r - h / 2);
  doc.decor.push([item.id, c, r, w, h, ...(item.more ? [item.more] : [])]);
  return true;
}
// How wide a set piece is, and how much of it is left of the point it is built from.
export function measureSet(id) {
  const g = new Brush(200, 90),
    { w, off = 0 } = SETS[id](g, 60, g.floor);
  return { w, off };
}
export function putSet(doc, id, c, r) {
  const g = brushOf(doc),
    { w, off } = measureSet(id),
    left = Math.round(c - w / 2);
  if (left < 1 || left + w > g.cols - 1) return `It is ${w} wide, and does not fit there.`;
  g.forms = [];
  SETS[id](g, left + off, r);
  g.frame();
  doc.tiles = g.t.map((row) => row.join(''));
  doc.forms.push(...g.forms);
  doc.decor.push(...g.decor);
  for (const [kind, c0, r0, toC, toR, size] of g.tracks)
    doc.objects.push({ kind, c: c0, r: r0, toC, toR, ...(size && { size }) });
  // Things on the map by letter, that a piece put there itself: gold rings, mines.
  const letters = { g: 'ring', x: 'mine' };
  doc.tiles = doc.tiles.map((row, y) =>
    [...row].map((ch, x) => (letters[ch] ? (doc.objects.push({ kind: letters[ch], c: x, r: y }), '.') : ch)).join(''),
  );
  // Whatever was standing where it went is stood on top.
  for (const o of doc.objects) while (o.r > 1 && doc.tiles[o.r]?.[o.c] !== '.') o.r--;
  return true;
}
// Bigger or smaller. The floor stays the floor: rows come and go at the top, columns on the right.
export function resize(doc, cols, rows) {
  cols = clamp(Math.round(number(cols, COLS)), COLS, MOST.cols);
  rows = clamp(Math.round(number(rows, ROWS)), ROWS, MOST.rows);
  const was = sizeOf(doc),
    down = rows - was.rows;
  if (cols === was.cols && !down) return false;
  const old = parseTiles(doc),
    next = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => {
        const y = r - down;
        return c > 0 && c < was.cols - 1 && y > 0 && y < was.rows - 2 ? old[y][c] : '.';
      }),
    );
  doc.tiles = next.map((row) => row.join(''));
  doc.tiles = parseTiles(doc).map((row) => row.join(''));
  for (const list of ['objects', 'forms', 'decor']) doc[list].forEach((_, at) => moveThing(doc, { list, at }, 0, down));
  for (const q of [doc.mission.switch, doc.mission.gate]) if (q) q.r += down;
  const fits = (what) => {
    const b = boxOf(doc, what);
    return b.c + b.w > 0 && b.c < cols - 1 && b.r + b.h > 0 && b.r < rows;
  };
  for (const list of ['objects', 'forms', 'decor']) doc[list] = doc[list].filter((_, at) => fits({ list, at }));
  for (const o of doc.objects) {
    if (o.r < 1) o.r = 1;
    if (o.toR < 1) o.toR = 1;
    if (o.toC > cols - 2) o.toC = cols - 2;
  }
  return true;
}
// What an object can have set on it: [field, name, value, least, most, step], or a yes or no.
export function settingsOf(doc, what) {
  const q = thing(doc, what);
  if (!q) return [];
  if (what.list === 'forms')
    return FORM_FIELDS[q[0]].map(({ name }, i) => ({
      i: i + 1,
      name,
      value: q[i + 1] ?? 0,
      step: q[0] === 'disc' && i === 3 ? 0.1 : 0.5,
    }));
  if (what.list === 'decor')
    return [
      ...['LEFT', 'TOP', 'WIDTH', 'HEIGHT'].map((name, i) => ({ i: i + 1, name, value: q[i + 1], step: 0.5 })),
      ...(typeof q[5] === 'string'
        ? [{ i: 5, name: q[5][0] === '#' ? 'COLOUR' : 'WORDS', value: q[5], text: true }]
        : []),
    ];
  const item = itemOf(q.kind),
    out = [];
  for (const field of ['size', 'rate'])
    if (item?.[field])
      out.push({
        i: field,
        name: item[field][0],
        value: q[field] ?? item[field][1],
        least: item[field][2],
        most: item[field][3],
        step: 1,
      });
  if (isPerson(q.kind)) out.push({ i: 'key', name: 'CARRIES A KEY', value: !!q.key, flag: true });
  return out;
}
export function setSetting(doc, what, i, value) {
  const q = thing(doc, what);
  if (what.list === 'objects' && i === 'key') {
    if (value) q.key = true;
    else delete q.key;
  } else q[i] = typeof value === 'string' ? value : number(value, q[i]);
}
