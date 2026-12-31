// A copy of `base` with `changes` laid over it, as deep as plain objects go. Anything else
// (arrays, functions, numbers) is replaced whole.
const plain = (v) => !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
export function overlay(base, changes) {
  if (!plain(base) || !plain(changes)) return changes === undefined ? base : changes;
  const out = { ...base };
  for (const [key, value] of Object.entries(changes)) out[key] = overlay(base[key], value);
  return out;
}
