# maps

**Responsibility:** turning maps people can write or draw into geometry a game can play. It knows what ground is; what everything else in a map *does* is up to the `kinds` you give it.

One map has three forms:

| Form | For | Looks like |
| --- | --- | --- |
| room | writing in a file | `{ name, time, map: [rows of letters], tracks, forms, decor, … }` |
| document | tools, saving | `{ name, tiles: [ground only], objects: [{ kind, c, r, toC?, toR? }], forms, … }` |
| level | playing | `{ solids, oneways, crumbles, springs, edges, looks, movers, …, w, h, playfield }` |

| Export | What it does |
| --- | --- |
| `createMaps(config)` | Everything below, for one game's letters and things. The config is described at the top of `maps.js` |
| `.readRoom(room)` / `.writeRoom(doc)` | room → document, and back |
| `.compile(doc)` | document → level |
| `.blank(name, cols, rows)`, `.parseTiles(doc)`, `.setCell`, `.getCell`, `.paintRect` | For editors |
| `.reachable(tiles, from, closed?)` → `{ has({c, r}), size }` | Is there a way through |
| `.kinds`, `.letters`, `.glyphs` | What there is to place |
| `addForms`, forms list in `forms.js` | Smooth ground: ramp, hill, wave, bowl, pipe, arch, disc, beam, rail |
| `MACHINES` | Kinds that come with it: moving platform, wheel, seesaw, rope, ring, trolley, boulder, pull and gate |
| `Brush` | Drawing a map with code: `.rect .led .form .track .deco .grass .rope .flip .crop .room` |
| `SETS` | Forty-odd set pieces: `SETS.windmill(brush, column, floor)` → `{ w, off, s }` |

```js
const maps = createMaps({
  glyphs: { '@': 'start', c: 'cat' },
  kinds: { start: (level, at) => (level.start = at), cat: (level, at) => level.cats.push(at) },
  lists: ['cats'],
});
const level = maps.compile(maps.readRoom(room));
```
