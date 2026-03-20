import { wasPressed } from '../input.js';
import { UI, ZONE_GRAPH } from '../constants.js';
import { roundRect, overlay } from '../draw.js';
import { getNearestMiss } from '../achievements.js';
import { getTeaser } from '../lore.js';

const FONT_TITLE = `13px "Press Start 2P", monospace`;
const FONT_MED   = `9px "Press Start 2P", monospace`;
const FONT_SMALL = `7px "Press Start 2P", monospace`;
const FONT_TINY  = `6px "Press Start 2P", monospace`;

let _snap       = null;
let _blinkTimer = 0;
let _teaser     = null;

const UPGRADE_LABELS = {
  capture_net:      'Net',
  targeting_chip:   'Chip',
  triple_fire:      'Triple',
  engine_boost:     'Engine',
  shield:           'Shield',
  overcharge_core:  'Overcharge',
  reactive_armor:   'Armor',
  neural_interface: 'Neural',
  railgun:          'Railgun',
  heavy_net:        'Heavy Net',
  emergency_repair: 'Repair',
};

/**
 * @param {{
 *   reason: 'death'|'contract_complete',
 *   runHistory: Array,
 *   totalScore: number,
 *   totalCredits: number,
 *   maxSingleDrop: number,
 *   asteroidsDestroyed: number,
 *   netCaptures: number,
 *   path: string[],
 *   upgrades: object,
 *   finalLevel: number,
 * }} snap
 */
export function resetRunSummary(snap) {
  _snap       = snap;
  _blinkTimer = 0;
  _teaser     = getTeaser();
}

/**
 * @returns {'gameover'|'new_contract'|null}
 */
