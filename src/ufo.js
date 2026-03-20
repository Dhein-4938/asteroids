import {
  UFO_SIZES, UFO_BULLET_SPEED, UFO_SHOOT_INTERVAL,
  UFO_SINE_AMPLITUDE, UFO_SINE_FREQUENCY,
  UFO_CHARGE_FRAMES,
  CANVAS_W, CANVAS_H,
} from './constants.js';
import { wrap, randomRange } from './utils.js';
import { rng } from './rng.js';
import { Bullet } from './bullet.js';

export class UFO {
  /**
   * @param {'large'|'small'} size
   * @param {number} [side]  0 = enter from left, 1 = from right
   */
  constructor(size = 'large', side = null) {
    this.size   = size;
    const cfg   = UFO_SIZES[size];
    this.radius = cfg.radius;
    this.score  = cfg.score;
    this._accuracy = cfg.accuracy;

    this._side = side !== null ? side : (rng() < 0.5 ? 0 : 1);
    this.x  = this._side === 0 ? -this.radius * 2 : CANVAS_W + this.radius * 2;
    this.y  = randomRange(CANVAS_H * 0.15, CANVAS_H * 0.85);
    this._baseY = this.y;

    this.vx   = this._side === 0 ? UFO_SIZES[size].speed : -UFO_SIZES[size].speed;
    this._frame = 0;
    this._shootTimer = UFO_SHOOT_INTERVAL / 2; // shoot soon after spawn

    this.dead       = false;
    this.hp         = UFO_SIZES[size].hp;
    this.hitFlash   = 0;
    this._exited    = false;
    this._chargeTimer = 0; // frames remaining in charge telegraph (threat 5+, small UFO)
    this._charging  = false;
  }

  /**
   * @param {number} dt
   * @param {number} shipX
   * @param {number} shipY
   * @param {number} [threatLevel] - current threat level (0–5)
   */
  update(dt, shipX, shipY, threatLevel = 0) {
    if (this.dead) return;
    this._frame++;
    if (this.hitFlash > 0) this.hitFlash -= dt;

    // Sine-wave path
    this.x += this.vx * dt;
    this.y  = this._baseY + Math.sin(this._frame * UFO_SINE_FREQUENCY) * UFO_SINE_AMPLITUDE;

    // Exit detection
    if (this._side === 0 && this.x > CANVAS_W + this.radius * 2) this._exited = true;
    if (this._side === 1 && this.x < -this.radius * 2)           this._exited = true;

    // Charge telegraph for small UFOs at threat 5+
    const useCharge = this.size === 'small' && threatLevel >= 5;
    if (this._charging) {
      this._chargeTimer -= dt;
      if (this._chargeTimer <= 0) {
        this._charging = false;
        this._chargeTimer = 0;
        return this._spawnBullet(shipX, shipY);
      }
      return null; // still charging, no bullet yet
    }

    this._shootTimer--;
    if (this._shootTimer <= 0) {
      this._shootTimer = this.hp > 1 ? 140 : UFO_SHOOT_INTERVAL;
      if (useCharge) {
        // Start charge — bullet fires after UFO_CHARGE_FRAMES
        this._charging = true;
        this._chargeTimer = UFO_CHARGE_FRAMES;
        return null;
      }
      return this._spawnBullet(shipX, shipY);
    }
    return null;
  }

  _spawnBullet(shipX, shipY) {
    // Aim at ship with accuracy falloff
    const baseAngle = Math.atan2(shipY - this.y, shipX - this.x);
    const spread    = (1 - this._accuracy) * Math.PI;
    const angle     = baseAngle + randomRange(-spread, spread);
    const b = new Bullet(this.x, this.y, angle * (180 / Math.PI));
    b.vx = Math.cos(angle) * UFO_BULLET_SPEED;
    b.vy = Math.sin(angle) * UFO_BULLET_SPEED;
    return b;
  }

  draw(ctx) {
    if (this.dead) return;
    const r = this.radius;

    ctx.save();
    ctx.translate(this.x, this.y);

    // Charge telegraph: pulse red-orange while charging
    const chargeColor = '#f6a623';
    const baseColor   = this.size === 'large' ? '#68d391' : '#f6c90e';
    const chargeAlpha = this._charging ? (1 - this._chargeTimer / UFO_CHARGE_FRAMES) : 0;
    const strokeColor = this.hitFlash > 0 ? '#ffffff' : (this._charging ? chargeColor : baseColor);

    if (this._charging && chargeAlpha > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.strokeStyle = chargeColor;
      ctx.lineWidth   = 2;
      ctx.globalAlpha = chargeAlpha;
      ctx.shadowColor = chargeColor;
      ctx.shadowBlur  = 12;
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth   = 2;

    // Body: saucer shape (two ellipses)
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, -r * 0.28, r * 0.55, r * 0.32, 0, Math.PI, 0);
    ctx.stroke();

    // Cockpit dot
    ctx.beginPath();
    ctx.arc(0, -r * 0.35, r * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fill();

    ctx.restore();
  }

  get exited() { return this._exited; }
}
