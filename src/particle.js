import {
  PARTICLE_LIFETIME_MIN, PARTICLE_LIFETIME_MAX,
  PARTICLE_SPEED_MIN, PARTICLE_SPEED_MAX,
  PARTICLE_COUNT_LARGE, PARTICLE_COUNT_MEDIUM, PARTICLE_COUNT_SMALL,
  CANVAS_W, CANVAS_H,
} from './constants.js';
import { randomRange, wrap } from './utils.js';
import { rng } from './rng.js';

export class Particle {
  constructor(x, y, vx = 0, vy = 0, color = '#e8eaf0') {
    const speed = randomRange(PARTICLE_SPEED_MIN, PARTICLE_SPEED_MAX);
    const angle = randomRange(0, Math.PI * 2);
    this.x      = x;
    this.y      = y;
    this.vx     = Math.cos(angle) * speed + vx * 0.3;
    this.vy     = Math.sin(angle) * speed + vy * 0.3;
    this.life   = randomRange(PARTICLE_LIFETIME_MIN, PARTICLE_LIFETIME_MAX);
    this.maxLife= this.life;
    this.color  = color;
    this.dead   = false;
    this.length = randomRange(2, 6); // line segment length
  }

  update(dt) {
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    this.x = wrap(this.x + this.vx * dt, CANVAS_W);
    this.y = wrap(this.y + this.vy * dt, CANVAS_H);
    // Slight damping
    this.vx *= 0.98;
    this.vy *= 0.98;
  }

  draw(ctx) {
    if (this.dead) return;
    const alpha = this.life / this.maxLife;
    const angle = Math.atan2(this.vy, this.vx);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = this.color;
    ctx.lineWidth   = 1.5;
    ctx.translate(this.x, this.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(this.length, 0);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Spawn an explosion burst at (x, y).
 * @param {'large'|'medium'|'small'} size  - asteroid size
 * @param {number} vx - source velocity (inherited partially)
 * @param {number} vy
 * @param {string} color
 */
export function spawnExplosion(x, y, size, vx = 0, vy = 0, color = '#a0aec0') {
  const counts = {
    large:  PARTICLE_COUNT_LARGE,
    medium: PARTICLE_COUNT_MEDIUM,
    small:  PARTICLE_COUNT_SMALL,
    ship:   16,
  };
  const count = counts[size] ?? 8;
  const particles = [];
  for (let i = 0; i < count; i++) {
    particles.push(new Particle(x, y, vx, vy, color));
  }
  return particles;
}

/**
 * Floating credit text shown when a resource drop is collected.
 */
export class FloatingText {
  constructor(x, y, amount, color, large = false) {
    this.x       = x;
    this.y       = y;
    this.text    = `+\u20a1${amount}`;
    this.color   = color;
    this.large   = large;   // net = large/bright, laser = small/dim
    this.life    = 70;
    this.maxLife = 70;
    this.dead    = false;
  }

  update(dt) {
    this.life -= dt;
    this.y    -= 0.8 * dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    if (this.dead) return;
    const alpha = (this.life / this.maxLife) * (this.large ? 1.0 : 0.45);
    ctx.save();
    ctx.globalAlpha  = alpha;
    ctx.font         = this.large
      ? '9px "Press Start 2P", monospace'
      : '6px "Press Start 2P", monospace';
    ctx.fillStyle    = this.color;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

/**
 * Combo multiplier pop text — larger, faster-fading than FloatingText.
 * Shown briefly above the ship when streak tier increases.
 */
export class ComboText {
  constructor(x, y, mult, color = '#e8eaf0') {
    this.x       = x;
    this.y       = y;
    this.text    = `${mult}\u00d7`;
    this.color   = color;
    this.life    = 50;
    this.maxLife = 50;
    this.dead    = false;
  }

  update(dt) {
    this.life -= dt;
    this.y    -= 0.6 * dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    if (this.dead) return;
    const alpha = this.life / this.maxLife;
    ctx.save();
    ctx.globalAlpha  = alpha;
    ctx.font         = '11px "Press Start 2P", monospace';
    ctx.fillStyle    = this.color;
    ctx.shadowColor  = this.color;
    ctx.shadowBlur   = 10;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.text, this.x, this.y);
    ctx.shadowBlur   = 0;
    ctx.restore();
  }
}

/**
 * Spawn thrust trail particles behind the ship.
 */
export function spawnThrustParticles(x, y, angle, vx, vy) {
  // Emit 1-2 particles per frame from the engine nozzle
  const count  = rng() < 0.5 ? 1 : 2;
  const rad    = (angle + 180) * (Math.PI / 180); // behind ship
  const spread = 0.4;
  const particles = [];
  for (let i = 0; i < count; i++) {
    const a     = rad + randomRange(-spread, spread);
    const speed = randomRange(1.5, 3.5);
    const p     = new Particle(x, y, Math.cos(a) * speed, Math.sin(a) * speed, '#ff8c00');
    p.life    = randomRange(8, 18);
    p.maxLife = p.life;
    particles.push(p);
  }
  return particles;
}
