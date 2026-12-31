import { makeNinja } from './actors.js';
import { pointInSolid } from './collision.js';
import { LAB, QUESTS } from './levels/index.js';
import { ownObjective } from './missions.js';
import { meeting } from './rival.js';
import { game, p, world } from './state.js';

// What opens the portal at the end of a room: the keys a few of them carry, bosses always among
// them; the star; and himself, wherever he turns up. Whatever else the room asks for comes on top.
// Who carries the keys and where the star is was worked out beforehand, by somebody who tried
// (levels/quests.js). A level of your own keeps the rules you gave it.
const SHOOTERS = new Set(['elf', 'gunslinger']);
const bossHere = () => (world.boss || world.king ? 1 : 0),
  bossDown = () => (world.boss ? !world.boss.alive : !!world.king && !world.king.alive);

export function setQuest() {
  const { mission } = world,
    q = QUESTS[game.levelIndex];
  if (world.sandbox || world.endless || game.levelIndex > LAB || !q) return;
  world.quest = true;
  // Targets are for those who shoot; for the rest the keys will do.
  if (mission.kind === 'bowTargets' && p.who !== 'elf') {
    if (!SHOOTERS.has(p.who)) world.bowTargets = [];
    world.tip = SHOOTERS.has(p.who)
      ? 'Every target, then the keys and the star.'
      : 'The targets are for people with something to shoot. For you it is the keys and the star.';
  }
  world.bowPickups = [];
  for (const [kind, x, y] of q.add || []) world.ninjas.push(makeNinja(x, y, kind));
  world.ninjas.forEach((n, i) => (n.requiredKey = q.keys.includes(i)));
  world.mainGold = { x: q.star[0], y: q.star[1], got: false };
}
// The machine stands wherever there is floor and room for it, on one side of the portal.
export function placeMachine() {
  const { exit } = world,
    fits = (side) =>
      !pointInSolid(exit.x + side * 34, exit.y - 6, 8) && pointInSolid(exit.x + side * 34, exit.y + 16, 5);
  exit.side = fits(-1) || !fits(1) ? -1 : 1;
}
const nemesis = () => meeting() > 0 && !world.rivalBeaten;
export const keysHeld = () => [world.ninjaKeysCollected + (bossDown() ? 1 : 0), world.requiredNinjaKeys + bossHere()];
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
