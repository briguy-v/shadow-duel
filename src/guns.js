// What the cowboy shoots with. He always has the revolver; the other two are found, and are
// thrown away when the last of their ammunition is gone. Every bullet in the game flies at the
// same speed, slow enough to see coming, so aim where they are going to be.
import { rand } from './rng.js';
import { game, p, world } from './state.js';

export const SLUG = 560; // pixels a second, theirs and his
export const GUNS = {
  revolver: { name: 'REVOLVER', rounds: 6, spare: Infinity, reload: 1.05, move: 'shot', flies: 0.85, kick: 1 },
  // Everything at once and nothing far off. It also moves whoever fires it.
  shotgun: { name: 'SHOTGUN', rounds: 2, spare: 8, reload: 1.2, move: 'blast', flies: 0.27, pellets: 6, spread: 0.36, kick: 1.6, shove: 250 }, // prettier-ignore
  // Hold S. It wanders, and it is empty before you know it.
  tommy: { name: 'TOMMY GUN', rounds: 30, spare: 60, reload: 1.7, move: 'spray', flies: 0.7, wild: 0.2, auto: true, kick: 0.45 }, // prettier-ignore
};
export const freshGun = (kind = 'revolver') => ({
  ...{ kind, rounds: GUNS[kind].rounds, spare: GUNS[kind].spare },
  ...{ reload: 0, aim: 0, left: 0, kick: 0, angle: 0, idle: 0, held: -1 },
});
// One pull of the trigger, from the muzzle along `angle`.
export function sendBullets(gun, angle, move) {
  const { pellets = 1, spread = 0, flies } = GUNS[gun.kind],
    from = { x: p.x + Math.cos(angle) * 16, y: p.y - 8 + Math.sin(angle) * 14 };
  for (let i = 0; i < pellets; i++) {
    const way = angle + (pellets > 1 ? (i / (pellets - 1) - 0.5) * spread + (rand() - 0.5) * 0.05 : 0),
      speed = SLUG * (pellets > 1 ? 0.92 + rand() * 0.16 : 1);
    world.playerArrows.push({
      ...from,
      lastX: from.x,
      lastY: from.y,
      vx: Math.cos(way) * speed,
      vy: Math.sin(way) * speed,
      life: flies * (0.9 + rand() * 0.1),
      born: game.sceneTime,
      r: 2.4,
      gravity: 0,
      angle: way,
      slug: true,
      pellet: pellets > 1,
      damage: move.damage,
      posture: move.posture,
      knock: move.knock,
      hitTargets: new Set(),
    });
  }
}
