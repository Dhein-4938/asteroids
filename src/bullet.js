import {
  BULLET_SPEED, BULLET_RADIUS, BULLET_LIFETIME,
  NET_BULLET_RADIUS,
  CANVAS_W, CANVAS_H,
} from './constants.js';
import { wrap, degToRad } from './utils.js';

export class Bullet {
  /**
   * @param {number} x      - spawn x (ship nose)
   * @param {number} y      - spawn y
   * @param {number} angle  - direction in degrees (ship.angle)
   * @param {number} shipVx - inherit ship velocity for realistic feel
   * @param {number} shipVy
   * @param {'laser'|'net'} tool
   */
  constructor(x, y, angle, shipVx = 0, shipVy = 0, tool = 'laser') {
    const rad   = degToRad(angle);
    this.tool   = tool;
    this.x      = x;
    this.y      = y;
    this.vx     = Math.cos(rad) * BULLET_SPEED + shipVx * 0.5;
    this.vy     = Math.sin(rad) * BULLET_SPEED + shipVy * 0.5;
    this.radius = tool === 'net' ? NET_BULLET_RADIUS : BULLET_RADIUS;
    this.life   = BULLET_LIFETIME;
    this.dead   = false;
    this.piercing = false; // set to true for railgun shots
  }

  update(dt) {
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }

    this.x = wrap(this.x + this.vx * dt, CANVAS_W);
    this.y = wrap(this.y + this.vy * dt, CANVAS_H);
  }

  draw(ctx) {
    if (this.dead) return;
    // Fade out in last 10 frames
    const alpha = this.life < 10 ? this.life / 10 : 1;
    ctx.save();
    ctx.globalAlpha = alpha;

    if (this.tool === 'net') {
      // Net: draw a small hexagon ring
      ctx.strokeStyle = '#68d391';
      ctx.lineWidth   = 2;
      ctx.shadowColor = '#68d391';
      ctx.shadowBlur  = 6;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = this.radius * 0.65;
        if (i === 0) ctx.moveTo(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r);
        else         ctx.lineTo(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#7eb8f7';
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
