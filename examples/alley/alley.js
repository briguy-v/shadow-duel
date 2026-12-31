// Another game made of the same engines, to show how they go together and to keep them honest:
// nothing here comes from Timestrike. One street, one fighter, and five people who mind.
import { createDice, createLoop, distance } from '../../src/engine/core/index.js';
import { createGuard, createNav, createSenses, shareTokens } from '../../src/engine/ai/index.js';
import { createTiming, goesOn, moveTable, nextStep, phaseOf, step, total } from '../../src/engine/characters/index.js';
import { Brush, SETS, createMaps } from '../../src/engine/maps/index.js';
import { createMomentum, createRagdolls, createSpace, createWalker } from '../../src/engine/physics/index.js';
import {
  aimCamera,
  burstInto,
  createFigure,
  createPen,
  createScenery,
  stepParticles,
} from '../../src/engine/render/index.js';
import { createStyle } from '../../src/engine/scoring/index.js';

const STEP = 1 / 120,
  canvas = document.getElementById('board'),
  c = canvas.getContext('2d'),
  view = { w: canvas.width, h: canvas.height, pad: 0 },
  dice = createDice(11);

// ---- the street
const maps = createMaps({
  rows: 30,
  glyphs: { '@': 'start', n: 'tough' },
  carry: ['theme', 'decor'],
  lists: ['toughs'],
  kinds: { start: (level, at) => (level.start = at), tough: (level, at) => level.toughs.push(at) },
  finish: (level, doc) =>
    Object.assign(level, {
      theme: doc.theme,
      decor: (doc.decor || []).map(([kind, x, y, w, h, more]) => [kind, x * 20, y * 20, w * 20, h * 20, more]),
    }),
});
const brush = new Brush(120, 34),
  f = brush.floor;
SETS.house(brush, 14, f, 18, 2, 'NOODLES');
SETS.market(brush, 44, f, 2);
SETS.scaffold(brush, 78, f, 12);
for (const [ch, x] of [['@', 5], ['n', 28], ['n', 52], ['n', 64], ['n', 84], ['n', 104]]) brush.set(x, f, ch); // prettier-ignore
const street = maps.compile(maps.readRoom(brush.room('THE STREET', 0, {}, { theme: 'city' })));

// ---- how things move, see and think
const space = createSpace(),
  solid = (x, y, r) => space.solidAt(street, x, y, r),
  walker = createWalker({ space, momentum: createMomentum() }),
  slow = createWalker({ space, momentum: createMomentum(), config: { speed: 120 } }),
  nav = createNav({ blocked: (_, x, y) => solid(x, y, 13) }),
  think = createGuard({ senses: createSenses({ solid }), nav }),
  dolls = createRagdolls({ tick: STEP, gravity: () => 800, near: (x, y) => space.near(street, x, y), size: () => street }); // prettier-ignore
space.index(street);
nav.build(street);

// ---- what he knows
const MOVES = moveTable({ windup: 0.05, active: 0.08, recover: 0.12, reach: 30, hurts: 1, push: 90 }, [
    ['jab', {}],
    ['cross', { push: 120 }],
    ['kick', { kick: true, reach: 34, push: 170 }],
    ['spinkick', { kick: true, windup: 0.09, reach: 38, hurts: 3, push: 330 }],
    ['hook', { hurts: 2, push: 200 }],
    ['swing', { windup: 0.34, active: 0.1, recover: 0.4, reach: 32, push: 220 }],
  ]),
  KIT = {
    S: step('jab', 'JAB'),
    SS: step('cross', 'CROSS'),
    SSD: step('spinkick', 'SPIN', ['ONE, TWO, GOODNIGHT', 120]),
    SD: step('kick', 'KICK'),
    SDD: step('spinkick', 'SPIN', ['DOOR TO DOOR', 120]),
    D: step('kick', 'KICK'),
    DS: step('jab', 'JAB'),
    DSS: step('hook', 'HOOK', ['LEFT OVERS', 110]),
  },
  timing = createTiming({ half: () => 0.16 }),
  style = createStyle();

const hero = Object.assign(walker.make(street.start.x, street.start.y), { hp: 5, path: '', strip: null }),
  score = style.fresh(),
  keys = new Set(),
  pressed = new Set();
let time = 0,
  bits = [],
  eye = null;
const toughs = street.toughs.map(({ x, y }) => slow.make(x, y, { hp: 3, face: dice.chance(0.5) ? 1 : -1 }));

addEventListener('keydown', (e) => {
  if (!e.repeat) pressed.add(e.code);
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));

