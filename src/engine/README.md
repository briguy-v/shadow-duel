# Engines

Seven small engines that know nothing about Timestrike, or about each other except for `core`. Each is a folder with an `index.js` (use only that) and a README. Plain ES modules, no build step, no dependencies.

| Engine | Responsible for | Not responsible for |
| --- | --- | --- |
| [core](core/README.md) | Fixed-step loop, seeded chance, recording and playing back input, storage, registries, overriding settings | Knowing what a tick does |
| [physics](physics/README.md) | What is solid, pushing bodies out of it, momentum on slopes and ropes, a walking body, ragdolls | Damage, who dies |
| [maps](maps/README.md) | Text maps ⇄ editable documents → geometry; smooth ground, machines, set pieces | What a thing in the map does |
| [characters](characters/README.md) | Who can be played, strings of moves, their timing, rhythm combos | Hitting anybody |
| [ai](ai/README.md) | Seeing, finding the way, taking turns, moods, noticing habits | Moving bodies |
| [scoring](scoring/README.md) | Style points, grades, a clock over several rooms | What is worth points |
| [render](render/README.md) | Shapes, figures, particles, camera, painted scenery | What is where |

## How they fit together

Every engine is a function that takes what it needs and returns what it does:

```js
const space = createSpace({ cell: 80 });
const senses = createSenses({ solid: (x, y, r) => space.solidAt(place, x, y, r) });
const nav = createNav({ blocked: (place, x, y) => space.solidAt(place, x, y, 13) });
```

- **Nothing is kept inside.** State lives on objects you own (a `place`, a body, a strip, a score), so it can be cloned, saved, or kept twice for two players.
- **Anything can be replaced.** Pass a different function, or lay changes over the defaults: each engine exports them as `DEFAULT_…`, and `overlay(DEFAULT_WALKER, { jump: 500 })` changes only that.
- **Drawing never moves the game.** `render` only reads.

`examples/alley` is a whole other game made this way in one file. `src/game` is Timestrike: thin files such as `game/room/collision.js` or `game/foes/nav.js` hand its room to an engine, and everything particular to it is built on top.

`test/engine.test.js` fails if an engine imports anything from outside, or if one has no README.
