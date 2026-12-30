/* Room format. A room is a text map, 40x53 or larger, plus a few settings:
 *
 *   export default {name, time, mission:{kind}, weapon?, who?, tip?, map:`...`, tracks?:[[kind,c,r,toC,toR,size?]], forms?}
 *
 * Terrain    #  stone      i  ice (no wall-jumps)   =  one-way ledge   c  crumbling ledge
 *            /  \  ramps   ( )  curved ramps        s  spring          1 2  key doors
 * People     @  start      >  exit                  P  prisoner        C  key courier
 * Goals      $  relic      *  gold                  o  arrow target    k  vault key
 * Crates     D  dual blades   J  double jump   H  shield   Q  stealth   N  chain   B  bow
 *            y  shotgun, m  tommy gun: the cowboy's, anyone else gets a shield
 * Enemies    r  novice     n  ninja      A  assassin
 *            a  archer    j  jetpack   S  samurai   K  knight   O  cyclops
 *            L  spearman  Z  berserker  G  tower shield  h  star thrower
 *            Y  chain and scythe   M  gunslinger   V  star psychic
 * The six      w ninja, u cowboy, q chain scythe, l star psychic E elf, f boxer, z druid: somebody else's hero
 * To ride       3 horse, 4 stag, 5 small dragon
 *            U  the Unbroken: cannot be killed, so never needed for a key
 *            d  dog        b  bat       v  dervish   T  turret    R  rocket   F  dojo
 * Hazards    x  mine       X  crusher
 * Boss       W  where the boss named in mission.boss begins
 * Pieces     g  ring for the hook   e  boulder   %  cracked wall that a boulder breaks
 *
 * Eyes, saws, blades and moving platforms need an end point, so they live in `tracks`,
 * and so do wheels, seesaws, trolleys, pulls, hanging ropes and rising wind and tall grass (see pieces.js). Smooth ground is in
 * `forms` (see forms.js).
 * The level editor stores the same rooms as {tiles, objects}; compile() reads that form. */
import {
  makeBat,
  makeBlade,
  makeCrusher,
  makeCyclops,
  makeDervish,
  makeDog,
  makeDojo,
  makeEye,
  makeHero,
  makeNinja,
  makeRocket,
  makeSaw,
  makeTurret,
} from '../actors.js';

import { addForms } from './forms.js';
import { placeContraption } from './pieces.js';

export const SIZE = 20,
  COLS = 40,
  ROWS = 53,
  OFFSET = 400;
const EMPTY = '.',
  TERRAIN = '#i/\\()=cs12%',
  BLOCKS = '#i12%',
  SOLID = new Set('#i/\\()12%');
const GLYPHS = {
  '@': 'spawn',
  '>': 'exit',
  P: 'prisoner',
  C: 'courier',
  $: 'goldmain',
  '*': 'gold',
  o: 'bowTarget',
  k: 'vaultKey',
  D: 'dual',
  J: 'doublejump',
  H: 'shield',
  Q: 'stealth',
  N: 'chain',
  t: 'slow',
  p: 'portal',
  B: 'bow',
  y: 'shotgun',
  m: 'tommy',
  r: 'novice',
  n: 'ninja',
  A: 'assassin',
  a: 'archer',
  j: 'jetninja',
  S: 'samurai',
  K: 'knight',
  L: 'spearman',
  Z: 'berserker',
  G: 'bulwark',
  h: 'thrower',
  Y: 'sickle',
  M: 'gunslinger',
  V: 'psion',
  U: 'unbroken',
  O: 'king',
  d: 'dog',
  b: 'bat',
  v: 'demon',
  T: 'turret',
  R: 'rocket',
  F: 'dojo',
  x: 'mine',
  X: 'crusher',
  g: 'ring',
  e: 'boulder',
  W: 'bossAt',
  3: 'horse',
  4: 'stag',
  5: 'dragon',
  z: 'heroDruid',
  w: 'heroShadow',
  u: 'heroGunslinger',
  q: 'heroSickle',
  l: 'heroPsion',
  E: 'heroElf',
  f: 'heroBoxer',
};
const FIGHTERS = new Set([
  'novice',
  'assassin',
  'ninja',
  'archer',
  'jetninja',
  'samurai',
  'knight',
  'spearman',
  'berserker',
  'bulwark',
  'thrower',
  'sickle',
  'gunslinger',
  'psion',
  'unbroken',
]);
const HEROES = {
  heroShadow: 'shadow',
  heroGunslinger: 'gunslinger',
  heroSickle: 'sickle',
  heroPsion: 'psion',
  heroElf: 'elf',
  heroBoxer: 'boxer',
  heroDruid: 'druid',
};
const CRATES = {
  vaultKey: 'key',
  key1: 'key',
  key2: 'key',
  chain: 'chain',
  teleport: 'teleport',
  slow: 'slow',
  portal: 'portal',
  dual: 'dual',
  doublejump: 'doublejump',
  shield: 'barrier',
  stealth: 'stealth',
  shotgun: 'shotgun',
  tommy: 'tommy',
};

