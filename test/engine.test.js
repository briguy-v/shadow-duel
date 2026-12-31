import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkKit, createBeat, createRoster, createTiming, step } from '../src/engine/characters/index.js';
import { createDice, createTape, overlay, playTape } from '../src/engine/core/index.js';
import { createNav, createSenses, habitOf, shareTokens } from '../src/engine/ai/index.js';
import { Brush, SETS, createMaps } from '../src/engine/maps/index.js';
import { createMomentum, createSpace, createWalker } from '../src/engine/physics/index.js';
import { createStyle, paceAgainst, parFor } from '../src/engine/scoring/index.js';

const root = new URL('../src/engine/', import.meta.url).pathname,
  files = fs.readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js'));

test('no engine knows about the game, and each says what it is for', () => {
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [, from] of text.matchAll(/from '([^']+)'/g)) {
      const target = path.relative(root, path.resolve(root, path.dirname(file), from));
      assert.ok(!target.startsWith('..'), `${file} imports ${from}`);
      // From one engine to another, only core may be used, and only by its front door.
      if (path.dirname(target) !== path.dirname(file)) assert.equal(target, 'core/index.js', `${file} imports ${from}`);
    }
  }
  for (const name of ['core', 'physics', 'maps', 'characters', 'ai', 'scoring', 'render'])
    assert.ok(fs.existsSync(path.join(root, name, 'README.md')), `${name} has no README`);
});

test('core: the same seed gives the same chance, and a tape plays back on its ticks', () => {
  const a = createDice(7),
    b = createDice(7);
  assert.deepEqual([a.next(), a.next()], [b.next(), b.next()]);
  const tape = createTape(),
    heard = [];
  tape.begin({ seed: 7 });
  tape.note(3, 'press', 'S');
  tape.note(9, 'release', 'S', 0.004);
  const { events } = tape.end();
  let at = 0;
  for (let tick = 0; tick < 12; tick++) at = playTape(events, at, tick, (...what) => heard.push([tick, ...what]));
  assert.deepEqual(heard, [
    [3, 'press', 'S', 0],
    [9, 'release', 'S', 0.004],
  ]);
  assert.deepEqual(overlay({ a: { b: 1, c: 2 }, d: [1] }, { a: { c: 3 }, d: [2] }), { a: { b: 1, c: 3 }, d: [2] });
});

const maps = createMaps({
  cols: 20,
  rows: 12,
  glyphs: { '@': 'start' },
  kinds: { start: (level, at) => (level.start = at) },
});
test('maps: letters become ground, tools and files agree, and what is walled off cannot be reached', () => {
  const room = new Brush(30, 20)
      .rect(10, 14, 4, 4)
      .led(18, 13, 5)
      .set(3, 17, '@')
      .form('hill', 15, 18, 8, 2, 18)
      .room('YARD', 60, {}),
    doc = maps.readRoom(room),
    level = maps.compile(doc);
  assert.deepEqual(level.start, { x: 70, y: 350 });
  assert.equal(level.oneways.length, 1);
  assert.ok(level.solids.length > 5 && level.looks.length === 1);
  assert.deepEqual(maps.writeRoom(doc).map, room.map);
  const tiles = maps.parseTiles(doc);
  assert.ok(maps.reachable(tiles, { c: 3, r: 17 }).has({ c: 26, r: 17 }));
  maps.paintRect(tiles, 24, 1, 1, 17, '#');
  assert.ok(!maps.reachable(tiles, { c: 3, r: 17 }).has({ c: 26, r: 17 }));
});
test('maps: every set piece can be built', () => {
  for (const [name, build] of Object.entries(SETS)) {
    const brush = new Brush(200, 90),
      { w, s } = build(brush, 60, brush.floor);
    assert.ok(w > 0 && Array.isArray(s), name);
  }
});

