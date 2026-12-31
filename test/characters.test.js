import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS } from '../src/characters/index.js';
import { CALLS, HAND_MOVES, LABELS, STRINGS } from '../src/characters/boxer/hands.js';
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

test('anything of six keys or more ends in something great, and every great one has a string', () => {
  for (const one of Object.values(FIGHTERS)) {
    const does = one.kit
        ? Object.entries(one.kit).map(([path, q]) => [path, q.does, !!q.call])
        : Object.entries(STRINGS).map(([path, move]) => [path, move, !!CALLS[path]]),
      majors = Object.keys(one.majors);
    for (const [path, what, named] of does) if (path.length > 5 && named) assert.ok(majors.includes(what), `${one.name} ${path}`); // prettier-ignore
    for (const id of majors) {
      assert.ok(
        does.some(([path, what]) => what === id && path.length > 5),
        `${one.name} has no way to ${id}`,
      );
      const { rest, worth, instead } = one.majors[id];
      assert.ok(rest >= 10 && worth > 0 && instead, id);
    }
  }
});

test('every string of the hands ends in a move that exists and has a name', () => {
  for (const [path, move] of Object.entries(STRINGS)) {
    const { majors } = FIGHTERS.boxer;
    assert.ok((HAND_MOVES[move] || majors[move]) && LABELS[move], path);
  }
});