const pos = (c, r) => ({ x: OFFSET + c * SIZE + SIZE / 2, y: r * SIZE + SIZE / 2 });
const rectPoly = (x, y, w, h) => [
  { x: OFFSET + x, y },
  { x: OFFSET + x + w, y },
  { x: OFFSET + x + w, y: y + h },
  { x: OFFSET + x, y: y + h },
];
const newTiles = (cols = COLS, rows = ROWS) => Array.from({ length: rows }, () => Array(cols).fill(EMPTY));
const inside = (tiles, c, r) => c >= 0 && r >= 0 && r < tiles.length && c < tiles[0].length;
export function setCell(tiles, c, r, kind) {
  if (inside(tiles, c, r)) tiles[r][c] = kind;
}
export function getCell(tiles, c, r) {
  return inside(tiles, c, r) ? tiles[r][c] : '#';
}
export function paintRect(tiles, c, r, w, h, kind) {
  for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) setCell(tiles, x, y, kind);
}
export function frame(tiles) {
  const rows = tiles.length,
    cols = tiles[0].length;
  paintRect(tiles, 0, 0, cols, 1, '#');
  paintRect(tiles, 0, rows - 2, cols, 2, '#');
  paintRect(tiles, 0, 0, 1, rows, '#');
  paintRect(tiles, cols - 1, 0, 1, rows, '#');
}
export function asDocument(name, tiles, objects) {
  return {
    version: 2,
    id: null,
    name,
    tiles: tiles.map((r) => r.join('')),
    objects: objects.map((o) => ({ ...o })),
    updated: Date.now(),
  };
}
export function blank(name = 'Untitled Room') {
  const tiles = newTiles();
  frame(tiles);
  return asDocument(name, tiles, []);
}
export function parseTiles(doc) {
  const rows = doc?.tiles || [],
    tall = Math.max(ROWS, rows.length),
    wide = Math.max(COLS, rows[0]?.length || 0),
    tiles = newTiles(wide, tall);
  for (let r = 0; r < tall; r++)
    for (let c = 0; c < wide; c++) if (TERRAIN.includes(rows[r]?.[c] || EMPTY)) tiles[r][c] = rows[r]?.[c] || EMPTY;
  frame(tiles);
  return tiles;
}
// Turn an authored room into the {tiles, objects} document the compiler and editor share.
export function readRoom({
  name,
  map,
  tracks = [],
  forms,
  time,
  mission,
  weapon,
  tip,
  who,
  ropes,
  rival,
  theme,
  decor,
}) {
  const rows = map.trim().split('\n'),
    objects = [];
  if (rows.length < ROWS || rows[0].length < COLS || rows.some((r) => r.length !== rows[0].length))
    throw Error(`${name}: map must be even, and at least ${COLS}x${ROWS}`);
  const tiles = rows.map((row, r) =>
    [...row]
      .map((ch, c) => {
        if (ch === EMPTY || TERRAIN.includes(ch)) return ch;
        if (!GLYPHS[ch]) throw Error(`${name}: unknown glyph "${ch}" at ${c},${r}`);
        objects.push({ kind: GLYPHS[ch], c, r });
        return EMPTY;
      })
      .join(''),
  );
  for (const [kind, c, r, toC, toR, size] of tracks) objects.push({ kind, c, r, toC, toR, ...(size && { size }) });
  return {
    version: 2,
    id: null,
    name,
    tiles,
    objects,
    initialTime: time,
    mission,
    startingWeapon: weapon,
    tip,
    forms,
    who,
    ropes,
    rival,
    theme,
    decor,
  };
}

