import { addForms } from './forms.js';
import { MACHINES } from './machines.js';

// The ground, as letters. Each block becomes one convex solid, joined with equal ones beside it.
export const DEFAULT_LEGEND = {
  empty: '.',
  wall: '#', // the frame round a new map
  blocks: { '#': {}, i: { material: 'slick' }, 1: { gateStage: 1 }, 2: { gateStage: 2 }, '%': { cracked: true } },
  tops: '#i', // blocks whose top edge is listed in `edges`, for whatever grows there
  ramps: '/\\()', // up, down, and both of those curved
  thin: { '=': { list: 'oneways' }, c: { list: 'crumbles', life: 0 }, s: { list: 'springs', glow: 0 } },
};
// Maps written as text, compiled into geometry. Three forms of the same thing:
//   room      what an author writes: { name, map: [rows of letters], tracks, forms, … }
//   document  what a tool edits: { name, tiles: [rows of ground only], objects: [{ kind, c, r, toC?, toR? }], forms, … }
//   level     what a game plays: { solids, oneways, edges, looks, w, h, playfield, … }
//
// createMaps({
//   size, offset     units to a tile, and empty units kept to the left of column 0
//   cols, rows       the smallest map
//   glyphs           { '@': 'start' }  letters that stand for a thing, not ground
//   kinds            { start(level, at, o) { … } }  what each thing puts in a level. o has every field
//                    of the object, and end, the second point of things that have one
//   lists            names of the arrays a level starts with, besides the ground's own
//   carry            names of room settings to keep on the document (forms always are)
//   begin, finish    (level, doc) => before the first thing is placed, and after the last
// })
export function createMaps({
  size: SIZE = 20,
  offset = 0,
  cols = 40,
  rows = 30,
  legend = DEFAULT_LEGEND,
  glyphs = {},
  kinds: own = {},
  lists = [],
  carry: more = [],
  begin,
  finish,
}) {
  const { empty, wall, blocks, tops, ramps, thin } = legend,
    carry = ['forms', ...more],
    kinds = { ...MACHINES, ...own },
    solid = new Set([...Object.keys(blocks), ...ramps]),
    terrain = [...solid, ...Object.keys(thin)].join(''),
    letters = Object.fromEntries(Object.entries(glyphs).map(([ch, kind]) => [kind, ch]));
  const pos = (c, r) => ({ x: offset + c * SIZE + SIZE / 2, y: r * SIZE + SIZE / 2 });
  const rectPoly = (x, y, w, h) => [
    { x: offset + x, y },
    { x: offset + x + w, y },
    { x: offset + x + w, y: y + h },
    { x: offset + x, y: y + h },
  ];
  const newTiles = (wide = cols, tall = rows) => Array.from({ length: tall }, () => Array(wide).fill(empty));
  const inside = (tiles, c, r) => c >= 0 && r >= 0 && r < tiles.length && c < tiles[0].length;
  function setCell(tiles, c, r, kind) {
    if (inside(tiles, c, r)) tiles[r][c] = kind;
  }
  function getCell(tiles, c, r) {
    return inside(tiles, c, r) ? tiles[r][c] : wall;
  }
  function paintRect(tiles, c, r, w, h, kind) {
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) setCell(tiles, x, y, kind);
  }
  function frame(tiles) {
    const rows = tiles.length,
      cols = tiles[0].length;
    paintRect(tiles, 0, 0, cols, 1, wall);
    paintRect(tiles, 0, rows - 2, cols, 2, wall);
    paintRect(tiles, 0, 0, 1, rows, wall);
    paintRect(tiles, cols - 1, 0, 1, rows, wall);
  }

  function parseTiles(doc) {
    const from = doc?.tiles || [],
      tall = Math.max(rows, from.length),
      wide = Math.max(cols, from[0]?.length || 0),
      tiles = newTiles(wide, tall);
    for (let r = 0; r < tall; r++)
      for (let c = 0; c < wide; c++) if (terrain.includes(from[r]?.[c] || empty)) tiles[r][c] = from[r]?.[c] || empty;
    frame(tiles);
    return tiles;
  }
  const asDocument = (name, tiles, objects) => ({
    version: 2,
    id: null,
    name,
    tiles: tiles.map((r) => r.join('')),
    objects: objects.map((o) => ({ ...o })),
    updated: Date.now(),
  });
  function blank(name = 'Untitled Room', wide = cols, tall = rows) {
    const tiles = newTiles(wide, tall);
    frame(tiles);
    return asDocument(name, tiles, []);
  }
  // An authored room, as a document.
  function readRoom({ name, map, tracks = [], time, weapon, ...room }) {
    const lines = typeof map === 'string' ? map.trim().split('\n') : map,
      objects = [];
    if (lines.length < rows || lines[0].length < cols || lines.some((r) => r.length !== lines[0].length))
      throw Error(`${name}: map must be even, and at least ${cols}x${rows}`);
    const tiles = lines.map((line, r) =>
      [...line]
        .map((ch, c) => {
          if (ch === empty || terrain.includes(ch)) return ch;
          if (!glyphs[ch]) throw Error(`${name}: unknown glyph "${ch}" at ${c},${r}`);
          objects.push({ kind: glyphs[ch], c, r });
          return empty;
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
      startingWeapon: weapon,
      ...Object.fromEntries(carry.map((key) => [key, room[key]])),
    };
  }
  // And back: a document as a room to paste into a file.
  function writeRoom(doc) {
    const map = doc.tiles.map((row) => [...row]),
      tracks = [];
    for (const { kind, c, r, toC, toR, size } of doc.objects) {
      if (letters[kind] && toC === undefined && map[r]?.[c] === empty) map[r][c] = letters[kind];
      else tracks.push([kind, c, r, toC ?? c, toR ?? r, ...(size ? [size] : [])]);
    }
    const rest = Object.fromEntries(carry.filter((key) => doc[key]).map((key) => [key, doc[key]]));
    return {
      name: doc.name,
      time: doc.initialTime,
      ...(doc.startingWeapon && { weapon: doc.startingWeapon }),
      ...rest,
      ...(tracks.length && { tracks }),
      map: map.map((row) => row.join('')),
    };
  }

  // Only the ground, for a map made as it is played. `left` moves it sideways.
  function carve(tiles, left = -offset) {
    const level = ground(),
      size = { cols: tiles[0].length, rows: tiles.length, left };
    mergeBlocks(tiles, level, size);
    scanRuns(tiles, level, size);
    return level;
  }
  const ground = () => ({
    solids: [],
    edges: [],
    ...Object.fromEntries(Object.values(thin).map(({ list }) => [list, []])),
  });
  // Adjacent equal blocks merge into the largest rectangle, so walls have no internal seams.
  function mergeBlocks(tiles, level, { cols: COLS, rows: ROWS, left }) {
    const used = new Set(),
      free = (c, r, ch) => tiles[r]?.[c] === ch && !used.has(r * COLS + c);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const ch = tiles[r][c];
        if (!blocks[ch] || !free(c, r, ch)) continue;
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
          ...blocks[ch],
        });
      }
  }
  function rampPoly(ch, x, y) {
    const left = offset + x,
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
  function scanRuns(tiles, level, { cols: COLS, rows: ROWS, left }) {
    const run = (c, r, test) => {
      let w = 0;
      while (c + w < COLS && test(c + w, r)) w++;
      return w;
    };
    const isTop = (c, r) => tops.includes(tiles[r][c]) && r > 0 && !solid.has(tiles[r - 1][c]);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = tiles[r][c];
        if (ramps.includes(ch)) {
          level.solids.push({ poly: rampPoly(ch, c * SIZE + left, r * SIZE) });
          continue;
        }
        if (!thin[ch]) continue;
        const w = run(c, r, (x, y) => tiles[y][x] === ch),
          poly = rectPoly(c * SIZE + left, r * SIZE + SIZE - 6, w * SIZE, 6);
        const { list, ...extra } = thin[ch];
        level[list].push({ poly, ...extra });
        c += w - 1;
      }
      for (let c = 0; c < COLS; c++) {
        const w = run(c, r, isTop);
        if (w) {
          level.edges.push({ x: offset + left + c * SIZE, y: r * SIZE, w: w * SIZE });
          c += w;
        }
      }
    }
  }
  function place(level, o, mission) {
    const at = pos(o.c, o.r),
      end = pos(Number.isFinite(o.toC) ? o.toC : o.c + 5, Number.isFinite(o.toR) ? o.toR : o.r);
    kinds[o.kind]?.(level, at, { ...o, at, end, mission });
  }
  function compile(doc) {
    const tiles = parseTiles(doc),
      tall = tiles.length,
      wide = tiles[0].length,
      level = {
        name: String(doc.name || 'Untitled Room'),
        playfield: { x: offset, y: 0, width: wide * SIZE, height: tall * SIZE + 7 },
        w: offset * 2 + wide * SIZE,
        h: tall * SIZE + 200,
        ...ground(),
        looks: [],
        ...Object.fromEntries([...LISTS, ...lists].map((name) => [name, []])),
      },
      mission = doc.mission || {};
    begin?.(level, doc, { tiles, pos });
    const size = { cols: wide, rows: tall, left: 0 };
    mergeBlocks(tiles, level, size);
    scanRuns(tiles, level, size);
    addForms(level, doc.forms, offset, SIZE);
    for (const o of doc.objects || []) if (inside(tiles, o.c, o.r)) place(level, o, mission);
    finish?.(level, doc, { tiles, pos, rectPoly });
    return level;
  }
  // Every square that can be got to from (c, r) without going through `closed` ground. No jumping is
  // considered: it answers "is there a way through", not "can he make it".
  function reachable(tiles, { c, r }, closed = (ch) => solid.has(ch)) {
    const wide = tiles[0].length,
      seen = new Set(),
      queue = [[c, r]];
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i],
        key = y * wide + x;
      if (seen.has(key) || !inside(tiles, x, y) || closed(tiles[y][x])) continue;
      seen.add(key);
      queue.push([x, y + 1], [x, y - 1], [x + 1, y], [x - 1, y]);
    }
    return { size: seen.size, has: (o) => !!o && seen.has(o.r * wide + o.c) };
  }
  return {
    size: SIZE,
    offset,
    cols,
    rows,
    solid,
    terrain,
    glyphs,
    letters,
    kinds,
    pos,
    rectPoly,
    inside,
    setCell,
    getCell,
    paintRect,
    frame,
    asDocument,
    blank,
    parseTiles,
    readRoom,
    writeRoom,
    carve,
    place,
    compile,
    reachable,
  };
}
// What the machines in machines.js are kept in.
const LISTS = ['movers', 'wheels', 'rings', 'hangers', 'boulders'];
