import { createStore } from '../engine/core/index.js';
import { compile, writeRoom } from '../levels/format.js';
import { LAB, ROOMS } from '../levels/index.js';
import { clean } from './document.js';

// Rooms made here and kept in this browser. In the game they come after everybody else's.
const KEY = 'shadowduel_custom_levels_v1',
  MOST = 80,
  store = createStore();
export let saved = [];
const attempt = (raw) => {
  try {
    return clean(raw);
  } catch {
    return null;
  }
};
export function readShelf() {
  const list = store.read(KEY);
  saved = (Array.isArray(list) ? list : []).slice(0, MOST).map(attempt).filter(Boolean);
  offer();
}
function offer() {
  ROOMS.length = LAB + 1;
  for (const doc of saved) ROOMS.push({ ...compile(doc), saved: true });
}
// Returns the kept copy, or a sentence saying why it was not kept.
export function keep(doc) {
  const copy = clean(doc);
  copy.id ||= 'room-' + Date.now().toString(36);
  const i = saved.findIndex((s) => s.id === copy.id);
  if (i < 0 && saved.length >= MOST) return `${MOST} rooms is as many as fit. Delete one first.`;
  if (i >= 0) saved[i] = copy;
  else saved.push(copy);
  offer();
  return store.write(KEY, saved) ? copy : 'This browser would not store it. Use SAVE A FILE instead.';
}
export function drop(id) {
  saved = saved.filter((s) => s.id !== id);
  store.write(KEY, saved);
  offer();
}
// A room as text that can be pasted into a file of rooms (src/levels or a character's rooms.js).
export function asSource(doc) {
  const { map, ...room } = writeRoom(clean(doc)),
    lines = Object.entries(room).map(([key, value]) => `  ${key}: ${JSON.stringify(value)},`);
  return `{\n${lines.join('\n')}\n  map: String.raw\`\n${map.join('\n')}\n\`,\n},\n`;
}
