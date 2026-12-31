# Room editor

**Responsibility:** making rooms without writing them. It fills the window over the game, and what it makes is the same document every other room is compiled from.

| File | |
| --- | --- |
| `catalog.js` | What there is to put in a room, by drawer. A new thing is one line here and a kind in `levels/format.js` |
| `document.js` | Everything that can be done to a room, without a screen: put, move, remove, resize, clean, settings. Tested by `test/editor.test.js` |
| `paint.js` | Draws a compiled room at any size, on any canvas (`createPainter(ctx)`), with `engine/render` |
| `sprites.js` | Pictures of people and things, taken of the game itself |
| `shelf.js` | Rooms kept in this browser, and a room as text for the code |
| `editor.js` | The window: pointer, keys, drawers, undo |

Fields a room has beyond its map: `theme`, `who` (or anyone), `mission`, `initialTime`, `tip`, `ropes`, `rival`. A person with `key: true` carries one; put in a STAR as well, and the portal wants both.

SHARE → COPY AS A ROOM FOR THE CODE gives text to paste into a character's `rooms.js` or a book in `src/levels`.
