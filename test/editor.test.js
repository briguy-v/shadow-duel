import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/editor/catalog.js';
import {
  boxOf,
  clean,
  moveThing,
  putDecor,
  putForm,
  putObject,
  putSet,
  resize,
  sizeOf,
  starter,
  under,
} from '../src/editor/document.js';
import { compile, validate } from '../src/levels/format.js';
import { DOCUMENTS } from '../src/levels/index.js';

test('a new room can be finished, and says what opens its portal', () => {
  const doc = starter();
  assert.deepEqual(validate(doc).errors, []);
  putObject(doc, { type: 'object', id: 'ninja', stands: true }, { c: 20, r: 10 });
  doc.objects.at(-1).key = true;
  assert.equal(doc.objects.at(-1).r, 50, 'he stands on the floor');
  const { quest, ninjas } = compile(doc);
  assert.deepEqual(quest.keys, [0]);
  assert.equal(ninjas.length, 1);
  assert.ok(quest.star);
});
test('everything in every drawer can be put in a room, found, moved and compiled', () => {
  for (const item of ITEMS) {
    const doc = starter('TRY', 150, 90),
      a = { c: 40, r: 60 },
      b = { c: 56, r: 68 };
    if (item.type === 'tile') continue;
    const put = { object: putObject, track: putObject, form: putForm, decor: putDecor }[item.type];
    assert.equal(put ? put(doc, item, a, b) : putSet(doc, item.id, 75, 87), true, item.name);
    compile(doc);
    for (const list of ['objects', 'forms', 'decor'])
      doc[list].forEach((q, at) => {
        const { c, r, w, h } = boxOf(doc, { list, at });
        assert.ok([c, r, w, h].every(Number.isFinite) && w > 0 && h > 0, `${item.name} ${JSON.stringify(q)}`);
        moveThing(doc, { list, at }, 1, -1);
        assert.equal(boxOf(doc, { list, at }).c, c + 1);
      });
    if (item.type === 'object') assert.ok(under(doc, a.c + 1.5, doc.objects.at(-1).r + 0.5), item.name);
  }
});
test('any room of the game can be opened, resized and closed again', () => {
  for (const room of DOCUMENTS) {
    const doc = clean(room),
      { cols, rows } = sizeOf(doc);
    assert.deepEqual([cols, rows], [room.tiles[0].length, room.tiles.length], room.name);
    const was = compile(room),
      now = compile(doc);
    assert.equal(now.solids.length, was.solids.length, room.name);
    if (room.quest) assert.equal(now.quest.keys.length, room.quest.keys.length, room.name);
    resize(doc, cols + 12, rows + 9);
    resize(doc, cols, rows);
    assert.deepEqual(doc.forms, clean(room).forms, room.name);
    compile(doc);
  }
});
test('rubbish is refused, and what does not belong is left out', () => {
  assert.throws(() => clean({ hello: 1 }));
  const doc = clean({ ...starter(), name: '<b>HI</b>', objects: [{ kind: 'toString', c: 1, r: 1 }, { kind: 'ninja', c: 9, r: 9 }] }); // prettier-ignore
  assert.equal(doc.name, 'bHI/b');
  assert.equal(doc.objects.length, 1);
});