const begin = (who, name) => Object.assign(who, { move: MOVES[name], moveT: 0, landed: false });
function strike(token) {
  if (hero.move && phaseOf(hero.move, hero.moveT).name !== 'recover') return;
  const running = time < (hero.strip?.shut ?? 0) ? hero.path : '',
    early = running && timing.early(hero.strip, time);
  if (early) timing.miss(hero.strip, time);
  const next = nextStep(KIT, early ? '' : running, token),
    { strip } = timing.press(hero.strip, { token, path: next.path, now: time, busy: total(MOVES[next.does]), fresh: !goesOn(KIT, running, token) }); // prettier-ignore
  Object.assign(hero, { strip, path: next.path });
  begin(hero, next.does);
  if (next.call) style.award(score, ...next.call);
}
function land(from, at, killed) {
  const m = from.move;
  if (!m || from.landed || phaseOf(m, from.moveT).name !== 'active') return;
  const dx = (at.x - from.x) * from.face;
  if (dx < 0 || dx > m.reach || Math.abs(at.y - from.y) > 24) return;
  from.landed = true;
  at.hp -= m.hurts;
  Object.assign(at, { vx: from.face * m.push, vy: -m.push * 0.5, onGround: false, move: null, dazed: 0.3 });
  burstInto(bits, at.x, at.y - 6, '#ffd76a', 10, 160);
  if (at.hp <= 0) killed(from.face);
}
function tick(dt) {
  time += dt;
  if (hero.hp > 0) {
    if (pressed.has('KeyS')) strike('S');
    if (pressed.has('KeyD')) strike('D');
    const way = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    walker.step(hero, { way: hero.move ? way * 0.4 : way, jump: pressed.has('ArrowUp') || pressed.has('Space'), hold: keys.has('ArrowUp'), drop: keys.has('ArrowDown') }, street, dt); // prettier-ignore
  }
  pressed.clear();
  const up = toughs.filter((n) => n.hp > 0);
  shareTokens(up, hero, dt, { limit: 1, lost: (n) => n.dazed > 0, ready: (n) => n.sure >= 0.4 });
  for (const n of up) {
    n.dazed = Math.max(0, (n.dazed || 0) - dt);
    const want = n.dazed || n.move ? { way: 0 } : think(n, hero.hp > 0 ? hero : null, street, dt);
    if (want.face) n.face = want.face;
    if (want.attack) begin(n, 'swing');
    slow.step(n, want, street, dt);
    land(n, hero, (away) => dolls.fall(hero, 'big', away));
    land(hero, n, (away) => {
      dolls.fall(n, 'spun', away);
      style.award(score, 'DOWN HE GOES', 60);
    });
  }
  for (const who of [hero, ...toughs]) {
    if (who.move && (who.moveT += dt) > total(who.move)) who.move = null;
    if (who.ragdoll) dolls.step(who.ragdoll, dt);
  }
  bits = stepParticles(bits, dt);
  style.tick(score, dt);
}

// ---- what it looks like
const pen = createPen(c),
  figure = createFigure(c, pen),
  scene = { place: street, x: 0, y: 0, time: 0, plain: false },
  scenery = createScenery({ ctx: c, view, scene });
const hat = (ctx, [x, y], grow) => ctx.fillRect(x - 7 - grow, y - 7 - grow, 15 + grow * 2, 3 + grow * 2);
function body({ nodes, edges }, ink) {
  for (const { a, b } of edges) pen.line(nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y, 3.4, ink);
  c.fillStyle = ink;
  c.beginPath();
  c.arc(nodes.head.x, nodes.head.y, 5.4, 0, 7);
  c.fill();
}
function draw() {
  const goal = aimCamera(hero, street.playfield, view);
  eye ??= goal;
  eye.x += (goal.x - eye.x) * 0.1;
  eye.y += (goal.y - eye.y) * 0.1;
  Object.assign(scene, { x: eye.x, y: eye.y, time });
  c.save();
  c.translate(-eye.x, -eye.y);
  scenery.drawBackdrop();
  scenery.drawProps();
  const stone = scenery.stoneFill();
  for (const { poly } of [...street.solids, ...street.oneways]) {
    pen.tracePoly(poly);
    c.fillStyle = stone;
    c.fill();
  }
  c.fillStyle = scenery.theme().lit;
  for (const e of street.edges) c.fillRect(e.x, e.y, e.w, 3);
  for (const n of toughs)
    if (n.ragdoll) body(n.ragdoll, '#ffffff');
    else {
      figure(n, time, { ink: '#ffffff', edge: '#2b2832', hat });
      pen.ring(n.x, n.y - 28, n.sure || 0, n.token ? '#d02a3c' : '#e8b93a', 4);
    }
  if (hero.ragdoll) body(hero.ragdoll, '#000000');
  else figure(hero, time, { ink: '#000000' });
  bits.forEach(pen.particle);
  scenery.drawProps(true);
  c.restore();
  c.fillStyle = '#1c1922';
  c.font = '700 14px ui-monospace, monospace';
  c.fillText(`${'♥'.repeat(Math.max(0, hero.hp))}  STYLE ${score.points}  ${style.letter(score.heat)}`, 34, 44);
  score.popups.forEach((q, i) => c.fillText(`${q.text} +${q.worth}`, 34, 68 + i * 18));
  const left = toughs.filter((n) => n.hp > 0).length;
  c.fillText(hero.hp <= 0 ? 'RELOAD TO TRY AGAIN' : left ? `${left} LEFT` : 'THE STREET IS YOURS', view.w - 220, 44);
}
createLoop({ step: STEP, tick, draw }).start();