export function updateAndDrawRunSummary(ctx, W, H, dt) {
  if (!_snap) return null;
  _blinkTimer += dt;

  if (wasPressed('Enter') || wasPressed(' ')) {
    return _snap.reason === 'death' ? 'gameover' : 'new_contract';
  }

  const {
    reason, runHistory, totalScore, totalCredits, maxSingleDrop,
    asteroidsDestroyed, netCaptures, path, upgrades, finalLevel,
  } = _snap;

  const isSuccess  = reason === 'contract_complete';
  const accent     = isSuccess ? UI.ACCENT_GOLD : UI.ACCENT_RED;

  ctx.save();
  overlay(ctx, W, H, 0.92);

  const panelW = 540;
  const panelH = 480;
  const panelX = (W - panelW) / 2;
  const panelY = (H - panelH) / 2;

  ctx.fillStyle   = 'rgba(10, 15, 30, 0.97)';
  ctx.strokeStyle = accent;
  ctx.lineWidth   = 2;
  roundRect(ctx, panelX, panelY, panelW, panelH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  let y = panelY + 36;

  // ── Header ───────────────────────────────────────────────────────────────
  ctx.font        = FONT_TITLE;
  ctx.fillStyle   = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur  = 14;
  ctx.fillText(isSuccess ? 'CONTRACT FULFILLED' : 'CONTRACT FAILED', W / 2, y);
  ctx.shadowBlur  = 0;
  y += 22;

  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_SECONDARY;
  ctx.fillText(`Level ${finalLevel}  \u2014  \u20a1${totalCredits} total earned`, W / 2, y);
  y += 18;

  _divider(ctx, panelX, panelW, y);
  y += 14;

  // ── Path taken ───────────────────────────────────────────────────────────
  ctx.font      = FONT_TINY;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('PATH TAKEN', W / 2, y);
  y += 13;

  const nodeLabels = path.map(id => {
    const node = ZONE_GRAPH.nodes.find(n => n.id === id);
    return node ? node.label.split(' ')[0] : id;
  });

  ctx.font      = FONT_TINY;
  ctx.fillStyle = UI.ACCENT_BLUE;

  // Wrap path into two lines if needed
  if (nodeLabels.length > 7) {
    const mid = Math.ceil(nodeLabels.length / 2);
    ctx.fillText(nodeLabels.slice(0, mid).join(' \u203a '), W / 2, y);
    y += 12;
    ctx.fillText(nodeLabels.slice(mid).join(' \u203a '), W / 2, y);
    y += 12;
  } else {
    ctx.fillText(nodeLabels.join(' \u203a '), W / 2, y);
    y += 12;
  }

  _divider(ctx, panelX, panelW, y + 2);
  y += 16;

  // ── Stats row ─────────────────────────────────────────────────────────────
  const stats = [
    { label: 'SCORE',     value: String(totalScore).padStart(6, '0') },
    { label: 'CREDITS',   value: `\u20a1${totalCredits}` },
    { label: 'ASTEROIDS', value: String(asteroidsDestroyed) },
    { label: 'NET CAPS',  value: String(netCaptures) },
  ];

  const colW = panelW / 4;
  stats.forEach((s, i) => {
    const cx = panelX + colW * i + colW / 2;
    ctx.font      = FONT_TINY;
    ctx.fillStyle = UI.TEXT_MUTED;
    ctx.fillText(s.label, cx, y);
    ctx.font      = FONT_MED;
    ctx.fillStyle = UI.TEXT_PRIMARY;
    ctx.fillText(s.value, cx, y + 14);
  });
  y += 36;

  _divider(ctx, panelX, panelW, y);
  y += 14;

  // ── Near-miss line (only on death) ────────────────────────────────────────
  if (!isSuccess) {
    const nearMiss = getNearestMiss({ credits: totalCredits, level: finalLevel, runHistory });
    if (nearMiss) {
      ctx.font      = FONT_TINY;
      ctx.fillStyle = UI.TEXT_MUTED;
      ctx.fillText('NEAR MISS', W / 2, y);
      y += 13;
      ctx.font      = FONT_SMALL;
      ctx.fillStyle = UI.ACCENT_AMBER;
      ctx.fillText(nearMiss, W / 2, y);
      y += 18;
    }
  }

  // ── Best capture ─────────────────────────────────────────────────────────
  if (maxSingleDrop > 0) {
    ctx.font      = FONT_TINY;
    ctx.fillStyle = UI.TEXT_MUTED;
    ctx.fillText('BEST CAPTURE', W / 2, y);
    y += 13;
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.ACCENT_GREEN;
    ctx.shadowColor = UI.ACCENT_GREEN;
    ctx.shadowBlur  = 6;
    ctx.fillText(`+\u20a1${maxSingleDrop}`, W / 2, y);
    ctx.shadowBlur  = 0;
    y += 18;
  }

  _divider(ctx, panelX, panelW, y);
  y += 14;

  // ── Equipment ────────────────────────────────────────────────────────────
  const ownedList = Object.entries(upgrades)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => UPGRADE_LABELS[k] ? `${UPGRADE_LABELS[k]}${v > 1 ? ` x${v}` : ''}` : null)
    .filter(Boolean);

  ctx.font      = FONT_TINY;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('EQUIPMENT', W / 2, y);
  y += 13;
  ctx.font      = FONT_TINY;
  ctx.fillStyle = ownedList.length ? UI.ACCENT_GREEN : UI.TEXT_DISABLED;
  ctx.fillText(ownedList.length ? ownedList.join('  \u00b7  ') : '\u2014 none \u2014', W / 2, y);
  y += 20;

  _divider(ctx, panelX, panelW, y);
  y += 12;

  // ── Intercepted signal teaser (death only) ────────────────────────────────
  if (_teaser && !isSuccess) {
    ctx.font      = FONT_TINY;
    ctx.fillStyle = 'rgba(103,232,249,0.5)';
    ctx.textAlign = 'center';
    ctx.fillText(_teaser, W / 2, y);
    y += 16;
    _divider(ctx, panelX, panelW, y);
    y += 12;
  } else {
    y += 4;
  }

  // ── CTA ──────────────────────────────────────────────────────────────────
  if (Math.floor(_blinkTimer / 30) % 2 === 0) {
    const ctaText = reason === 'death'
      ? '[ENTER] FINAL SCORE'
      : '[ENTER] NEW CONTRACT';
    ctx.font        = FONT_MED;
    ctx.fillStyle   = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur  = 8;
    ctx.fillText(ctaText, W / 2, y);
    ctx.shadowBlur  = 0;
  }

  ctx.restore();
  return null;
}

function _divider(ctx, panelX, panelW, y) {
  ctx.strokeStyle = UI.TEXT_DISABLED;
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(panelX + 20, y);
  ctx.lineTo(panelX + panelW - 20, y);
  ctx.stroke();
}
