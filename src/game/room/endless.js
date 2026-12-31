// Endless: one corridor that keeps going right and up, with the dark coming up
// behind it. The way is made of chunks laid end to end in tile coordinates that
// never stop growing; the world only ever holds an 80 x 80 tile window of them,
// and slides back under the player whenever they near its edge.
import { blank, compile, placeObject, terrain } from '../../levels/format.js';
import { c } from '../core/canvas.js';
import { WORLD } from '../core/config.js';
import { clamp, lerp } from '../core/math.js';
import { rand } from '../core/rng.js';
import { die } from '../core/session.js';
import { game, p, world } from '../core/state.js';
import { view } from '../core/view.js';
import { viewport } from '../draw/draw-shapes.js';
import { rebuildGrid } from './collision.js';

export const ENDLESS = -1, // their places in game.levelIndex
  NIGHT = -2; // dark mode: the same endless way, seen by a failing light
const TILE = 20,
  SPAN = WORLD / TILE,
  HEADROOM = 16; // rows of open air in an ordinary stretch
const KEY = 'shadowduel_endless_v1';
const DARK = { start: 95, gain: 0.75, top: 178, climb: 0.55, grace: 4, leash: 780, near: 330, creep: 2.4 };
// Dark mode: how far he can see, in pixels.
const LIGHT = { start: 250, least: 54, most: 330, fade: 11, worse: 0.06, gold: 20 };

const bests = { open: { metres: 0, style: 0 }, night: { metres: 0, style: 0 } };
export const endlessBest = () => bests[world.endless.light ? 'night' : 'open'];
try {
  const kept = JSON.parse(localStorage.getItem(KEY)) || {};
  // The first version of this mode kept a single best.
  Object.assign(bests, Number.isFinite(kept.metres) ? { open: kept } : kept);
} catch {
  /* storage blocked */
}

const pick = (list) => list[Math.floor(rand() * list.length)];
const between = (a, b) => a + Math.floor(rand() * (b - a + 1));
// Who lives here, by how deep you are. Later entries replace earlier ones.
const GARRISON = [
  ['novice'],
  ['novice', 'novice', 'dog'],
  ['ninja', 'novice', 'dog', 'archer', 'thrower'],
  ['ninja', 'ninja', 'archer', 'assassin', 'dog', 'spearman', 'sickle'],
  ['ninja', 'jetninja', 'assassin', 'thrower', 'demon', 'bulwark', 'gunslinger'],
  ['samurai', 'assassin', 'jetninja', 'spearman', 'demon', 'berserker', 'sickle', 'gunslinger'],
  ['samurai', 'knight', 'assassin', 'berserker', 'demon', 'bulwark', 'unbroken', 'sickle', 'gunslinger', 'psion'],
];
export const depth = () => Math.floor((world.endless?.here ?? 0) / 3);
const garrison = (d) => GARRISON[Math.min(d, GARRISON.length - 1)];

