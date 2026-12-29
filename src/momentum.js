import { PHYS, TUNING } from './config.js';

// Independent momentum module. Inputs, collisions and rope supply forces/constraints;
// transitions never reset velocity. Friction applies only on a supporting surface.
export const Momentum = Object.freeze({
  smooth(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  },
  // Frame derived from the actual contact normal: right-facing tangent and
  // supporting normal. This applies to *any* polygon edge, at any angle.
  groundFrame(normal) {
    const mag = Math.hypot(normal.x, normal.y) || 1;
    const nx = normal.x / mag,
      ny = normal.y / mag;
    return { t: { x: -ny, y: nx }, n: { x: nx, y: ny }, grade: Math.atan2(nx, -ny) };
  },
  // Surface-relative drive. Acceleration, friction and the speed cap are
  // applied to tangential velocity, never to world-space X alone.
  groundMotion(body, normal, direction, accel, maxSpeed, friction, dt, sliding = false) {
    const frame = this.groundFrame(normal),
      t = frame.t;
    let v = body.vx * t.x + body.vy * t.y;
    if (sliding) {
      v = this.drag(v, friction, dt) + PHYS.gravityRelease * PHYS.gravityCoefficient * 0.75 * t.y * dt;
      v = Math.max(-640, Math.min(640, v));
    } else if (direction) {
      const uphill = Math.max(0, -direction * t.y);
      const drive = accel * t.x * (1 - PHYS.slopeAccelerationPenalty * uphill);
      const cap = maxSpeed * (1 - PHYS.slopeSpeedPenalty * uphill);
      const candidate = v + direction * drive * dt;
      // Rope or other propulsion may exceed running speed; preserve overspeed.
      v = Math.abs(v) > cap && Math.sign(v) === direction ? v : Math.max(-cap, Math.min(cap, candidate));
    } else {
      v = this.drag(v, friction, dt);
      if (Math.abs(v) < 3) v = 0;
    }
    // Too steep to stand on: the ground hands you back to gravity.
    if (normal.y > -0.6 && !sliding) v += PHYS.gravityRelease * PHYS.gravityCoefficient * t.y * dt;
    // Speed won on a slope wears off on the flat.
    if (Math.abs(v) > 440 && Math.abs(t.y) < 0.2) v -= (v - Math.sign(v) * 440) * 1.6 * dt;
    body.vx = v * t.x;
    body.vy = v * t.y;
    return { tangentSpeed: v, grade: frame.grade };
  },
  approachVelocity(v, dir, accel, max, dt) {
    return Math.max(-max, Math.min(max, v + dir * accel * dt));
  },
  drag(v, k, dt) {
    return Math.abs(v) < 0.5 ? 0 : v * Math.exp(-k * dt);
  },
  gravity(v, g, dt, max) {
    return Math.min(max, v + g * dt);
  },
  // Removes only radial extension. Tangential velocity is untouched.
  tether(body, rope) {
    const dx = body.x - rope.x,
      dy = body.y - rope.y,
      d = Math.hypot(dx, dy);
    if (d <= rope.length || d < 0.0001) return false;
    const nx = dx / d,
      ny = dy / d,
      stretch = d - rope.length;
    body.x -= nx * stretch;
    body.y -= ny * stretch;
    const separating = body.vx * nx + body.vy * ny;
    if (separating > 0) {
      body.vx -= separating * nx;
      body.vy -= separating * ny;
    }
    return true;
  },
  swing(body, rope, dir, dt) {
    const dx = body.x - rope.x,
      dy = body.y - rope.y,
      d = Math.hypot(dx, dy);
    if (d < 0.0001 || d < rope.length - 2 || !dir) return;
    const tx = -dy / d,
      ty = dx / d;
    // Directional pumping is strictly tangential and never acts as a brake.
    const aim = Math.sign(tx * dir);
    if (aim) {
      const pump = 175 * (TUNING.horizontalControl / 100);
      body.vx += tx * aim * pump * dt;
      body.vy += ty * aim * pump * dt;
    }
  },
});
