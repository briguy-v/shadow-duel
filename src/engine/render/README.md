# render

**Responsibility:** putting things on a 2D canvas. It only reads what it is given.

| Export | What it does |
| --- | --- |
| `createPen(ctx)` → `{ line, tracePoly, boxShape, drawStar, ring, limb, splash, particle, unravel }` | Small shapes. `ring(x, y, left, ink)` is the timer that empties; `unravel` turns a ragdoll into rising squares |
| `createFigure(ctx, pen)` → `figure(who, time, { ink, edge, hat })` | A silhouette that runs, jumps, punches and kicks |
| `createScenery({ ctx, view, scene, themes?, targets?, extra? })` | Stone patterns, two layers of background, weather, growth along edges, windows, set dressing |
| `THEMES` (24), `PLAIN`, `TARGETS` | Add a theme by adding an entry: `{ ...THEMES, moon: { sky, stone, lit, ledge, weave, far, near } }` |
| `extra: (ctx, scene) => ({ kind(x, y, w, h, more) {…} })` | Add or replace set dressing |
| `aimCamera(at, field, view, { across, down, ahead })` | Where the camera should be |
| `burstInto`, `sparksInto`, `stepParticles` | Bits. Chance here is `Math.random`, so it must never decide anything |

`scene` is read as things are drawn: `{ place, x, y, time, plain }`, where `place` is a level with `theme`, `playfield`, `edges` and `decor`.