// ---------------------------------------------------------------- laying the way
// A chunk: tile bounds, how far along the way it starts, and what is in it.
function layChunk(e) {
  const last = e.chunks[e.chunks.length - 1],
    n = last ? last.n + 1 : 0,
    d = Math.floor(n / 3);
  const up = n > 1 && last.type === 'right' && rand() < 0.42;
  const chunk = {
    n,
    night: !!e.light,
    type: up ? 'up' : 'right',
    x0: last ? last.x1 : 0,
    floor: last ? last.exit : 0,
    start: last ? last.start + last.length : 0,
    cells: [],
    things: [],
  };
  if (up) layShaft(chunk, d);
  else layCorridor(chunk, d);
  e.chunks.push(chunk);
}
// Corridors are drawn column by column: `floor` wanders as the ground rolls, climbs
// and drops, `clear` is how much air is left above it, and set pieces are cut into that.
function layCorridor(k, d) {
  const start = k.x0,
    end = k.x0 + (k.n ? between(30, 52) : 40),
    ground = [],
    roof = [];
  let floor = k.floor,
    clear = HEADROOM,
    c = start;
  const put = (kind, x, r, extra) => k.things.push({ kind, c: x, r, ...extra }),
    over = [],
    cell = (x, r, ch) => over.push([x, r, ch]);
  const flat = (w) => {
      for (let i = 0; i < w; i++, c++) {
        ground[c - start] = floor;
        roof[c - start] = floor - clear;
      }
    },
    pit = (w) => {
      for (let i = 0; i < w; i++, c++) {
        ground[c - start] = floor + 5;
        roof[c - start] = floor - clear;
        if (i % 2 === 0) put('mine', c, floor + 4);
      }
    },
    arc = (x, w) => {
      for (let i = 0; i <= 2; i++) put('gold', x + Math.round((i * (w - 1)) / 2), floor - (i === 1 ? 6 : 4));
    },
    slab = (x, r, w, deep, ch) => {
      for (let i = 0; i < w; i++) for (let q = 0; q < deep; q++) cell(x + i, r + q, ch);
    };
  const parts = {
    // --- the lie of the land
    hills(w = between(8, 16)) {
      // One-tile slopes, up or down as the mood takes it.
      const stop = c + w;
      let way = rand() < 0.6 ? -1 : 1;
      while (c < stop) {
        if (way < 0) {
          cell(c, floor - 1, '/');
          flat(1);
          floor--;
        } else {
          cell(c, floor, '\\');
          floor++;
          flat(1);
        }
        flat(between(1, 3));
        if (rand() < 0.3) way = -way;
      }
    },
    stairs() {
      for (let i = between(2, 4); i > 0; i--) {
        floor -= 2;
        flat(between(3, 5));
      }
    },
    drop() {
      floor += between(3, 6);
      clear += 4;
      flat(5);
    },
    tunnel() {
      clear = 5;
      for (let i = 0; i < 3; i++) put('gold', c + 3 + i * 3, floor - 2);
      flat(between(11, 15));
      clear = 13;
    },
    cavern() {
      // High roof, with decks to go over whoever is underneath.
      clear = 24;
      const w = between(16, 22);
      slab(c + 3, floor - 5, 5, 1, '=');
      slab(c + 9, floor - 9, 6, 1, '=');
      put('gold', c + 5, floor - 7);
      put('gold', c + 11, floor - 11);
      put('gold', c + 13, floor - 11);
      put(pick(garrison(d)), c + 11, floor - 1);
      flat(w);
      clear = HEADROOM;
    },
    ice() {
      const w = between(9, 14);
      slab(c, floor, w, 2, 'i');
      arc(c + 3, 5);
      flat(w);
    },
    // --- things to cross
    gap() {
      const w = between(4, Math.min(8, 5 + Math.floor(d / 2)));
      arc(c, w);
      pit(w);
    },
    step() {
      const w = between(3, 5);
      slab(c, floor - between(2, 3), w, 3, '#');
      flat(w);
    },
    bridge() {
      // Stones that fall away: three across, two of air between them.
      const stones = between(2, 4);
      for (let i = 0; i < stones; i++) slab(c + 2 + i * 5, floor - 1, 3, 1, 'c');
      pit(stones * 5 + 2);
    },
    ledges() {
      slab(c + 2, floor - 2, 4, 1, '=');
      slab(c + 8, floor - 4, 4, 1, '=');
      put('gold', c + 9, floor - 7);
      pit(14);
    },
    islands() {
      const n = between(2, 4),
        from = c;
      let x = c + between(2, 3),
        r = floor;
      for (let i = 0; i < n; i++) {
        const w = between(3, 5);
        r = clamp(r + between(-2, 1), floor - 4, floor);
        slab(x, r, w, 2, '#');
        if (i % 2 === 0) put('gold', x + 1, r - 3);
        x += w + between(2, 4);
      }
      pit(x - from);
    },
    pillars() {
      const n = between(2, 4),
        from = c;
      let x = c + 3;
      for (let i = 0; i < n; i++) {
        const r = floor + between(-2, 1);
        slab(x, r, 3, floor + 5 - r, '#');
        x += 3 + between(3, 4);
      }
      pit(x - from);
    },
    saw() {
      put('saw', c + 1, floor - 1, { toC: c + 1, toR: floor - 10 });
      flat(3);
    },
    // --- company
    foe() {
      put(pick(garrison(d)), c + 2, floor - 1);
      flat(4);
    },
    pair() {
      put(pick(garrison(d)), c + 1, floor - 1);
      put(pick(garrison(Math.max(0, d - 1))), c + 6, floor - 1);
      flat(8);
    },
    bats() {
      put('bat', c + 1, floor - 9);
      if (d > 3) put('bat', c + 4, floor - 10);
      flat(3);
    },
    gift() {
      put(pick(['dual', 'shield', 'stealth', 'slow', 'portal']), c + 1, floor - 1);
      flat(3);
    },
    gold() {
      arc(c, 5);
      flat(6);
    },
  };
  if (!k.n) flat(end - start);
  else {
    const menu = ['gap', 'step', 'foe', 'foe', 'gold', 'hills', 'hills', 'stairs'];
    if (d >= 1) menu.push('bridge', 'ledges', 'foe', 'bats', 'pillars', 'cavern', 'tunnel', 'drop');
    if (d >= 2) menu.push('saw', 'gap', 'pair', 'ice', 'islands');
    if (d >= 4) menu.push('saw', 'pair', 'pair', 'bridge', 'pillars');
    if (k.night) menu.push('gold', 'gold', 'gold');
    let before = k.n % 4 === 3 ? 'gift' : '';
    flat(4);
    if (before) parts.gift();
    while (c < end - 8) {
      // Between set pieces: a breather to land on, and a roof that comes and goes.
      const name = pick(menu.filter((q) => q !== before));
      parts[name]();
      before = name;
      clear = clamp(clear + between(-2, 2), 13, 19);
      if (k.night && rand() < 0.5) put('gold', c + 1, floor - 2);
      flat(Math.max(4, 7 - Math.floor(d / 2)));
    }
    flat(4);
  }
  k.x1 = k.x0 + ground.length;
  k.exit = floor;
  k.top = Math.min(...roof);
  k.low = Math.max(...ground);
  k.length = ground.length * TILE;
  ground.forEach((low, i) => {
    for (let r = roof[i]; r < low; r++) k.cells.push([k.x0 + i, r, '.']);
  });
  k.cells.push(...over);
}
function layShaft(k, d) {
  const wide = between(14, 19),
    flights = between(4, 7);
  k.x1 = k.x0 + wide;
  // Ledges alternate sides and always finish on the right, at the way out.
  let r = k.floor;
  for (let i = 1; i <= flights; i++) {
    const right = (flights - i) % 2 === 0,
      w = Math.ceil(wide / 2) + between(0, 2),
      from = right ? k.x1 - w : k.x0;
    r -= between(4, 5);
    for (let c = from; c < from + w; c++) k.cells.push([c, r - 1, '=']);
    const middle = from + Math.floor(w / 2);
    if (i > 1 && i < flights && rand() < 0.3 + d * 0.06)
      k.things.push({ kind: pick(garrison(Math.max(0, d - 1)).filter((q) => q !== 'demon')), c: middle, r: r - 2 });
    else k.things.push({ kind: 'gold', c: middle, r: r - 3 });
  }
  k.exit = r;
  k.top = r - HEADROOM;
  k.low = k.floor + 6;
  k.length = (k.floor - r) * TILE;
  if (d >= 2) k.things.push({ kind: 'bat', c: k.x0 + 8, r: r + 4 });
}

