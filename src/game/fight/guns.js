// What the cowboy shoots with. He always has the revolver; the others are found, he keeps them all,
// and each is thrown away when the last of its ammunition is gone. Every bullet in the game flies at the
// same speed, slow enough to see coming, so aim where they are going to be.
import { rand } from '../core/rng.js';
import { game, p, world } from '../core/state.js';

export const SLUG = 560; // pixels a second, theirs and his
export const GUNS = {
  revolver: { name: 'REVOLVER', rounds: 6, spare: Infinity, reload: 1.05, move: 'shot', flies: 0.85, kick: 1 },
  // Everything at once and nothing far off. It also moves whoever fires it.
  // One in each hand, both at once.
  twin: { name: 'TWO PISTOLS', rounds: 12, spare: 48, reload: 1.5, move: 'shot', flies: 0.85, uses: 2, kick: 1.1 },
  shotgun: { name: 'SHOTGUN', rounds: 2, spare: 10, reload: 1.2, move: 'blast', flies: 0.36, pellets: 9, spread: 0.4, kick: 1.6, shove: 250 }, // prettier-ignore
  // Hold D: three at a time, straight, and they carry.
  rifle: { name: 'ASSAULT RIFLE', rounds: 24, spare: 48, reload: 1.5, move: 'rifle', flies: 1.15, wild: 0.05, auto: true, salvo: 3, between: 0.24, kick: 0.6 }, // prettier-ignore
  // One at a time. It goes looking for somebody, and it does not matter much whether it hits them.
  rocketgun: { name: 'ROCKET LAUNCHER', rounds: 1, spare: 5, reload: 0.95, move: 'launch', flies: 2.4, speed: 330, kick: 2, shove: 120, homes: 5.5, bursts: 88 }, // prettier-ignore
};
// Fired one shot at a time, and part of a string.
export const pistol = (g) => g.kind === 'revolver' || g.kind === 'twin';
export const freshGun = (kind = 'revolver') => ({
  ...{ kind, rounds: GUNS[kind].rounds, spare: GUNS[kind].spare },
  ...{ reload: 0, aim: 0, left: 0, kick: 0, angle: 0, idle: 0, held: -1 },
});
// One pull of the trigger, from the muzzle along `angle`.
export function sendBullets(gun, angle, move) {
  const { pellets = 1, spread = 0, flies } = GUNS[gun.kind],
    shots = pellets > 1 ? pellets : GUNS[gun.kind].uses || 1;
  for (let i = 0; i < shots; i++) {
    // The second pistol is held a little lower, and a little behind.
    const low = pellets === 1 ? i * 6 : 0,
      from = {
        x: p.x + Math.cos(angle) * (16 - low) - Math.sin(angle) * low * p.face,
        y: p.y - 8 + Math.sin(angle) * (14 - low) + Math.cos(angle) * low * p.face,
      };
    const { homes, bursts } = GUNS[gun.kind],
      way = angle + (pellets > 1 ? (i / (pellets - 1) - 0.5) * spread + (rand() - 0.5) * 0.05 : 0),
      speed = (GUNS[gun.kind].speed || SLUG) * (pellets > 1 ? 0.92 + rand() * 0.16 : 1);
    world.playerArrows.push({
      ...from,
      lastX: from.x,
      lastY: from.y,
      vx: Math.cos(way) * speed,
      vy: Math.sin(way) * speed,
      life: flies * (0.9 + rand() * 0.1),
      born: game.sceneTime,
      r: bursts ? 5 : 2.4,
      homes,
      bursts,
      gravity: 0,
      angle: way,
      slug: true,
      pellet: pellets > 1,
      damage: move.damage,
      posture: move.posture,
      knock: move.knock * (p.blow || 1),
      hitTargets: new Set(),
    });
  }
}
