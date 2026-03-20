import {
  ASTEROID_SIZES, ASTEROID_JAGGEDNESS, ASTEROID_VERTICES,
  ASTEROID_TYPE_WEIGHTS, ASTEROID_TYPE_COLORS,
  ASTEROID_HP,
  DRIFTER_SPEED_MULT, DRIFTER_HP_MULT, DRIFTER_CHILD_COUNT,
  CANVAS_W, CANVAS_H,
} from './constants.js';
import { wrap, randomRange, randomInt, degToRad } from './utils.js';
import { rng } from './rng.js';

let _nextId = 0;

/** Weighted random pick of asteroid spectral type. */
function _pickType() {
  const total = Object.values(ASTEROID_TYPE_WEIGHTS).reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (const [type, weight] of Object.entries(ASTEROID_TYPE_WEIGHTS)) {
    r -= weight;
    if (r <= 0) return type;
  }
  return 'C';
}

export class Asteroid {
  /**
   * @param {number} x
   * @param {number} y
   * @param {'large'|'medium'|'small'} size
   * @param {number} [angle] - optional velocity direction in degrees
   * @param {string} [type]  - spectral type C/S/M; inherited by children
   * @param {'normal'|'drifter'} [behavior] - drifter: slow, double HP, 3 smalls on death
   */
  constructor(x, y, size = 'large', angle = null, type = null, behavior = 'normal') {
    this.id       = _nextId++;
    this.size     = size;
    this.behavior = behavior;
    const cfg = ASTEROID_SIZES[size];

    this.x      = x;
    this.y      = y;
    this.radius = cfg.radius;
    this.score  = cfg.score;
    this.hp     = ASTEROID_HP[size] * (behavior === 'drifter' ? DRIFTER_HP_MULT : 1);
    this.hitFlash    = 0;
    this.revealTimer = 0;

    const speedMod = behavior === 'drifter' ? DRIFTER_SPEED_MULT : 1;
    const speed = randomRange(cfg.speed * 0.6, cfg.speed * 1.4) * speedMod;
    const dir   = angle !== null ? degToRad(angle) : randomRange(0, Math.PI * 2);
    this.vx = Math.cos(dir) * speed;
    this.vy = Math.sin(dir) * speed;

    // Spectral type — large asteroids pick randomly; children inherit
    this.type        = type ?? _pickType();
    this.strokeColor = ASTEROID_TYPE_COLORS[this.type];

    // Pre-generate jagged polygon offsets
    this._offsets = Array.from({ length: ASTEROID_VERTICES }, () =>
      1 - randomRange(0, ASTEROID_JAGGEDNESS)
    );
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, CANVAS_W);
    this.y = wrap(this.y + this.vy * dt, CANVAS_H);
    if (this.hitFlash    > 0) this.hitFlash    -= dt;
    if (this.revealTimer > 0) this.revealTimer -= dt;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {boolean} [ghostInvisible] - true when in ghost_colony level and currently invisible phase
   */
  draw(ctx, ghostInvisible = false) {
    // Ghost-colony invisible: skip unless bullet-reveal timer is active
    if (ghostInvisible && this.revealTimer <= 0) return;
    const r    = this.radius;
    const step = (Math.PI * 2) / ASTEROID_VERTICES;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.beginPath();

    for (let i = 0; i < ASTEROID_VERTICES; i++) {
      const angle  = i * step;
      const radius = r * this._offsets[i];
      if (i === 0) {
        ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      } else {
        ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
    }

    ctx.closePath();
    if (ghostInvisible && this.revealTimer > 0) {
      // Bullet-reveal: dim dashed outline to show location briefly
      ctx.strokeStyle = 'rgba(148,163,184,0.5)';
      ctx.lineWidth   = 1;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (this.behavior === 'drifter') {
      // Drifter: lighter gray stroke at 50% opacity to distinguish from normal
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = this.hitFlash > 0 ? '#ffffff' : '#c0c8d8';
      ctx.lineWidth   = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = this.hitFlash > 0 ? '#ffffff' : this.strokeColor;
      ctx.lineWidth   = 2;
      ctx.stroke();
    }

    ctx.restore();
  }

  /** Shallow-clone this asteroid (copies all fields including _offsets). */
  clone() {
    const a = Object.create(Asteroid.prototype);
    Object.assign(a, this);
    a._offsets = [...this._offsets];
    return a;
  }

  /**
   * Returns child asteroids spawned when this one is destroyed.
   * Drifters: always 3 smalls spread 120° apart.
   * Normal: 2 children per ASTEROID_SIZES config.
   * Returns an empty array for 'small' asteroids.
   */
  split() {
    if (this.behavior === 'drifter') {
      if (this.size === 'small') return [];
      const baseAngle = Math.atan2(this.vy, this.vx) * (180 / Math.PI);
      return Array.from({ length: DRIFTER_CHILD_COUNT }, (_, i) => {
        const offset = (360 / DRIFTER_CHILD_COUNT) * i;
        return new Asteroid(this.x, this.y, 'small', baseAngle + offset, this.type, 'drifter');
      });
    }

    const cfg = ASTEROID_SIZES[this.size];
    if (!cfg.children || !cfg.childSize) return [];

    const baseAngle = Math.atan2(this.vy, this.vx) * (180 / Math.PI);
    const spread    = randomRange(20, 50);

    return [
      new Asteroid(this.x, this.y, cfg.childSize, baseAngle + spread, this.type),
      new Asteroid(this.x, this.y, cfg.childSize, baseAngle - spread, this.type),
    ];
  }
}

/**
 * Spawn `count` large asteroids avoiding the safe zone around (cx, cy).
 */
export function spawnAsteroids(count, cx, cy, safeRadius, speedMult = 1) {
  const asteroids = [];
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = randomRange(0, CANVAS_W);
      y = randomRange(0, CANVAS_H);
    } while (
      Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) < safeRadius
    );
    const a = new Asteroid(x, y, 'large');
    a.vx *= speedMult;
    a.vy *= speedMult;
    asteroids.push(a);
  }
  return asteroids;
}
