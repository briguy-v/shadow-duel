# scoring

**Responsibility:** adding up. What is worth something, and how much, comes from the game.

| Export | What it does |
| --- | --- |
| `createStyle(config)` → `{ fresh, award(s, name, points), tick(s, dt), letter(heat), grade(points, par), better(a, b), warm }` | Points that shrink when you repeat yourself and grow while you are hot. Settings: `DEFAULT_STYLE` (how fast heat drains, what a repeat costs, the letters) |
| `parFor(times, share)` → `{ total, splits }` | A target nobody has set yet |
| `paceAgainst(target, { splits, elapsed })` → `{ left, delta }` | How far ahead or behind, over several rooms |
| `addTo(tally, score)`, `clock(seconds)` | Running totals; `3:07` |

A score is one plain object, `{ points, heat, recent, popups, grade }`: one per player, or one shared by a team.
