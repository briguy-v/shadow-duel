// A fixed step: however fast the screen is, the game moves in equal ticks, so the same input always
// gives the same result. Drawing happens once a frame, after the ticks.
//   step      seconds to a tick
//   tick      (step) => moves the game on
//   draw      (delta) => draws it
//   before    (delta, now) => at the start of a frame
//   pace      () => how fast time runs: 1 as it is, 0 not at all
//   maxFrame  a longer frame than this is counted as this long
//   maxTicks  most ticks to a frame, times the pace
export function createLoop({ step = 1 / 120, tick, draw, before, pace = () => 1, maxFrame = 0.05, maxTicks = 8 }) {
  let last = 0,
    pending = 0,
    stopped = false;
  const frame = (now) => {
    if (stopped) return;
    const delta = Math.min(maxFrame, (now - (last || now)) / 1000);
    last = now;
    before?.(delta, now);
    const speed = pace();
    pending += delta * speed;
    for (let i = 0; pending >= step && i < maxTicks * Math.max(1, speed); i++) {
      tick(step);
      pending -= step;
    }
    draw?.(delta);
    requestAnimationFrame(frame);
  };
  return {
    start() {
      stopped = false;
      requestAnimationFrame(frame);
    },
    stop: () => (stopped = true),
  };
}
