/**
 * events.js — lightweight in-process event emitter
 *
 * Events emitted by main.js / engine.js:
 *   'asteroid:destroyed'      { size, type, tool, score }
 *   'ufo:destroyed'           {}
 *   'ship:killed'             { livesRemaining }
 *   'level:complete'          { level, score }
 *
 * Events emitted by lore.js:
 *   'lore:fragment_discovered' { nodeId, actId, threadId }
 *   'thread:complete'          { threadId }
 *   'clearance:promoted'       { from, to }
 *   'faction:interaction'      { factionId, contractId, outcome }
 *
 * Usage:
 *   import { on, off, emit } from './events.js';
 *   on('asteroid:destroyed', ({ size }) => { ... });
 */

const _listeners = new Map();

export function on(event, fn) {
  if (!_listeners.has(event)) _listeners.set(event, []);
  _listeners.get(event).push(fn);
}

export function off(event, fn) {
  const fns = _listeners.get(event);
  if (!fns) return;
  const idx = fns.indexOf(fn);
  if (idx !== -1) fns.splice(idx, 1);
}

export function emit(event, data = {}) {
  const fns = _listeners.get(event);
  if (fns) fns.forEach(fn => fn(data));
}
