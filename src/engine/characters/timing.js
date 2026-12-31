// The box a press has to land in to carry a string on. It is the same size for everyone and every
// step; what makes a long string hard is where the box is, which moves off the beat as it grows.
//   half()    half the box, in seconds
//   pace()    how fast strings run: 1 as they are
//   perfect   this close to the middle is a perfect press
//   drift     { each, most }: how much further off the beat every step past the second is
// A `strip` is one string's timing, and all that has to be kept: { from, marks, open, due, shut, miss }.
export function createTiming({ half, pace = () => 1, perfect = 0.05, drift = { each: 0.045, most: 0.15 } }) {
  const off = (path) => {
    if (path.length < 3) return 0;
    const way = [...path].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 2 ? 1 : -1;
    return (way * Math.min(drift.most, drift.each * (path.length - 2))) / pace();
  };
  return {
    // Somebody pressed `token`. Returns the strip as it is now, and whether that was perfect.
    //   now   when, on the game's clock     lag     how long before that it really was
    //   busy  how long the move takes       fresh   this starts a new string
    press(was, { token, path = '', now, lag = 0, busy, fresh }) {
      const box = half(),
        begins = fresh || !was || was.miss || now > was.shut + 0.6,
        strip = begins ? { from: now, marks: [], open: 0, due: 0, shut: 0, miss: 0 } : was,
        good = !begins && Math.abs(now + lag - strip.due) <= perfect,
        due = Math.max(now + box + 0.05, now + busy + off(path));
      strip.marks.push({ t: now - strip.from, token, perfect: good });
      Object.assign(strip, { open: due - box, due, shut: due + box });
      return { strip, perfect: good };
    },
    early: (strip, now) => !!strip && !strip.miss && now < strip.open,
    miss: (strip, now) => strip && Object.assign(strip, { miss: now, shut: now + 0.25 }),
    // How much harder the last blow of a string is, the longer the string.
    blow: (path, ends) => (ends ? 1 + 0.24 * Math.max(0, path.length - 2) : 1),
  };
}
