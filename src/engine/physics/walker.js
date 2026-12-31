import { overlay } from '../core/index.js';
import { settle } from './space.js';

// Somebody who runs, jumps, slides down walls and comes up through thin ledges. Enough for most
// games as it is; Timestrike has its own, much longer one.
export const DEFAULT_WALKER = {
  speed: 220,
  accel: 1500,
  airAccel: 900,
  friction: 12,
  gravity: 900,
  terminal: 720,
  jump: 390,
  coyote: 0.09, // seconds after leaving a ledge that a jump still counts
  buffer: 0.1, // seconds before landing that one is remembered
  wallSlide: 80,
  wallKick: 230,
};
export function createWalker({ space, momentum, config = {} }) {
  const k = overlay(DEFAULT_WALKER, config);
  const make = (x, y, more = {}) => ({
    x,
    y,
    vx: 0,
    vy: 0,
    r: 10,
    face: 1,
    onGround: false,
    wall: 0,
    normal: { x: 0, y: -1 },
    coyote: 0,
    buffer: 0,
    ...more,
  });
  // want: { way: -1 to 1, jump: pressed this tick, hold: still down }
  function step(b, want, place, dt) {
    b.buffer = want.jump ? k.buffer : Math.max(0, b.buffer - dt);
    b.coyote = b.onGround ? k.coyote : Math.max(0, b.coyote - dt);
    if (want.way) b.face = Math.sign(want.way);
    if (b.onGround) momentum.groundMotion(b, b.normal, want.way, k.accel, k.speed, k.friction, dt);
    else if (want.way) b.vx = momentum.approachVelocity(b.vx, want.way, k.airAccel, k.speed, dt);
    if (b.buffer > 0 && (b.coyote > 0 || b.wall)) {
      if (!(b.coyote > 0)) b.vx = -b.wall * k.wallKick;
      b.vy = -k.jump;
      b.onGround = false;
      b.buffer = b.coyote = 0;
    }
    if (!b.onGround) b.vy = momentum.gravity(b.vy, k.gravity * (want.hold && b.vy < 0 ? 0.6 : 1), dt, k.terminal);
    if (b.wall && want.way === b.wall && b.vy > k.wallSlide) b.vy = k.wallSlide;
    const feet = b.y + b.r;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const rest = settle(b, [...space.near(place, b.x, b.y)]);
    // Thin ledges only stop feet that were above them.
    for (const { poly } of place.oneways || []) {
      const top = poly[0].y;
      if (b.vy < 0 || want.drop || b.x < poly[0].x || b.x > poly[1].x) continue;
      if (feet > top + 3 || b.y + b.r < top) continue;
      b.y = top - b.r;
      b.vy = 0;
      Object.assign(rest, { ground: poly, normal: { x: 0, y: -1 } });
    }
    // A hair above the floor is still on it.
    if (!rest.ground && b.onGround && b.vy >= 0 && space.solidAt(place, b.x, b.y + 2.5, b.r)) {
      b.y += 2.5;
      Object.assign(rest, settle(b, [...space.near(place, b.x, b.y)]));
    }
    b.onGround = !!rest.ground;
    b.normal = rest.normal || { x: 0, y: -1 };
    b.wall = rest.wall;
  }
  return { make, step, config: k };
}
