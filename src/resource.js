import { CANVAS_W, CANVAS_H, MAGNETISM_RADIUS, MAGNETISM_FORCE, RESOURCE_BLINK_THRESHOLD } from './constants.js';
import { wrap, randomRange, distance } from './utils.js';

const RESOURCE_LIFETIME    = 420; // frames before fade (~7 seconds)
const RESOURCE_FADE_FRAMES = 30;
const DRIFT_SPEED          = 0.4;

export class ResourceDrop {
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} credits  - credit value of this drop
   * @param {string} color    - matches asteroid type color
   * @param {string} tool     - 'laser' | 'net' — determines visual size
   */
  constructor(x, y, credits, color, tool = 'laser') {
    this.x       = x;
    this.y       = y;
    this.credits = credits;
    this.color   = color;
    this.radius  = tool === 'net' ? 10 : 6;
    this.dead    = false;
    this.life    = RESOURCE_LIFETIME;
    this._leanAngle = 0;

    const angle = randomRange(0, Math.PI * 2);
    this.vx = Math.cos(angle) * DRIFT_SPEED;
    this.vy = Math.sin(angle) * DRIFT_SPEED;
  }

  update(dt, ship) {
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }

    // Magnetism — pull toward ship when in range
    if (ship && distance(this, ship) < MAGNETISM_RADIUS) {
      const angle = Math.atan2(ship.y - this.y, ship.x - this.x);
      this.vx += Math.cos(angle) * MAGNETISM_FORCE * dt;
      this.vy += Math.sin(angle) * MAGNETISM_FORCE * dt;
      this._leanAngle = angle;
    } else {
      this._leanAngle = 0;
    }

    this.x = wrap(this.x + this.vx * dt, CANVAS_W);
    this.y = wrap(this.y + this.vy * dt, CANVAS_H);
  }

  draw(ctx) {
    if (this.dead) return;

    // Blink warning when life is low
    if (this.life < RESOURCE_BLINK_THRESHOLD) {
      const blinkOn = Math.floor(this.life / 8) % 2 === 0;
      if (!blinkOn) return;
    }

    const alpha = this.life < RESOURCE_FADE_FRAMES
      ? this.life / RESOURCE_FADE_FRAMES
      : 1;

    const s = this.radius * 0.7; // half-size of diamond

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.x, this.y);

    // Lean toward ship when in range (subtle — max ±0.4 radians)
    if (this._leanAngle !== 0) {
      ctx.rotate(this._leanAngle);
    }

    // Glow
    ctx.shadowColor = this.color;
    ctx.shadowBlur  = 8;

    // Diamond shape
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s,  0);
    ctx.lineTo(0,  s);
    ctx.lineTo(-s, 0);
    ctx.closePath();

    ctx.strokeStyle = this.color;
    ctx.lineWidth   = 1.5;
    ctx.stroke();

    ctx.restore();
  }
}
