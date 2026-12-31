# physics

**Responsibility:** what is solid, and how round bodies move among it. Units are pixels and seconds; y goes down.

| Shape of data | |
| --- | --- |
| place | `{ w, h, solids: [{ poly: [{x, y}, …] }], oneways?: [{ poly }] }`. Polygons are convex |
| body | `{ x, y, vx, vy, r }` |

| Export | What it does |
| --- | --- |
| `createSpace({ cell })` → `{ index(place), near(place, x, y), solidAt(place, x, y, r) }` | A grid over the solids. Call `index` again after they change |
| `circlePoly(x, y, r, poly, bounds?)` → `{ depth, normal }` or null | One circle against one polygon, at any angle |
| `settle(body, shapes, { passes, bounce, each })` → `{ ground, normal, wall }` | Pushes a body out and takes away only the speed that went into the surface |
| `createMomentum(config)` | `groundMotion` (running, on any slope), `gravity`, `drag`, `tether` and `swing` (ropes), `approachVelocity`. Adds to speed, never resets it |
| `createWalker({ space, momentum, config })` → `{ make(x, y), step(body, want, place, dt) }` | Somebody who runs, jumps, slides down walls and kicks off them. `want` is `{ way, jump, hold, drop }`. Settings: `DEFAULT_WALKER` |
| `createRagdolls({ tick, gravity, near, size, hows })` → `{ fall(body, how, away), step(ragdoll, dt), limp }` | Eleven joints that settle on the ground. `hows` lists the ways to go: `DEFAULT_FALLS` |

`config` objects are read while the game runs, so a tuning panel can change them live.
