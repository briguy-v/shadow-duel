import { distance } from '../core/index.js';

// Finding the way: A* over a coarse grid laid on the place. It knows nothing about jumping; it says
// which way is through, and going up costs more than going along.
//   cell      size of a square
//   blocked   (place, x, y) => nobody can stand here
//   climb     how much dearer a step up is
// build() leaves its notes on the place: nav, navW, navH.
export function createNav({ cell = 40, blocked, climb = 1.6 }) {
  function build(place) {
    const NC = (place.navW = Math.ceil(place.w / cell)),
      NR = (place.navH = Math.ceil(place.h / cell)),
      nav = new Array(NC * NR);
    for (let j = 0; j < NR; j++)
      for (let i = 0; i < NC; i++) {
        const x = i * cell + cell / 2,
          y = j * cell + cell / 2;
        nav[j * NC + i] = { x, y, i, j, blocked: blocked(place, x, y) };
      }
    place.nav = nav;
  }
  function nearest(place, x, y) {
    let best = null,
      score = Infinity;
    for (const q of place.nav || []) {
      if (q.blocked) continue;
      const d = (x - q.x) ** 2 + (y - q.y) ** 2;
      if (d < score) {
        score = d;
        best = q;
      }
    }
    return best;
  }

  function path(place, a, b) {
    if (!place.nav) return [];
    const { navW: NC, navH: NR } = place;
    const start = nearest(place, a.x, a.y),
      end = nearest(place, b.x, b.y);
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
      const n = place.nav[curr];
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
          next = place.nav[idx];
        if (next.blocked || closed[idx]) continue;
        if (dx && dy && (place.nav[n.j * NC + xx].blocked || place.nav[yy * NC + n.i].blocked)) continue;
        // Ascending costs extra and requires deliberate jumping, rather than floating.
        const edge = (dx && dy ? 1.41 : 1) * (dy < 0 ? climb : 1);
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
      steps.push(place.nav[cursor]);
      cursor = parent[cursor];
      if (cursor < 0) return [];
    }
    return steps.reverse();
  }

  // Where to head for right now on the way to `goal`. Keeps its plan on the walker (path, pathT,
  // goalX, goalY) and makes a new one every so often, or when the goal has moved.
  function aim(place, n, goal, dt, { uneven = false } = {}) {
    n.pathT = (n.pathT || 0) - dt;
    const moved = Math.hypot(goal.x - (n.goalX ?? goal.x), goal.y - (n.goalY ?? goal.y));
    if (n.pathT <= 0 || moved > 80 || !n.path) {
      n.path = path(place, n, goal);
      n.pathT = 0.65 + (n.x % 37) / 120;
      n.goalX = goal.x;
      n.goalY = goal.y;
    }
    while (n.path?.length > 1 && distance(n, n.path[0]) < 43) n.path.shift();
    const next = n.path?.[0];
    // On a slope the way goes up without a wall to climb: walk towards where it leads.
    if (next && n.onGround && uneven && Math.abs(next.x - n.x) < 16)
      return n.path.slice(1, 6).find((q) => Math.abs(q.x - n.x) >= 16) || next;
    return next || goal;
  }

  return { build, nearest, path, aim };
}
