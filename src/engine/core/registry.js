import { overlay } from './overlay.js';

// A list of things by name, that can be added to and changed from outside.
//   what      the word used in error messages
//   defaults  laid under every entry
//   needs     names of fields nobody may leave out
export function createRegistry(what, { defaults = {}, needs = [] } = {}) {
  const entries = {};
  return {
    entries, // by id, in the order they were added
    define(id, data) {
      const missing = needs.filter((key) => data[key] === undefined);
      if (missing.length) throw Error(`${what} "${id}" needs ${missing.join(', ')}`);
      return (entries[id] = { ...overlay(defaults, data), id });
    },
    // Change part of one that is already there.
    extend(id, changes) {
      if (!entries[id]) throw Error(`no ${what} "${id}" to change`);
      return (entries[id] = overlay(entries[id], changes));
    },
    get: (id) => entries[id],
    has: (id) => Object.hasOwn(entries, id),
    ids: () => Object.keys(entries),
    all: () => Object.values(entries),
  };
}