// ---------------------------------------------------------------- the window
export function makeEndless(night = false) {
  const room = compile(blank('ENDLESS'));
  Object.assign(room, {
    mission: { kind: 'endless' },
    tip: night
      ? 'Your light is failing. Gold feeds it. Keep moving.'
      : 'Keep going: right, and up. The dark never stops, and it gets closer and faster.',
    playfield: { x: 0, y: 0, width: WORLD, height: WORLD },
    w: WORLD,
    h: WORLD,
    exit: { x: -900, y: -900 },
    mainGold: null,
    endless: {
      chunks: [],
      ox: -14,
      oy: -45,
      here: 0,
      along: 0,
      far: 0,
      front: -DARK.leash / 2,
      time: 0,
      record: false,
      light: night ? LIGHT.start : 0,
    },
  });
  const e = room.endless;
  while (e.chunks.length < 7) layChunk(e);
  room.spawn = { x: (3 - e.ox) * TILE, y: -e.oy * TILE - 11 };
  build(room);
  settle(room);
  return room;
}
function build(room) {
  const e = room.endless,
    tiles = Array.from({ length: SPAN }, () => Array(SPAN).fill('#'));
  const set = (c, r, ch) => {
    const x = c - e.ox,
      y = r - e.oy;
    if (x >= 0 && y >= 0 && x < SPAN && y < SPAN) tiles[y][x] = ch;
  };
  for (const k of e.chunks)
    if (k.type === 'up') for (let c = k.x0; c < k.x1; c++) for (let r = k.top; r < k.floor; r++) set(c, r, '.');
  for (const k of e.chunks) for (const [c, r, ch] of k.cells) set(c, r, ch);
  Object.assign(room, terrain(tiles));
}
// Creatures and gold appear once their spot is inside the window, well out of sight.
function settle(room) {
  const e = room.endless;
  for (const k of e.chunks)
    k.things = k.things.filter((o) => {
      const at = (c) => c - e.ox - 20, // the room builder counts columns from the classic board
        r = o.r - e.oy;
      if (o.c - e.ox < 2 || o.c - e.ox > SPAN - 3 || r < 2 || r > SPAN - 3) return true;
      placeObject(room, { ...o, c: at(o.c), r, toC: at(o.toC ?? o.c), toR: (o.toR ?? o.r) - e.oy }, room.mission);
      return false;
    });
}
const PAIRS = [
  ['x', 'y'],
  ['px', 'py'],
  ['oldX', 'oldY'],
  ['previousX', 'previousY'],
  ['homeX', 'homeY'],
];
function nudge(o, dx, dy) {
  if (!o || typeof o !== 'object') return;
  for (const [a, b] of PAIRS) {
    if (typeof o[a] === 'number') o[a] -= dx;
    if (typeof o[b] === 'number') o[b] -= dy;
  }
}
const FIXED = new Set([
  'solids',
  'oneways',
  'crumbles',
  'springs',
  'movers',
  'edges',
  'grid',
  'nav',
  'strikes',
  'defences',
]);
function slide(cols, rows) {
  const e = world.endless,
    dx = cols * TILE,
    dy = rows * TILE;
  e.ox += cols;
  e.oy += rows;
  for (const [key, list] of Object.entries(world)) {
    if (!Array.isArray(list) || FIXED.has(key)) continue;
    for (const o of list) {
      nudge(o, dx, dy);
      for (const part of ['a', 'b', 'base', 'lastSeen', 'search', 'thrownSword', 'throwAim']) nudge(o?.[part], dx, dy);
      if (o && 'climbTarget' in o) Object.assign(o, { climbTarget: null, path: null, pathT: 0 });
      if (o && 'grabY' in o) o.grabY -= dy;
    }
  }
  nudge(p, dx, dy);
  nudge(world.alert, dx, dy);
  p.fallApexY -= dy;
  p.groundObject = p.dropSource = p.ropeCast = null;
  if (p.rope) for (const q of [p.rope, ...p.rope.pivots]) nudge(q, dx, dy);
  if (p.chain) {
    for (const q of p.chain.nodes) nudge(q, dx, dy);
    nudge(p.chain.stuckAt, dx, dy);
  }
  for (const q of [...game.particles, ...game.marks]) nudge(q, dx, dy);
  game.cameraX -= dx;
  game.cameraY -= dy;
  build(world);
  rebuildGrid();
}

