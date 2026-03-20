import { CANVAS_W, CANVAS_H } from './constants.js';
import { randomRange } from './utils.js';
import { Asteroid } from './asteroid.js';

const HULK_VERTICES   = 14;
const HULK_JAGGEDNESS = 0.6;

let _nextHulkId = 0;

export class Hulk {
  constructor(x, y) {
    this.id       = _nextHulkId++;
    this.x        = x;
    this.y        = y;
    this.radius   = 55;
    this.hp       = 3;
    this.dead     = false;
    this.hitFlash = 0;
    this.score    = 300;
    this.vx       = 0;
    this.vy       = 0;

    // Pre-generate jagged polygon offsets
    this._offsets = Array.from({ length: HULK_VERTICES }, () =>
      1 - randomRange(0, HULK_JAGGEDNESS)
    );
  }

  update(dt) {
    if (this.hitFlash > 0) this.hitFlash -= dt;
  }

  draw(ctx) {
    const r    = this.radius;
    const step = (Math.PI * 2) / HULK_VERTICES;

    ctx.save();
    ctx.translate(this.x, this.y);

    // Outer dashed polygon
    ctx.beginPath();
    for (let i = 0; i < HULK_VERTICES; i++) {
      const angle = i * step;
      const rad   = r * this._offsets[i];
      if (i === 0) ctx.moveTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
      else         ctx.lineTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
    }
    ctx.closePath();
    ctx.strokeStyle = this.hitFlash > 0 ? '#ffffff' : '#94a3b8';
    ctx.lineWidth   = 2;
    ctx.setLineDash([6, 4]);
    ctx.shadowColor = '#f6a623';
    ctx.shadowBlur  = 6;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur  = 0;

    // Inner polygon at 60% radius for depth
    ctx.beginPath();
    for (let i = 0; i < HULK_VERTICES; i++) {
      const angle = i * step;
      const rad   = r * this._offsets[i] * 0.6;
      if (i === 0) ctx.moveTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
      else         ctx.lineTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
    }
    ctx.closePath();
    ctx.strokeStyle = this.hitFlash > 0 ? 'rgba(255,255,255,0.4)' : 'rgba(148,163,184,0.35)';
    ctx.lineWidth   = 1;
    ctx.stroke();

    ctx.restore();
  }

  /** Returns 5 medium asteroids spread at 72° intervals. */
  split() {
    const children = [];
    for (let i = 0; i < 5; i++) {
      const angle = (360 / 5) * i;
      const child = new Asteroid(this.x, this.y, 'medium', angle);
      child.vx *= 1.4;
      child.vy *= 1.4;
      children.push(child);
    }
    return children;
  }

  clone() {
    const h = Object.create(Hulk.prototype);
    Object.assign(h, this);
    h._offsets = [...this._offsets];
    return h;
  }
}

/**
 * Spawn `count` hulks avoiding the safe zone around (cx, cy).
 */
export function spawnHulks(count, cx, cy, safeRadius) {
  const hulks = [];
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = randomRange(80, CANVAS_W - 80);
      y = randomRange(80, CANVAS_H - 80);
    } while (Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) < safeRadius);
    hulks.push(new Hulk(x, y));
  }
  return hulks;
}
