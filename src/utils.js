import { rng } from './rng.js';

/**
 * Wrap a value within [0, max).
 * Used to keep all entities within the canvas bounds.
 */
export function wrap(val, max) {
  if (val < 0)   return val + max;
  if (val >= max) return val - max;
  return val;
}

/**
 * Circle-circle collision test.
 * Both objects must have {x, y, radius} properties.
 */
export function circleCollide(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist < a.radius + b.radius;
}

/**
 * Euclidean distance between two {x, y} points.
 */
export function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Random float in [min, max).
 */
export function randomRange(min, max) {
  return min + rng() * (max - min);
}

/**
 * Random integer in [min, max] (inclusive).
 */
export function randomInt(min, max) {
  return Math.floor(randomRange(min, max + 1));
}

/**
 * Convert degrees to radians.
 */
export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Linearly interpolate between a and b by t ∈ [0, 1].
 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Clamp value between min and max.
 */
export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}