// ---------------------------------------------------------------- the dark
const inside = (k, c, r) => c >= k.x0 && c < k.x1 && r >= k.top && r < k.low + 1;
// Distance along the way of a point in the window, or null if it is off it.
function progress(x, y) {
  const e = world.endless,
    c = x / TILE + e.ox,
    r = y / TILE + e.oy,
    k = e.chunks.findLast((q) => inside(q, c, r));
  if (!k) return null;
  return { k, s: k.start + clamp(k.type === 'up' ? (k.floor - r) * TILE : (c - k.x0) * TILE, 0, k.length) };
}
// The dark as rectangles in the window: everything left of it, and below it in a shaft.
export function darkness() {
  const e = world.endless,
    k = e.chunks.findLast((q) => q.start <= e.front) || e.chunks[0],
    into = e.front - k.start;
  return k.type === 'up'
    ? { x: (k.x0 - e.ox) * TILE, y: (k.floor - e.oy) * TILE - into }
    : { x: (k.x0 - e.ox) * TILE + into, y: Infinity };
}
export const metres = (s) => Math.max(0, Math.floor(s / TILE));

export function updateEndless(dt) {
  const e = world.endless;
  if (!e || p.dead) return;
  e.time += dt;
  world.portals = world.portals.map((g) => (g && (g.x < -40 || g.y > WORLD + 40) ? null : g));
  const now = progress(p.x, p.y);
  if (now) {
    e.along = now.s;
    e.far = Math.max(e.far, now.s);
    e.here = Math.max(e.here, now.k.n);
  }
  while (e.chunks[e.chunks.length - 1].n < e.here + 6) layChunk(e);
  if (e.light) e.light = Math.max(LIGHT.least, e.light - (LIGHT.fade + LIGHT.worse * e.time) * dt);
  // It starts slow, gathers pace and eases in shafts. However fast you are it is never
  // far off, and the longer you last the closer it hangs.
  if (e.time > DARK.grace) {
    const k = e.chunks.findLast((q) => q.start <= e.front) || e.chunks[0],
      speed =
        Math.min(DARK.top, DARK.start + DARK.gain * e.time) * (k.type === 'up' ? DARK.climb : 1) * (e.light ? 0.8 : 1);
    e.front += speed * dt;
  }
  e.front = Math.max(e.front, e.far - Math.max(DARK.near, DARK.leash - DARK.creep * e.time));
  const gone = darkness(),
    swallowed = (o) => o.x < gone.x - 14 || o.y > gone.y + 14;
  for (const list of [world.ninjas, world.dogs, world.bats, world.demons, world.saws])
    for (const o of list) if (o.alive && o !== p.batCarrier && swallowed(o)) o.alive = false;
  if (p.x < gone.x - 4 || p.y > gone.y + 4) die('the dark', true);
  // Slide the window while the player still has a full screen of room ahead.
  const cols = p.x > 1040 ? Math.floor((p.x - 460) / TILE) : 0,
    rows = p.y < 660 ? Math.floor((p.y - 1040) / TILE) : p.y > 1140 ? Math.floor((p.y - 900) / TILE) : 0;
  if (cols || rows) {
    slide(cols, rows);
    e.chunks = e.chunks.filter((k) => k.n >= e.here - 4);
    for (const key of ['ninjas', 'dogs', 'bats', 'demons', 'saws', 'mines', 'gold', 'crates', 'bodies'])
      world[key] = world[key].filter((o) => o.x > -60 && o.y < WORLD + 60 && (o.alive !== false || o.thrownSword));
  }
  settle(world);
}
// Called as the player dies.
export function finishEndless() {
  const e = world.endless;
  if (!e) return;
  const got = { metres: metres(e.far), style: world.style.points };
  if (game.replaying) return;
  const best = endlessBest();
  e.record = got.metres > best.metres;
  best.metres = Math.max(got.metres, best.metres);
  best.style = Math.max(got.style, best.style);
  try {
    localStorage.setItem(KEY, JSON.stringify(bests));
  } catch {
    /* storage blocked */
  }
}