// The classic board. Endless mode builds a bigger one that starts further left.
const BOARD = { cols: COLS, rows: ROWS, left: 0 };
export function terrain(tiles) {
  const level = { solids: [], oneways: [], crumbles: [], springs: [], edges: [] },
    size = { cols: tiles[0].length, rows: tiles.length, left: -OFFSET };
  mergeBlocks(tiles, level, size);
  scanRuns(tiles, level, size);
  return level;
}

// Adjacent equal blocks merge into the largest rectangle, so walls have no internal seams.
function mergeBlocks(tiles, level, { cols: COLS, rows: ROWS, left } = BOARD) {
  const used = new Set(),
    free = (c, r, ch) => tiles[r]?.[c] === ch && !used.has(r * COLS + c);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const ch = tiles[r][c];
      if (!BLOCKS.includes(ch) || !free(c, r, ch)) continue;
      let w = 1,
        h = 1;
      while (free(c + w, r, ch)) w++;
      const rowFree = (y) => {
        for (let x = c; x < c + w; x++) if (!free(x, y, ch)) return false;
        return true;
      };
      while (rowFree(r + h)) h++;
      for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) used.add(y * COLS + x);
      level.solids.push({
        poly: rectPoly(c * SIZE + left, r * SIZE, w * SIZE, h * SIZE),
        ...(ch === 'i' && { material: 'slick' }),
        ...('12'.includes(ch) && { gateStage: Number(ch) }),
        ...(ch === '%' && { cracked: true }),
      });
    }
}
function rampPoly(ch, x, y) {
  const left = OFFSET + x,
    right = left + SIZE,
    bottom = y + SIZE;
  if (ch === '/')
    return [
      { x: left, y: bottom },
      { x: right, y },
      { x: right, y: bottom },
    ];
  if (ch === '\\')
    return [
      { x: left, y },
      { x: left, y: bottom },
      { x: right, y: bottom },
    ];
  const arc = Array.from({ length: 9 }, (_, k) => {
    const u = k / 8,
      v = ch === '(' ? u - 1 : u;
    return { x: left + u * SIZE, y: y + (1 - Math.sqrt(Math.max(0, 1 - v * v))) * SIZE };
  });
  return [{ x: left, y: bottom }, { x: right, y: bottom }, ...arc.reverse()];
}
// Thin surfaces (ledges, crumbles, springs) and the lit top edges of stone, merged by run.
function scanRuns(tiles, level, { cols: COLS, rows: ROWS, left } = BOARD) {
  const run = (c, r, test) => {
    let w = 0;
    while (c + w < COLS && test(c + w, r)) w++;
    return w;
  };
  const isTop = (c, r) => '#i'.includes(tiles[r][c]) && r > 0 && !SOLID.has(tiles[r - 1][c]);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = tiles[r][c];
      if ('/\\()'.includes(ch)) {
        level.solids.push({ poly: rampPoly(ch, c * SIZE + left, r * SIZE) });
        continue;
      }
      if (!'=cs'.includes(ch)) continue;
      const w = run(c, r, (x, y) => tiles[y][x] === ch),
        poly = rectPoly(c * SIZE + left, r * SIZE + SIZE - 6, w * SIZE, 6);
      if (ch === '=') level.oneways.push({ poly });
      if (ch === 'c') level.crumbles.push({ poly, life: 0 });
      if (ch === 's') level.springs.push({ poly, glow: 0 });
      c += w - 1;
    }
    for (let c = 0; c < COLS; c++) {
      const w = run(c, r, isTop);
      if (w) {
        level.edges.push({ x: OFFSET + left + c * SIZE, y: r * SIZE, w: w * SIZE });
        c += w;
      }
    }
  }
}
export function placeObject(l, o, mission) {
  const { kind } = o,
    at = pos(o.c, o.r),
    { x, y } = at;
  const end = pos(Number.isFinite(o.toC) ? o.toC : o.c + 5, Number.isFinite(o.toR) ? o.toR : o.r);
  if (['horse', 'stag', 'dragon'].includes(kind))
    return l.mounts.push({
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      r: 11,
      face: 1,
      onGround: false,
      tame: false,
      bolt: 0,
      step: 0,
      flapT: 0,
      alive: true,
    });
  if (HEROES[kind]) return l.ninjas.push(makeHero(x, y, HEROES[kind], { requiredKey: mission.kind === 'hunt' }));
  if (FIGHTERS.has(kind))
    return l.ninjas.push(makeNinja(x, y, kind, { requiredKey: mission.kind === 'hunt' && kind !== 'unbroken' }));
  if (placeContraption(l, o, at, end)) return;
  if (CRATES[kind]) {
    const crate = { x, y, item: CRATES[kind], alive: true };
    if (crate.item === 'key') {
      crate.stage = kind === 'key2' ? 2 : 1;
      l.requiredKeys++;
    }
    return l.crates.push(crate);
  }
  switch (kind) {
    case 'spawn':
      l.spawn = at;
      break;
    case 'exit':
      l.exit = at;
      break;
    case 'bossAt':
      l.bossAt = at;
      break;
    case 'goldmain':
      l.mainGold = { ...at, got: false };
      break;
    case 'gold':
      l.gold.push({ ...at, got: false });
      break;
    case 'bow':
      l.bowPickups.push({ ...at, vx: 0, vy: 0, settled: true, collected: false });
      break;
    case 'bowTarget':
      l.bowTargets.push({ ...at, hit: false, ...(o.toC !== undefined && { from: at, to: end }) });
      break;
    case 'mine':
      l.mines.push({ ...at, active: true });
      break;
    case 'courier':
      l.courier = { ...at, vx: 0, vy: 0, r: 10, face: 1, alive: true, grounded: true, jumpCD: 1.1 };
      break;
    case 'prisoner': {
      const guide = mission.kind === 'protect',
        hp = guide ? 4 : 3;
      l.escort = { ...at, vx: 0, vy: 0, r: 10, alive: true, rescued: guide, hp, maxHP: hp, hurtCD: 0, trail: [] };
      break;
    }
    case 'dojo':
      l.dojos.push(makeDojo(x, y, l.dojos.length, { rate: Math.max(1.8, Math.min(15, Number(o.rate) || 5)) }));
      break;
    case 'dog':
      l.dogs.push(makeDog(x, y));
      break;
    case 'bat':
      l.bats.push(makeBat(x, y));
      break;
    case 'demon':
      l.demons.push(makeDervish(x, y));
      break;
    case 'king':
    case 'cyclops':
      l.king = makeCyclops(x, y);
      break;
    case 'crusher':
      l.thwumps.push(makeCrusher(x, y));
      break;
    case 'turret':
      l.turrets.push(makeTurret(x, y));
      break;
    case 'rocket':
      l.rockets.push(makeRocket(x, y));
      break;
    case 'eye':
      l.drones.push(makeEye(at, end));
      break;
    case 'blade':
      l.bladeRunners.push(makeBlade(at, end));
      break;
    case 'saw':
      l.saws.push(makeSaw(at, end));
      break;
    case 'moving': {
      const corner = (q) => ({ x: q.x - SIZE / 2, y: q.y - SIZE / 2 }),
        a = corner(at);
      l.movers.push({
        poly: rectPoly(a.x - OFFSET, a.y, 5 * SIZE, 12),
        a,
        b: corner(end),
        phase: 0,
        speed: 0.5,
        delta: { x: 0, y: 0 },
      });
      break;
    }
  }
}
export function compile(doc) {
  const tiles = parseTiles(doc),
    rows = tiles.length,
    cols = tiles[0].length,
    objects = (doc.objects || []).filter((o) => inside(tiles, o.c, o.r)),
    mission = doc.mission || { kind: 'keys' };
  const l = {
    name: String(doc.name || 'Untitled Room'),
    mission,
    sandbox: !!doc.sandbox,
    who: doc.who || null, // the one fighter it is made for, if there is one
    theme: doc.theme || null, // what it is made of and what is behind it (theme.js)
    decor: (doc.decor || []).map(([kind, c, r, w = 1, h = 1, more]) => [kind, OFFSET + c * SIZE, r * SIZE, w * SIZE, h * SIZE, more]), // prettier-ignore
    rival: !!doc.rival, // somebody very like you turns up (rival.js)
    ropes: !!doc.ropes, // cannot be crossed without one, so everybody is given one
    tip: doc.tip || '',
    initialTime: doc.initialTime || 150,
    startingWeapon: doc.startingWeapon || (mission.kind === 'bowTargets' ? 'bow' : 'katana'),
    playfield: { x: OFFSET, y: 0, width: cols * SIZE, height: rows * SIZE + 7 },
    // Room to fall out of, in whole grid cells.
    w: Math.max(1600, Math.ceil((OFFSET * 2 + cols * SIZE) / 80) * 80),
    h: Math.max(1600, Math.ceil((rows * SIZE + 200) / 80) * 80),
    spawn: pos(4, rows - 3),
    exit: pos(cols - 5, rows - 3),
    mainGold: null,
    king: null,
    escort: null,
    requiredKeys: 0,
    solids: [],
    oneways: [],
    crumbles: [],
    springs: [],
    movers: [],
    edges: [],
    gold: [],
    crates: [],
    bowPickups: [],
    bowTargets: [],
    ninjas: [],
    bats: [],
    dogs: [],
    demons: [],
    dojos: [],
    drones: [],
    turrets: [],
    rockets: [],
    mines: [],
    saws: [],
    bladeRunners: [],
    thwumps: [],
    wheels: [],
    rings: [],
    hangers: [],
    seals: [],
    drafts: [],
    mounts: [],
    covers: [],
    boulders: [],
    looks: [],
  };
  const size = { cols, rows, left: 0 };
  mergeBlocks(tiles, l, size);
  scanRuns(tiles, l, size);
  addForms(l, doc.forms, OFFSET);
  for (const o of objects) placeObject(l, o, mission);
  if (!l.mainGold && !l.sandbox && mission.kind === 'keys') l.mainGold = { ...pos(22, 24), got: false };
  if (mission.kind === 'swordSwitch') {
    // A thrown sword pinned to `switch` lifts the sealed `gate`.
    const { switch: sw, gate } = mission,
      poly = rectPoly(gate.c * SIZE, gate.r * SIZE, SIZE, gate.height * SIZE);
    l.solids.push({ poly, pressureDoor: true });
    l.pressurePuzzle = {
      button: { x: OFFSET + sw.c * SIZE - 12, y: sw.r * SIZE + SIZE / 2 },
      opened: false,
      pinned: false,
      pinnedSword: null,
      progress: 0,
      geometryProgress: -1,
      gateCorners: poly.map((v) => ({ ...v })),
    };
  }
  if (mission.kind === 'batHunt') l.requiredBats = l.bats.length;
  return l;
}

