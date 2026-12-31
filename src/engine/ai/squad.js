import { distance } from '../core/index.js';

// Taking turns. In a crowd only those holding a token may attack; the rest circle and wait, which is
// what makes a fight with five people a fight and not an accident.
//   lost(n)    he has to give his up            ready(n)   he could use one
//   within     how near he must be to get one   holds      seconds before it is taken back
// Sets `token` and `tokenT` on each of them.
export function shareTokens(squad, foe, dt, { limit = 1, lost, ready, within = 210, holds = 3.2, closed = false }) {
  let held = 0;
  for (const n of squad) {
    n.tokenT = Math.max(0, (n.tokenT || 0) - dt);
    if (n.token && (lost(n) || (n.tokenT <= 0 && !n.move))) n.token = false;
    if (n.token) held++;
  }
  if (held >= limit || closed) return;
  const waiting = squad
    .filter((n) => !n.token && ready(n) && distance(n, foe) < within)
    .sort((a, b) => distance(a, foe) - distance(b, foe));
  for (const n of waiting.slice(0, limit - held)) Object.assign(n, { token: true, tokenT: holds });
}