test('physics and ai: a walker lands, runs and is found by somebody who can see him', () => {
  const doc = maps.blank('HALL', 40, 20);
  doc.tiles[17] = doc.tiles[17].slice(0, 20) + '#' + doc.tiles[17].slice(21);
  const place = maps.compile(doc),
    space = createSpace(),
    walker = createWalker({ space, momentum: createMomentum() });
  space.index(place);
  const him = walker.make(100, 200);
  for (let i = 0; i < 240; i++) walker.step(him, { way: 0 }, place, 1 / 120);
  assert.ok(him.onGround && Math.abs(him.y + him.r - 360) < 3, `stands at ${him.y}`);
  for (let i = 0; i < 60; i++) walker.step(him, { way: 1 }, place, 1 / 120);
  assert.ok(him.x > 140);
  const solid = (x, y, r) => space.solidAt(place, x, y, r),
    senses = createSenses({ solid }),
    nav = createNav({ blocked: (_, x, y) => solid(x, y, 13) });
  nav.build(place);
  assert.ok(senses.sees({ x: 60, y: 330, face: 1 }, him, 500));
  assert.ok(!senses.sees({ x: 500, y: 350, face: -1 }, { x: 300, y: 350 }, 500), 'not through the block');
  assert.ok(nav.path(place, { x: 60, y: 340 }, { x: 700, y: 340 }).length > 5);
});

test('ai: turns are shared out, nearest first, and habits are noticed', () => {
  const squad = [{ x: 90, y: 0 }, { x: 30, y: 0 }, { x: 60, y: 0 }]; // prettier-ignore
  shareTokens(squad, { x: 0, y: 0 }, 0.1, { limit: 1, lost: () => false, ready: () => true });
  assert.deepEqual(squad.map((n) => !!n.token), [false, true, false]); // prettier-ignore
  assert.equal(habitOf(['cut', 'kick', 'cut', 'cut']), 'cut');
});

test('characters: strings are timed, rhythms are judged, kits are checked, anyone can be changed', () => {
  const timing = createTiming({ half: () => 0.15 }),
    { strip } = timing.press(null, { token: 'S', path: 'S', now: 1, busy: 0.3, fresh: true });
  assert.ok(timing.early(strip, 1.1) && !timing.early(strip, 1.3));
  assert.ok(timing.press(strip, { token: 'S', path: 'SS', now: 1.31, busy: 0.3 }).perfect);
  const beat = createBeat({ combos: [{ name: 'WALTZ', beats: 'SL', moves: ['one', 'two'] }], gap: (q) => (q === 'S' ? 0.3 : 0.6), half: () => 0.1 }), // prettier-ignore
    b = beat.start();
  beat.tick(b, 0.3);
  assert.deepEqual(beat.tap(b), { move: 'one', perfect: true });
  assert.equal(beat.tap(b), 'miss');
  assert.equal(checkKit({ S: step('jab', 'JAB'), SDS: step('kick', 'KICK') }, (does) => does === 'jab').length, 2);
  const roster = createRoster({ defaults: { pace: { run: 1, dash: 1 } } });
  roster.define({ id: 'monk', name: 'MONK', skills: ['fists'] });
  roster.extend('monk', { pace: { run: 2 }, skills: ['fists', 'bow'] });
  assert.ok(roster.can('monk', 'bow') && roster.get('monk').pace.dash === 1 && roster.get('monk').pace.run === 2);
  assert.throws(() => roster.define({ id: 'nobody', name: 'NOBODY' }), /skills/);
});

test('scoring: repeats are worth less, and a clock is compared room by room', () => {
  const style = createStyle(),
    s = style.fresh();
  const first = style.award(s, 'PARRY', 100);
  assert.ok(style.award(s, 'PARRY', 100) < first + 30 && s.points > 100);
  assert.equal(style.grade(130, 100), 'S');
  assert.equal(style.grade(10, 100), 'D');
  const par = parFor([100, 100], 0.5);
  assert.deepEqual(paceAgainst(par, { splits: [40], elapsed: 60 }), { left: 40, delta: -10 });
});
