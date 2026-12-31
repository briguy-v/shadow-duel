import { QUESTS } from '../../levels/index.js';
import { makeNinja } from '../core/actors.js';
import { has } from '../core/fighters.js';
import { game, p, world } from '../core/state.js';
import { meeting } from '../foes/rival.js';
import { pointInSolid } from './collision.js';
import { ownObjective } from './missions.js';

// What opens the portal at the end of a room: the keys a few of them carry, bosses always among
// them; the star; and himself, wherever he turns up. Whatever else the room asks for comes on top.
// Who carries the keys and where the star is was worked out beforehand, by somebody who tried
// (levels/quests.js). A level of your own keeps the rules you gave it.
const SHOOTERS = new Set(['elf', 'gunslinger']);
const bossHere = () => (world.boss || world.king ? 1 : 0),
  bossDown = () => (world.boss ? !world.boss.alive : !!world.king && !world.king.alive);

const isMajor = (n) => !!(n.rival || n.boss || n.hero);
export function setQuest() {
  const { mission } = world,
    q = world.quest || QUESTS[game.levelIndex];
  world.quest = false;
  if (world.sandbox || world.endless || !q) return;
  world.quest = true;
  // Targets are for those who shoot; for the rest the keys will do.
  if (mission.kind === 'bowTargets' && !has('bow')) {
    if (!SHOOTERS.has(p.who)) world.bowTargets = [];
    world.tip = SHOOTERS.has(p.who)
      ? 'Every target, then the keys and the star.'
      : 'The targets are for people with something to shoot. For you it is the keys and the star.';
  }
  world.bowPickups = [];
  for (const [kind, x, y] of q.add || []) world.ninjas.push(makeNinja(x, y, kind));
  world.ninjas.forEach((n, i) => (n.requiredKey = q.keys.includes(i)));
  // Whoever matters carries one: anybody who is somebody else's hero. They take over from the ordinary ones first; a room asks for three at least, and more if they are many.
  const big = world.ninjas.filter((n) => isMajor(n) && !n.undying && !n.clone),
    small = world.ninjas.filter((n) => n.requiredKey && !big.includes(n));
  const spare = big.filter((n) => !n.requiredKey);
  for (const n of spare) {
    n.requiredKey = true;
    const other = small.pop();
    if (other) other.requiredKey = false;
  }
  // Drawn by hand and forgotten: it is by the portal.
  const [x, y] = q.star || [world.exit.x, world.exit.y - 60];
  world.mainGold = { x, y, got: false };
}
// The machine stands wherever there is floor and room for it, on one side of the portal.
export function placeMachine() {
  const { exit } = world,
    fits = (side) =>
      !pointInSolid(exit.x + side * 34, exit.y - 6, 8) && pointInSolid(exit.x + side * 34, exit.y + 16, 5);
  exit.side = fits(-1) || !fits(1) ? -1 : 1;
}
const nemesis = () => meeting() > 0 && !world.rivalBeaten;
// The boss has one, and so has he.
export const keysHeld = () => [
  world.ninjaKeysCollected + (bossDown() ? 1 : 0) + (world.rivalBeaten ? 1 : 0),
  world.requiredNinjaKeys + bossHere() + (meeting() > 0 ? 1 : 0),
];
// Every room's one list of what is still to be done.
export function exitObjectiveStatus() {
  const own = ownObjective();
  if (!world.quest) return own;
  const { kind } = world.mission,
    won = world.style.won,
    [have, need] = keysHeld(),
    extra =
      !['hunt', 'escape', 'relic', 'nemesis', 'boss', 'courier'].includes(kind) &&
      !(kind === 'keys' && !world.requiredKeys) &&
      !(kind === 'bowTargets' && !world.bowTargets.length) &&
      !own.done &&
      !won,
    left = [
      extra && own.label,
      kind === 'courier' && !world.courierCaptured && !won && own.label,
      !won && have < need && `KEYS ${have}/${need}`,
      nemesis() && 'KILL YOUR NEMESIS',
      !world.mainGoldCollected && 'GET THE STAR',
    ].filter(Boolean);
  return { done: !left.length, label: left.length ? left.join('  ·  ') : 'TO THE PORTAL' };
}
