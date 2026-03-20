import {
  SHIP_ACCEL, SHIP_FRICTION, SHIP_ROTATE_SPEED, SHIP_MAX_SPEED,
  SHIP_RADIUS, SHIP_VISUAL_SIZE,
  SHIP_INVINCIBLE_FRAMES, SHIP_BLINK_INTERVAL,
  CANVAS_W, CANVAS_H,
} from './constants.js';
import { wrap, degToRad } from './utils.js';

export class Ship {
  constructor(x, y) {
    this.x      = x;
    this.y      = y;
    this.vx     = 0;
    this.vy     = 0;
    this.angle  = -90; // degrees; -90 = pointing up
    this.radius = SHIP_RADIUS;

    this.invincibleFrames = SHIP_INVINCIBLE_FRAMES;
    this.dead             = false;

    // These can be boosted by upgrades
    this.maxSpeed = SHIP_MAX_SPEED;
    this.accel    = SHIP_ACCEL;

    // Exposed so audio/particles can read them
    this.thrusting = false;
    this.strokeColor = '#e8eaf0';
  }

  get isInvincible() { return this.invincibleFrames > 0; }
  get visible() {
    if (!this.isInvincible) return true;
    // Blink: alternate every SHIP_BLINK_INTERVAL frames
    return Math.floor(this.invincibleFrames / SHIP_BLINK_INTERVAL) % 2 === 0;
  }

  /**
   * @param {number} dt
   * @param {{ left, right, up }} inputState - boolean flags for each control
   */
  update(dt, inputState = {}) {
    if (this.dead) return;

    // Rotate
    if (inputState.left)  this.angle -= SHIP_ROTATE_SPEED * dt;
    if (inputState.right) this.angle += SHIP_ROTATE_SPEED * dt;

    // Thrust
    this.thrusting = !!inputState.up;
    if (this.thrusting) {
      const rad = degToRad(this.angle);
      this.vx += Math.cos(rad) * this.accel * dt;
      this.vy += Math.sin(rad) * this.accel * dt;
    }

    // Limit speed
    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (speed > this.maxSpeed) {
      this.vx = (this.vx / speed) * this.maxSpeed;
      this.vy = (this.vy / speed) * this.maxSpeed;
    }

    // Friction
    this.vx *= SHIP_FRICTION;
    this.vy *= SHIP_FRICTION;

    // Move
    this.x = wrap(this.x + this.vx * dt, CANVAS_W);
    this.y = wrap(this.y + this.vy * dt, CANVAS_H);

    // Invincibility countdown
    if (this.invincibleFrames > 0) this.invincibleFrames--;
  }

  draw(ctx) {
    if (this.dead || !this.visible) return;

    const rad = degToRad(this.angle);
    const s   = SHIP_VISUAL_SIZE;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(rad);

    // Main ship body (triangle)
    ctx.beginPath();
    ctx.moveTo( s,      0);        // nose
    ctx.lineTo(-s * 0.6,  s * 0.65); // bottom-right
    ctx.lineTo(-s * 0.3,  0);        // indent
    ctx.lineTo(-s * 0.6, -s * 0.65); // bottom-left
    ctx.closePath();
    ctx.strokeStyle = this.strokeColor;
    ctx.lineWidth   = 2;
    ctx.stroke();

    // Thrust flame
    if (this.thrusting) {
      const flicker = Math.random() * 0.4 + 0.6;
      ctx.beginPath();
      ctx.moveTo(-s * 0.3,  s * 0.25);
      ctx.lineTo(-s * (0.9 + flicker * 0.5), 0);
      ctx.lineTo(-s * 0.3, -s * 0.25);
      ctx.strokeStyle = `rgba(255, 160, 50, ${flicker})`;
      ctx.lineWidth   = 2;
      ctx.stroke();
    }

    ctx.restore();
  }

  /** Reset position/velocity for respawn. */
  respawn(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -90;
    this.dead  = false;
    this.invincibleFrames = SHIP_INVINCIBLE_FRAMES;
  }
}
