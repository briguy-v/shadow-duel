// The box a press has to land in to carry a string on. It is the same size for everyone and every
// step; what makes a long string hard is where the box is, which moves off the beat as it grows.
//   half()    half the box, in seconds
//   pace()    how fast strings run: 1 as they are
//   rest()    how long after the first box the second one is, for strings with a wait in them
//   perfect   this close to the middle is a perfect press
//   drift     { each, most }: how much further off the beat every step past the second is
// A `strip` is one string's timing, and all that has to be kept:
//   { from, marks, last, open, due, shut, later: null or { open, due, shut }, end, miss }
export function createTiming({
  half,
  pace = () => 1,
  rest = () => 0.12,
  perfect = 0.05,
  drift = { each: 0.02, most: 0.08 },
}) {
  const off = (path) => {
    if (path.length < 3) return 0;
    const way = [...path].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 2 ? 1 : -1;
    return (way * Math.min(drift.most, drift.each * (path.length - 2))) / pace();
  };
  return {
    // Somebody pressed `token`. Returns the strip as it is now, and whether that was perfect.
    //   now   when, on the game's clock     lag     how long before that it really was
    //   busy  how long the move takes       fresh   this starts a new string
    //   free  how soon it may be cut short  waits   there is a way on for whoever waits a moment
    press(was, { token, path = '', now, lag = 0, busy, free = 0, fresh, waits = false }) {
      const box = half(),
        begins = fresh || !was || was.miss || now > was.end + 0.6,
        strip = begins ? { from: now, marks: [], miss: 0 } : was,
        good = !begins && [strip, strip.later].some((q) => q && Math.abs(now + lag - q.due) <= perfect),
        due = now + Math.max(box + 0.05, free + box, busy + off(path)),
        after = due + box * 2 + rest();
      strip.marks.push({ t: now - strip.from, token, perfect: good });
      Object.assign(strip, { last: now, open: due - box, due, shut: due + box });
      strip.later = waits ? { open: after - box, due: after, shut: after + box } : null;
      strip.end = waits ? strip.later.shut : strip.shut;
      return { strip, perfect: good };
    },
    early: (strip, now) => !!strip && !strip.miss && now < strip.open,
    // Has he waited? Between the two boxes it counts as whichever is nearer.
    waited: (strip, now) => !!strip?.later && !strip.miss && now > (strip.shut + strip.later.open) / 2,
    miss: (strip, now) => strip && Object.assign(strip, { miss: now, shut: now + 0.25, end: now + 0.25 }),
    // How much harder the last blow of a string is, the longer the string.
    blow: (path, ends) => (ends ? 1 + 0.24 * Math.max(0, path.length - 2) : 1),
  };
}