export function validate(doc) {
  const tiles = parseTiles(doc),
    wide = tiles[0].length,
    objs = doc.objects || [];
  const get = (k) => objs.find((o) => o.kind === k),
    errors = [];
  if (doc.mission?.kind === 'swordSwitch' && (!get('vaultKey') || !doc.mission.switch || !doc.mission.gate))
    errors.push('Sword-switch room requires a vault key, switch and sealed gate');
  if (doc.mission?.kind === 'courier' && !get('courier'))
    errors.push('Courrier-key room requires a fleeing key carrier');
  if (doc.mission?.kind === 'batHunt' && !objs.some((o) => o.kind === 'bat')) errors.push('Bat swarm room needs bats');
  if (
    doc.mission?.kind === 'bowTargets' &&
    (!(doc.startingWeapon === 'bow' || get('bow') || ['gunslinger', 'elf'].includes(doc.who)) ||
      !(get('bowTarget') || get('mark')))
  )
    errors.push('Bow challenge requires a starting bow or pickup and at least one arrow-only target');
  const escort = ['escort', 'protect'].includes(doc.mission?.kind);
  for (const k of escort
    ? ['spawn', 'exit', 'prisoner']
    : doc.mission?.kind === 'relic'
      ? ['spawn', 'exit', 'goldmain']
      : ['spawn', 'exit'])
    if (!get(k) && !doc.sandbox) errors.push('Missing ' + k);
  for (const o of objs) {
    if (!inside(tiles, o.c, o.r)) {
      errors.push('Outside grid: ' + o.kind);
      continue;
    }
    if (SOLID.has(getCell(tiles, o.c, o.r))) errors.push(o.kind + ' overlaps solid terrain');
    if (['spawn', 'exit', 'prisoner', 'ninja', 'samurai', 'jetninja', 'unbroken', 'dojo'].includes(o.kind)) {
      // Full player/enemy body must fit: at least 40px of free headroom.
      if (SOLID.has(getCell(tiles, o.c, o.r - 1))) errors.push(o.kind + ' has blocked headroom');
    }
    if (o.kind === 'dojo' && (!Number.isFinite(Number(o.rate)) || Number(o.rate) < 1.8 || Number(o.rate) > 15))
      errors.push('Dojo interval must be 1.8–15 seconds');
    if (['key1', 'key2', 'goldmain'].includes(o.kind)) {
      // Main gold is 32px across and key crates 24px: neither should be
      // embedded in the immediate neighboring tile.
      for (const [dx, dy] of [
        [0, -1],
        [0, 1],
        [1, 0],
        [-1, 0],
      ]) {
        if (SOLID.has(getCell(tiles, o.c + dx, o.r + dy))) {
          errors.push(o.kind + ' touches adjacent wall or floor');
          break;
        }
      }
    }
    if (
      ['eye', 'blade', 'saw', 'moving', 'trolley'].includes(o.kind) &&
      Number.isFinite(o.toC) &&
      Number.isFinite(o.toR)
    ) {
      const steps = Math.max(1, Math.ceil(Math.hypot(o.toC - o.c, o.toR - o.r) * 4));
      for (let n = 0; n <= steps; n++) {
        const x = Math.round(o.c + ((o.toC - o.c) * n) / steps),
          y = Math.round(o.r + ((o.toR - o.r) * n) / steps);
        if (SOLID.has(getCell(tiles, x, y))) {
          errors.push(o.kind + ' patrol crosses solid terrain');
          break;
        }
      }
    }
  }
  const exit = objs.find((o) => o.kind === 'exit');
  if (exit && !doc.sandbox && !SOLID.has(getCell(tiles, exit.c, exit.r + 1)))
    errors.push('Exit is floating above the floor');
  const walk = (stages) => {
    const s = get('spawn');
    if (!s) return new Set();
    const checked = new Set(),
      queue = [[s.c, s.r]];
    for (let i = 0; i < queue.length; i++) {
      const [c, r] = queue[i],
        key = r * wide + c;
      if (checked.has(key) || !inside(tiles, c, r)) continue;
      const ch = getCell(tiles, c, r);
      if (SOLID.has(ch) && ch !== '%' && !('12'.includes(ch) && stages.includes(Number(ch)))) continue;
      checked.add(key);
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ])
        queue.push([c + dx, r + dy]);
    }
    return checked;
  };
  const can = (set, o) => !!o && set.has(o.r * wide + o.c);
  const none = walk([]),
    one = walk([1]),
    two = walk([1, 2]);
  if (escort) {
    if (!can(none, get('prisoner'))) errors.push('Rescue target inaccessible from start');
    if (!can(none, exit)) errors.push('Escort exit unreachable');
    return { ok: errors.length === 0, errors, reachable: { none: none.size, one: one.size, two: two.size } };
  }
  if (get('key1') && !can(none, get('key1'))) errors.push('Key 1 blocked without a key');
  if (get('key2') && tiles.some((row) => row.includes('1')) && can(none, get('key2')))
    errors.push('Key 2 can be reached around Door 1');
  if (get('key2') && !can(one, get('key2'))) errors.push('Key 2 cannot be reached after Door 1 opens');
  if (get('goldmain') && tiles.some((row) => row.includes('2')) && can(one, get('goldmain')))
    errors.push('Main gold can be reached without Door 2');
  if (get('goldmain') && !can(two, get('goldmain'))) errors.push('Main gold unreachable after both doors open');
  if (exit && !can(two, exit)) errors.push('Exit door unreachable after both gates open');
  if (get('key1') && !tiles.some((row) => row.includes('1'))) errors.push('No physical Door 1 for key');
  if (get('key2') && !tiles.some((row) => row.includes('2'))) errors.push('No physical Door 2 for key');
  return { ok: errors.length === 0, errors, reachable: { none: none.size, one: one.size, two: two.size } };
}

export function makeVault(tiles, side, top, stage) {
  top = Math.max(3, Math.min(41, top | 0));
  const left = side === 'left',
    outer = left ? 1 : 26,
    inner = left ? 13 : 26;
  paintRect(tiles, left ? 1 : 23, top - 2, 16, 13, '.');
  paintRect(tiles, outer, top, 13, 1, '#');
  paintRect(tiles, outer, top + 8, 13, 1, '#');
  paintRect(tiles, inner, top, 1, 9, '#');
  paintRect(tiles, inner, top + 4, 1, 4, String(stage));
  paintRect(tiles, left ? 14 : 23, top + 3, 2, 6, '.');
  // A broad walkable landing physically joins the chamber floor, rather than
  // leaving a hanging box without a way to approach its only entrance.
  paintRect(tiles, left ? 13 : 23, top + 8, 4, 2, '#');
  if (top + 13 < 49) {
    paintRect(tiles, left ? 1 : 33, top + 13, 6, 2, '#');
  }
  return { c: left ? 8 : 31, r: top + 6, gateC: inner, gateR: top + 6 };
}