// ---------------------------------------------------------------- drawing
export function drawDark() {
  if (!world.endless) return;
  const { x, y } = darkness(),
    t = game.sceneTime;
  c.save();
  c.fillStyle = '#17141c';
  // A ragged edge whose shape is fixed and only drifts, slowly, one way along itself.
  const lick = (q) => Math.sin((q + t * 16) * 0.045) * 9 + Math.sin((q + t * 16) * 0.11) * 6;
  for (const [reach, alpha] of [
    [34, 0.22],
    [16, 0.45],
    [0, 1],
  ]) {
    c.globalAlpha = alpha;
    c.beginPath();
    c.moveTo(-50, -50);
    for (let q = -50; q <= WORLD + 50; q += 14) c.lineTo(x + reach + lick(q + reach), q);
    c.lineTo(-50, WORLD + 50);
    c.fill();
    if (y < WORLD + 60) {
      c.beginPath();
      c.moveTo(-50, WORLD + 50);
      for (let q = -50; q <= WORLD + 50; q += 14) c.lineTo(q, y - reach - lick(q + reach));
      c.lineTo(WORLD + 50, WORLD + 50);
      c.fill();
    }
  }
  c.restore();
}

// ---------------------------------------------------------------- dark mode
export const lightLeft = () => (world.endless.light - LIGHT.least) / (LIGHT.most - LIGHT.least);
// Every piece of gold is a little more to see by.
export function feedLight() {
  const e = world.endless;
  if (e?.light) e.light = Math.min(LIGHT.most, e.light + LIGHT.gold);
}
// `lamps` are things that shine through the dark on their own.
export function drawNight() {
  const e = world.endless;
  if (!e?.light) return;
  const field = viewport(),
    flicker = 1 + Math.sin(game.sceneTime * 9) * 0.012 + Math.sin(game.sceneTime * 23) * 0.008,
    // The lamp swells to a new size rather than jumping to it.
    seen = (e.shown = lerp(e.shown ?? e.light, e.light, 0.12)) * flicker,
    x = p.x,
    y = p.y - 6,
    shade = c.createRadialGradient(x, y, seen * 0.45, x, y, seen);
  shade.addColorStop(0, 'rgba(14,12,18,0)');
  shade.addColorStop(0.6, 'rgba(14,12,18,.55)');
  shade.addColorStop(1, 'rgba(14,12,18,.985)');
  c.save();
  c.fillStyle = shade;
  c.fillRect(field.x - 20, field.y - 20, field.width + 40, field.height + view.pad + 40);
  // Out in the black: a glimmer of gold to steer by, and eyes.
  const beyond = (o) => Math.hypot(o.x - x, o.y - y) > seen * 0.7;
  c.fillStyle = '#ffd76a';
  for (const g of world.gold) {
    if (g.got || !beyond(g)) continue;
    c.globalAlpha = 0.6 + 0.3 * Math.sin(game.sceneTime * 4 + g.x * 0.05);
    c.fillRect(g.x - 2.5, g.y - 2.5, 5, 5);
  }
  c.fillStyle = '#ffffff';
  for (const o of [...world.ninjas, ...world.dogs, ...world.bats, ...world.demons]) {
    if (!o.alive || !beyond(o)) continue;
    c.globalAlpha = 0.75;
    const eye = o.y - (world.ninjas.includes(o) ? 10 : 4);
    c.fillRect(o.x + (o.face || 1) * 3 - 3, eye, 2, 2);
    c.fillRect(o.x + (o.face || 1) * 3 + 1, eye, 2, 2);
  }
  c.restore();
}
