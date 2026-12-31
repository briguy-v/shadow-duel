// A run is its seed, what was held down when it began, and every command with the tick it came on.
// Played back on the same ticks it is the same run.
//   head     anything to keep with it (seed, level, settings)
//   events   [tick, command, detail, lag?]; lag is how long after the frame the press really came
export function createTape() {
  let run = null;
  return {
    begin: (head) => (run = { ...head, events: [] }),
    note(tick, command, detail, lag) {
      if (run) run.events.push(lag ? [tick, command, detail, lag] : [tick, command, detail]);
    },
    get run() {
      return run;
    },
    // Hands over what was recorded, and stops.
    end() {
      const done = run;
      run = null;
      return done;
    },
  };
}
// Everything on the tape up to this tick, from place `next` on. Returns the new place.
export function playTape(events, next, tick, perform) {
  while (next < events.length && events[next][0] <= tick) {
    const [, command, detail, lag = 0] = events[next++];
    perform(command, detail, lag);
  }
  return next;
}
