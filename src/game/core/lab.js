import { grantSpecial } from '../fight/specials.js';
import { MINDS } from '../foes/profiles.js';
import { prepareRival } from '../foes/rival.js';
import {
  makeBat,
  makeBlade,
  makeCrusher,
  makeCyclops,
  makeDervish,
  makeDog,
  makeDojo,
  makeEye,
  makeNinja,
  makeRocket,
  makeSaw,
  makeTurret,
} from './actors.js';
import { has } from './fighters.js';
import { clamp } from './math.js';
import { game, p, world } from './state.js';

export function spawnLab(type) {
  if (!world?.sandbox || game.state !== 'playing') return false;
  if (type === 'clear') {
    for (const list of [
      'ninjas',
      'dogs',
      'bats',
      'demons',
      'drones',
      'turrets',
      'rockets',
      'saws',
      'bladeRunners',
      'dojos',
      'mines',
      'thwumps',
      'bullets',
      'missiles',
      'bossBolts',
    ])
      world[list] = [];
    world.king = null;
    p.heldDog = null;
    p.vitality = 100;
    p.exposureCooldown = 0;
    return true;
  }
  if (type === 'gear') {
    for (const item of ['dual', 'barrier', 'doublejump', 'star']) grantSpecial(item);
    if (has('guns')) for (const item of ['shotgun', 'rifle', 'rocketgun']) grantSpecial(item);
    if (has('bow')) grantSpecial('longbow');
    p.swordsHeld = p.specials.dual.active > 0 ? 2 : 1;
    p.swordLost = false;
    world.thrownSwords = [];
    return true;
  }
  const field = world.playfield,
    within = (x) => clamp(x, field.x + 45, field.x + field.width - 50);
  const near = within(p.x + p.face * 50),
    x = within(p.x + p.face * 130),
    y = p.y,
    face = x < p.x ? 1 : -1;
  const track = (half, up) => [
    { x: x - half, y: y - up },
    { x: x + half, y: y - up },
  ];
  const spawn = {
    teleport: () => world.crates.push({ x: near, y: y - 7, item: 'teleport', alive: true }),
    slow: () => world.crates.push({ x: near, y: y - 7, item: 'slow', alive: true }),
    portal: () => world.crates.push({ x: near, y: y - 7, item: 'portal', alive: true }),
    chain: () => world.crates.push({ x: near, y: y - 7, item: 'chain', alive: true }),
    bow: () => world.bowPickups.push({ x: near, y: y - 7, vx: 0, vy: 0, settled: true, collected: false }),
    dog: () => world.dogs.push(makeDog(x, y, face)),
    bird: () => world.bats.push(makeBat(x, y - 110)),
    demon: () => world.demons.push(makeDervish(x, y, face)),
    dojo: () => world.dojos.push(makeDojo(x, y - 15, world.dojos.length)),
    king: () => {
      world.king = makeCyclops(x, y - 15, face);
    },
    eye: () => world.drones.push(makeEye(...track(65, 110))),
    saw: () => world.saws.push(makeSaw(...track(60, 50))),
    blade: () => world.bladeRunners.push(makeBlade(...track(68, 22))),
    turret: () => world.turrets.push(makeTurret(x, y - 90)),
    rocket: () => world.rockets.push(makeRocket(x, y - 100)),
    mine: () => world.mines.push({ x, y, active: true }),
    crusher: () => world.thwumps.push(makeCrusher(x, y - 130)),
  };
  if (spawn[type]) spawn[type]();
  else if (type === 'rival') world.ninjas.push(prepareRival(makeNinja(x, y, type, { face, patrolDir: face })));
  else if (MINDS[type]) world.ninjas.push(makeNinja(x, y, type, { face, patrolDir: face }));
  else return false;
  return true;
}
