/* Room format. A room is a text map, 40x53 or larger, plus a few settings:
 *
 *   export default {name, time, mission:{kind}, weapon?, who?, tip?, map:`...`, tracks?:[[kind,c,r,toC,toR,size?]], forms?}
 *
 * Terrain    #  stone      i  ice (no wall-jumps)   =  one-way ledge   c  crumbling ledge
 *            /  \  ramps   ( )  curved ramps        s  spring          1 2  key doors
 * People     @  start      >  exit                  P  prisoner        C  key courier
 * Goals      $  relic      *  gold                  o  arrow target    k  vault key
 * Crates     D  dual blades   J  double jump   H  shield   Q  stealth   N  chain   B  bow
 *            y  shotgun, m  assault rifle, 7  rocket launcher: the cowboy's
 *            6  longbow: the elf's. Anyone else gets a shield out of these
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
} from '../game/core/actors.js';
import { createMaps } from '../engine/maps/index.js';

export const SIZE = 20,
  COLS = 40,
  ROWS = 53,
  OFFSET = 400;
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
  m: 'rifle',
  6: 'longbow',
  7: 'rocketgun',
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
  rifle: 'rifle',
  rocketgun: 'rocketgun',
  longbow: 'longbow',
  tommy: 'rifle', // in rooms from before
};

// What each thing puts in a room. The engine brings platforms, wheels, seesaws, ropes, rings, boulders
// and pulls (engine/maps/machines.js); these are the rest.
const KINDS = {
  // With everybody who carries a key, what opens the portal.
  star(l, { x, y }) {
    (l.quest ??= { star: null, keys: [] }).star = [x, y];
  },
  spawn(l, at) {
    l.spawn = at;
  },
  exit(l, at) {
    l.exit = at;
  },
  bossAt(l, at) {
    l.bossAt = at;
  },
  goldmain(l, at) {
    l.mainGold = { ...at, got: false };
  },
  gold(l, at) {
    l.gold.push({ ...at, got: false });
  },
  bow(l, at) {
    l.bowPickups.push({ ...at, vx: 0, vy: 0, settled: true, collected: false });
  },
  bowTarget(l, at, o) {
    const { end } = o;
    l.bowTargets.push({ ...at, hit: false, ...(o.toC !== undefined && { from: at, to: end }) });
  },
  mine(l, at) {
    l.mines.push({ ...at, active: true });
  },
  courier(l, at) {
    l.courier = { ...at, vx: 0, vy: 0, r: 10, face: 1, alive: true, grounded: true, jumpCD: 1.1 };
  },
  prisoner(l, at, { mission }) {
    const guide = mission.kind === 'protect',
      hp = guide ? 4 : 3;
    l.escort = { ...at, vx: 0, vy: 0, r: 10, alive: true, rescued: guide, hp, maxHP: hp, hurtCD: 0, trail: [] };
  },
  dojo(l, at, o) {
    const { x, y } = at;
    l.dojos.push(makeDojo(x, y, l.dojos.length, { rate: Math.max(1.8, Math.min(15, Number(o.rate) || 5)) }));
  },
  dog(l, at) {
    const { x, y } = at;
    l.dogs.push(makeDog(x, y));
  },
  bat(l, at) {
    const { x, y } = at;
    l.bats.push(makeBat(x, y));
  },
  demon(l, at) {
    const { x, y } = at;
    l.demons.push(makeDervish(x, y));
  },
  king(l, at) {
    const { x, y } = at;
    l.king = makeCyclops(x, y);
  },
  cyclops(l, at) {
    const { x, y } = at;
    l.king = makeCyclops(x, y);
  },
  crusher(l, at) {
    const { x, y } = at;
    l.thwumps.push(makeCrusher(x, y));
  },
  turret(l, at) {
    const { x, y } = at;
    l.turrets.push(makeTurret(x, y));
  },
  rocket(l, at) {
    const { x, y } = at;
    l.rockets.push(makeRocket(x, y));
  },
  eye(l, at, o) {
    const { end } = o;
    l.drones.push(makeEye(at, end));
  },
  blade(l, at, o) {
    const { end } = o;
    l.bladeRunners.push(makeBlade(at, end));
  },
  saw(l, at, o) {
    const { end } = o;
    l.saws.push(makeSaw(at, end));
  },
  bramble(l, { x, y }, o) {
    const { end } = o;
    // Between two corners. Only something with fur gets through, or whoever is on its back.
    const [x0, y0, x1, y1] = [x - SIZE / 2, y - SIZE / 2, end.x + SIZE / 2, end.y + SIZE / 2];
    l.solids.push({ poly: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], bramble: true }); // prettier-ignore
  },
  draft(l, { x, y }, o) {
    const { end } = o;
    // Wind coming up between two corners. It lifts whoever is gliding.
    l.drafts.push({ x: x - 10, y: y - 10, w: end.x - x + 20, h: end.y - y + 20 });
  },
  mark(l, { x, y }, o) {
    const { end } = o;
    // Something to shoot at that will not keep still: it goes from the first point to the second and back.
    l.bowTargets.push({ x, y, hit: false, from: { x, y }, to: end, pace: (o.size || 8) / 10 });
  },
  cover(l, { x, y }, o) {
    const { end } = o;
    // Tall grass between two corners: nobody sees the elf or the ninja in it, until they strike.
    l.covers.push({ x: x - 10, y: y - 10, w: end.x - x + 20, h: end.y - y + 20 });
  },
};
for (const kind of ['seal-paw', 'seal-hand', 'seal-wing'])
  // A plate only a beast, a person or a bat can work, and the gate it opens (its top; `size` tiles tall).
  KINDS[kind] = (l, { x, y }, o) => {
    const { end } = o;
    const id = l.seals.length + 1,
      [gx, gy, tall] = [end.x - SIZE / 2, end.y - SIZE / 2, (o.size || 4) * SIZE],
      poly = [
        { x: gx, y: gy },
        { x: gx + SIZE, y: gy },
        { x: gx + SIZE, y: gy + tall },
        { x: gx, y: gy + tall },
      ];
    l.solids.push({ poly, seal: id });
    l.seals.push({ kind: o.kind, x, y, id, gate: { x: gx + SIZE / 2, y: gy + tall / 2 }, done: false });
  };
for (const kind of ['horse', 'stag', 'dragon'])
  KINDS[kind] = (l, { x, y }) =>
    l.mounts.push({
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
// `key: true` on anyone in a document makes him carry one; see `star` above and quest.js.
const carries = (l, { key }) => key && (l.quest ??= { star: null, keys: [] }).keys.push(l.ninjas.length);
for (const [kind, who] of Object.entries(HEROES))
  KINDS[kind] = (l, { x, y }, o) => {
    carries(l, o);
    l.ninjas.push(makeHero(x, y, who, { requiredKey: o.mission.kind === 'hunt' }));
  };
for (const kind of FIGHTERS)
  KINDS[kind] = (l, { x, y }, o) => {
    carries(l, o);
    l.ninjas.push(makeNinja(x, y, kind, { requiredKey: o.mission.kind === 'hunt' && kind !== 'unbroken' }));
  };
// Everyone who fights on his own two feet, and so could be carrying a key.
export const isPerson = (kind) => FIGHTERS.has(kind) || kind in HEROES;
for (const [kind, item] of Object.entries(CRATES))
  KINDS[kind] = (l, { x, y }) => {
    const crate = { x, y, item, alive: true };
    if (item === 'key') {
      crate.stage = kind === 'key2' ? 2 : 1;
      l.requiredKeys++;
    }
    l.crates.push(crate);
  };

const maps = createMaps({
  size: SIZE,
  offset: OFFSET,
  cols: COLS,
  rows: ROWS,
  glyphs: GLYPHS,
  kinds: KINDS,
  carry: ['mission', 'tip', 'who', 'ropes', 'rival', 'theme', 'decor', 'quest'],
  lists: [
    'gold',
    'crates',
    'bowPickups',
    'bowTargets',
    'ninjas',
    'bats',
    'dogs',
    'demons',
    'dojos',
    'drones',
    'turrets',
    'rockets',
    'mines',
    'saws',
    'bladeRunners',
    'thwumps',
    'seals',
    'drafts',
    'mounts',
    'covers',
  ],
  begin(l, doc, { tiles, pos }) {
    const rows = tiles.length,
      cols = tiles[0].length,
      mission = doc.mission || { kind: 'keys' };
    Object.assign(l, {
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
      // Room to fall out of, in whole grid cells.
      w: Math.max(1600, Math.ceil((OFFSET * 2 + cols * SIZE) / 80) * 80),
      h: Math.max(1600, Math.ceil((rows * SIZE + 200) / 80) * 80),
      spawn: pos(4, rows - 3),
      exit: pos(cols - 5, rows - 3),
      mainGold: null,
      king: null,
      escort: null,
      requiredKeys: 0,
      quest: doc.quest ? structuredClone(doc.quest) : null, // who carries the keys and where the star is (quest.js)
    });
  },
  finish(l, doc, { pos, rectPoly }) {
    const { mission } = l;
    if (!l.mainGold && !l.sandbox && !l.quest && mission.kind === 'keys') l.mainGold = { ...pos(22, 24), got: false };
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
  },
});
export const {
  setCell,
  getCell,
  paintRect,
  frame,
  asDocument,
  blank,
  parseTiles,
  readRoom,
  writeRoom,
  compile,
  place: placeObject,
  carve: terrain,
} = maps;
export const { glyphs, letters, kinds } = maps;
const SOLID = maps.solid,
  { inside } = maps;

export function validate(doc) {
  const tiles = parseTiles(doc),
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
  if (objs.some((o) => o.key) && !get('star')) errors.push('Somebody carries a key, but there is no star');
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
  // With these doors open, and anything a boulder would break already broken.
  const walk = (stages) =>
    maps.reachable(
      tiles,
      get('spawn') || { c: -1, r: -1 },
      (ch) => SOLID.has(ch) && ch !== '%' && !('12'.includes(ch) && stages.includes(Number(ch))),
    );
  const can = (walked, o) => walked.has(o);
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
