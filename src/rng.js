/**
 * rng.js — seeded PRNG for gameplay determinism.
 *
 * Uses mulberry32: fast, single 32-bit state, excellent distribution.
 *
 * When _state is null, rng() falls through to Math.random() so all
 * existing normal-play behaviour is unchanged until initRNG() is called.
 *
 * Usage:
 *   import { initRNG, rng, dailySeed } from './rng.js';
 *
 *   // Daily challenge — same field for everyone on the same UTC day:
 *   initRNG(dailySeed());
 *
 *   // Normal run with per-session entropy:
 *   initRNG(Date.now());
 *
 *   // Revert to Math.random() (default / title screen):
 *   resetRNG();
 */

let _state = null;

/** Seed the PRNG. Call once before startGame() for a deterministic run. */
export function initRNG(seed) {
  _state = seed >>> 0; // coerce to unsigned 32-bit integer
}

/** Revert to Math.random() (cosmetic / title screen usage). */
export function resetRNG() {
  _state = null;
}

/**
 * Returns a float in [0, 1).
 * When unseeded, delegates to Math.random() for backwards compatibility.
 */
export function rng() {
  if (_state === null) return Math.random();
  // mulberry32
  _state = (_state + 0x6D2B79F5) >>> 0;
  let t = Math.imul(_state ^ (_state >>> 15), 1 | _state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Returns today's UTC date as an integer seed (YYYYMMDD).
 * All players on the same calendar day get the same seed.
 */
export function dailySeed() {
  const d = new Date();
  return (
    d.getUTCFullYear() * 10000 +
    (d.getUTCMonth() + 1) * 100 +
    d.getUTCDate()
  );
}
