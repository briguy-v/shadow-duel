import test from 'node:test';
import assert from 'node:assert/strict';
import { DOCUMENTS, ROOMS } from '../src/levels/index.js';
import { validate } from '../src/levels/format.js';

for (const room of DOCUMENTS) test(`${room.name} is a valid room`, () => assert.deepEqual(validate(room).errors, []));

test('every room compiles with a start, an exit and solid ground', () => {
  for (const room of ROOMS) assert.ok(room.spawn && room.exit && room.solids.length > 0, room.name);
});

test('smooth ground is made of convex slices, and big rooms have room around them', () => {
  for (const room of ROOMS) {
    assert.ok(room.w >= room.playfield.x + room.playfield.width && room.h >= room.playfield.height, room.name);
    for (const { poly, smooth } of room.solids) {
      if (!smooth) continue;
      const turns = poly.map((a, i) => {
        const b = poly[(i + 1) % poly.length],
          c = poly[(i + 2) % poly.length];
        return Math.sign(Math.round((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)));
      });
      assert.ok(!(turns.includes(1) && turns.includes(-1)), `${room.name} has a dented slice`);
    }
  }
});
