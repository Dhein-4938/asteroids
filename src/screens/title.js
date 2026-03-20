import { getTopScore } from '../scores.js';
import { wasPressed } from '../input.js';

const FONT_TITLE  = 'bold 36px "Press Start 2P", monospace';
const FONT_SUB    = '11px "Press Start 2P", monospace';
const FONT_SMALL  = '8px "Press Start 2P", monospace';

/** @type {{ x, y, vx, vy, r }[]} — background asteroids, lazily initialized */
let bgAsteroids = null;
let blinkTimer  = 0;
let _menuSel    = 0;

export function resetTitle() {
  bgAsteroids = null;
  blinkTimer  = 0;
  _menuSel    = 0;
}

/**
 * Draw the title screen.
 * @param {boolean} hasSave  whether a campaign save exists in localStorage
 * @returns {'continue'|'playing'|'daily'|null}
 */
export function updateAndDrawTitle(ctx, W, H, dt, hasSave = false) {
  // Lazy-init background asteroids
  if (!bgAsteroids) {
    bgAsteroids = Array.from({ length: 5 }, () => _makeBgAsteroid(W, H));
  }

  blinkTimer++;

  // ── Background asteroids ─────────────────────────────────────────────
  bgAsteroids.forEach(a => {
    a.x = (a.x + a.vx * dt + W) % W;
    a.y = (a.y + a.vy * dt + H) % H;
    _drawBgAsteroid(ctx, a);
  });

  // ── Game logo ─────────────────────────────────────────────────────────
  ctx.save();
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  // Shadow / glow
  ctx.shadowColor  = '#7eb8f7';
  ctx.shadowBlur   = 24;
  ctx.fillStyle    = '#e8eaf0';
  ctx.font         = FONT_TITLE;
  ctx.fillText('ASTEROIDS', W / 2, H * 0.30);
  ctx.shadowBlur   = 0;

  // Subtitle — VoidSweep branding
  ctx.font      = FONT_SUB;
  ctx.fillStyle = '#7eb8f7';
  ctx.fillText('VoidSweep Inc. \u2014 Licensed Debris Removal', W / 2, H * 0.30 + 52);

  ctx.font      = FONT_SMALL;
  ctx.fillStyle = '#4a5568';
  ctx.fillText('"Your mess.  Our laser.  Their problem."', W / 2, H * 0.30 + 76);

  // ── Mode menu ─────────────────────────────────────────────────────────
  // When a save exists: [CONTINUE, NORMAL GAME, DAILY CHALLENGE]
  // Otherwise:          [NORMAL GAME, DAILY CHALLENGE]
  const menuItems  = hasSave
    ? ['CONTINUE', 'NORMAL  GAME', 'DAILY  CHALLENGE']
    : ['NORMAL  GAME', 'DAILY  CHALLENGE'];
  const menuColors = hasSave
    ? ['#68d391', '#e8eaf0', '#f6c90e']
    : ['#e8eaf0', '#f6c90e'];

  const menuY0 = H * 0.52;
  menuItems.forEach((label, i) => {
    const y      = menuY0 + i * 36;
    const active = _menuSel === i;
    ctx.font        = FONT_SUB;
    ctx.fillStyle   = active ? menuColors[i] : '#4a5568';
    ctx.shadowColor = active ? menuColors[i] : 'transparent';
    ctx.shadowBlur  = active ? 10 : 0;
    ctx.fillText((active ? '\u25b6 ' : '  ') + label, W / 2, y);
    ctx.shadowBlur  = 0;
  });

  // ── Key hints ─────────────────────────────────────────────────────────
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = '#4a5568';
  ctx.fillText('ARROWS / WASD  ·  SPACE TO FIRE', W / 2, H * 0.66);
  ctx.fillText('P  TO  PAUSE', W / 2, H * 0.66 + 20);
  ctx.fillText('C  \u2014  CAREER  STATS', W / 2, H * 0.66 + 40);

  // ── Hi-score ──────────────────────────────────────────────────────────
  const hi = getTopScore();
  if (hi > 0) {
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = '#4a5568';
    ctx.fillText('HIGH  SCORE', W / 2, H * 0.78);
    ctx.font      = '12px "Press Start 2P", monospace';
    ctx.fillStyle = '#f6c90e';
    ctx.fillText(String(hi).padStart(6, '0'), W / 2, H * 0.78 + 22);
  }

  // ── Copyright ─────────────────────────────────────────────────────────
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = '#2d3748';
  ctx.fillText('© 2026  INSERT COIN', W / 2, H - 20);

  ctx.restore();

  // ── Input ─────────────────────────────────────────────────────────────
  const maxSel = menuItems.length - 1;
  if (wasPressed('ArrowUp')   || wasPressed('w') || wasPressed('W')) _menuSel = Math.max(0, _menuSel - 1);
  if (wasPressed('ArrowDown') || wasPressed('s') || wasPressed('S')) _menuSel = Math.min(maxSel, _menuSel + 1);
  if (wasPressed('Enter') || wasPressed(' ')) {
    if (hasSave) {
      if (_menuSel === 0) return 'continue';
      if (_menuSel === 1) return 'playing';
      return 'daily';
    } else {
      return _menuSel === 1 ? 'daily' : 'playing';
    }
  }
  return null;
}

// ── Helpers ──────────────────────────────────────────────────────────────

function _makeBgAsteroid(W, H) {
  const r     = 20 + Math.random() * 40;
  const speed = 0.3 + Math.random() * 0.5;
  const angle = Math.random() * Math.PI * 2;
  const verts = 8 + Math.floor(Math.random() * 4);
  const offsets = Array.from({ length: verts }, () => 0.65 + Math.random() * 0.35);
  return {
    x: Math.random() * W,
    y: Math.random() * H,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r,
    verts,
    offsets,
    alpha: 0.08 + Math.random() * 0.12,
  };
}

function _drawBgAsteroid(ctx, a) {
  const step = (Math.PI * 2) / a.verts;
  ctx.save();
  ctx.globalAlpha = a.alpha;
  ctx.translate(a.x, a.y);
  ctx.beginPath();
  for (let i = 0; i < a.verts; i++) {
    const angle  = i * step;
    const radius = a.r * a.offsets[i];
    if (i === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    else         ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.strokeStyle = '#a0aec0';
  ctx.lineWidth   = 1.5;
  ctx.stroke();
  ctx.restore();
}
