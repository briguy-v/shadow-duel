import { pointInSolid } from './collision.js';
import { distance } from './math.js';
import { world } from './state.js';

/* Lightweight deterministic A* over the level's collision geometry.
 * No third-party runtime: the entire game still works as a local HTML file.
 * AI makes new plans as the room changes or the player changes platforms. */
export const NAV = 40;

export function buildNavGrid() {
  if (!world?.grid) return;
  const NC = (world.navW = Math.ceil(world.w / NAV)),
    NR = (world.navH = Math.ceil(world.h / NAV));
  const nav = new Array(NC * NR);
  for (let j = 0; j < NR; j++)
    for (let i = 0; i < NC; i++) {
      const x = i * NAV + NAV / 2,
        y = j * NAV + NAV / 2;
      let blocked = pointInSolid(x, y, 13);
      const hazard = world.mines.some((m) => m.active && Math.hypot(x - m.x, y - m.y) < 35);
      nav[j * NC + i] = { x, y, i, j, blocked: blocked || hazard };
    }
  world.nav = nav;
}

export function navNearest(x, y) {
  let best = null,
    score = Infinity;
  for (const q of world.nav || []) {
    if (q.blocked) continue;
    const d = (x - q.x) ** 2 + (y - q.y) ** 2;
    if (d < score) {
      score = d;
      best = q;
    }
  }
  return best;
}

export function navPath(a, b) {
  if (!world.nav) return [];
  const { navW: NC, navH: NR } = world;
  const start = navNearest(a.x, a.y),
    end = navNearest(b.x, b.y);
  if (!start || !end) return [];
  const id = (q) => q.j * NC + q.i,
    sid = id(start),
    eid = id(end);
  if (sid === eid) return [end];
  const g = new Float32Array(NC * NR).fill(Infinity),
    parent = new Int16Array(NC * NR).fill(-1),
    closed = new Uint8Array(NC * NR);
  g[sid] = 0;
  const open = [{ id: sid, f: 0 }];
  let loops = 0;
  while (open.length && loops++ < NC * NR * 2) {
    let min = 0;
    for (let k = 1; k < open.length; k++) if (open[k].f < open[min].f) min = k;
    const curr = open.splice(min, 1)[0].id;
    if (closed[curr]) continue;
    if (curr === eid) break;
    closed[curr] = 1;
    const n = world.nav[curr];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const xx = n.i + dx,
        yy = n.j + dy;
      if (xx < 0 || xx >= NC || yy < 0 || yy >= NR) continue;
      const idx = yy * NC + xx,
        next = world.nav[idx];
      if (next.blocked || closed[idx]) continue;
      if (dx && dy && (world.nav[n.j * NC + xx].blocked || world.nav[yy * NC + n.i].blocked)) continue;
      // Ascending costs extra and requires deliberate jumping, rather than floating.
      const edge = (dx && dy ? 1.41 : 1) * (dy < 0 ? 1.6 : 1);
      const cand = g[curr] + edge;
      if (cand >= g[idx]) continue;
      parent[idx] = curr;
      g[idx] = cand;
      open.push({ id: idx, f: cand + Math.hypot(end.i - xx, end.j - yy) * 1.03 });
    }
  }
  if (parent[eid] === -1) return [];
  const steps = [];
  let cursor = eid;
  while (cursor !== sid && steps.length < 400) {
    steps.push(world.nav[cursor]);
    cursor = parent[cursor];
    if (cursor < 0) return [];
  }
  return steps.reverse();
}

export function navAim(n, goal, dt) {
  n.pathT = (n.pathT || 0) - dt;
  const moved = Math.hypot(goal.x - (n.goalX ?? goal.x), goal.y - (n.goalY ?? goal.y));
  if (n.pathT <= 0 || moved > 80 || !n.path) {
    n.path = navPath(n, goal);
    n.pathT = 0.65 + (n.x % 37) / 120;
    n.goalX = goal.x;
    n.goalY = goal.y;
  }
  while (n.path?.length > 1 && distance(n, n.path[0]) < 43) n.path.shift();
  const next = n.path?.[0];
  // On a slope the way goes up without a wall to climb: walk towards where it leads.
  if (next && n.onGround && world.looks.length && Math.abs(next.x - n.x) < 16)
    return n.path.slice(1, 6).find((q) => Math.abs(q.x - n.x) >= 16) || next;
  return next || goal;
}

export function aheadDanger(n, dir) {
  if (!dir) return false;
  const nx = n.x + dir * 31;
  return (
    world.mines.some((m) => m.active && Math.abs(m.x - nx) < 29 && Math.abs(m.y - n.y) < 45) ||
    world.saws.some((m) => m.alive && Math.abs(m.x - nx) < 31 && Math.abs(m.y - n.y) < 37)
  );
}
