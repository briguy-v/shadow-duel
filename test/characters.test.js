import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS } from '../src/characters/index.js';
import { HAND_MOVES, LABELS, STRINGS } from '../src/characters/boxer/hands.js';
import { strayed } from '../src/engine/characters/index.js';

for (const one of Object.values(FIGHTERS))
  test(`${one.name} is complete`, () => {
    assert.match(one.ink, /^#[0-9a-f]{6}$/);
    assert.equal(one.rooms.length, 30);
    assert.ok(one.rooms.every((room) => room.who === one.id && room.quest));
    if (one.kit)
      assert.deepEqual(
        strayed(one.kit).filter((path) => !'PE'.includes(path[0])),
        [],
      );
  });

test('every string of the hands ends in a move that exists and has a name', () => {
  for (const [path, move] of Object.entries(STRINGS)) assert.ok(HAND_MOVES[move] && LABELS[move], path);
});
