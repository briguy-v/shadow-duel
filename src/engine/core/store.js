// Things kept in this browser. Storage can be full or forbidden: then a write returns false, a
// read returns null, and the game goes on.
export function createStore(storage = globalThis.localStorage, prefix = '') {
  const attempt = (job) => {
    try {
      return job();
    } catch {
      return null;
    }
  };
  return {
    read: (key) => attempt(() => JSON.parse(storage.getItem(prefix + key))),
    write: (key, value) =>
      !!attempt(() => {
        storage.setItem(prefix + key, JSON.stringify(value));
        return true;
      }),
    drop: (key) => attempt(() => storage.removeItem(prefix + key)),
  };
}
