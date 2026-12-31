// What somebody keeps doing. `deeds` is what they did, oldest first.
//   habitOf(list, { key, last: 4, times: 3 })   the one that turns up at least `times` in the last few
export function habitOf(deeds, { key = (d) => d, last = 4, times = 3 } = {}) {
  const count = {};
  for (const d of deeds.slice(-last)) count[key(d)] = (count[key(d)] || 0) + 1;
  return Object.keys(count).find((k) => count[k] >= times) || null;
}
// One of these, but not the same as last time unless there is nothing else.
export function pickFresh(list, last, rand, repeats = false) {
  const fresh = list.filter((name) => name !== last),
    pool = !repeats && fresh.length ? fresh : list;
  return pool[Math.floor(rand() * pool.length)];
}
