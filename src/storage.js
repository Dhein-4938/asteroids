/**
 * storage.js — thin localStorage abstraction.
 *
 * In the browser, wraps localStorage directly.
 * In Node.js environments (simulator), localStorage is undefined — falls back
 * to no-op stubs so the module graph loads without crashing.
 *
 * Use makeMemoryStorage() to inject an in-memory store for headless tests.
 */

const _ls = typeof localStorage !== 'undefined'
  ? localStorage
  : { getItem: () => null, setItem: () => {} };

export const storage = {
  get: (key) => _ls.getItem(key),
  set: (key, val) => _ls.setItem(key, val),
};

export function makeMemoryStorage() {
  const m = {};
  return { get: k => m[k] ?? null, set: (k, v) => { m[k] = v; } };
}
