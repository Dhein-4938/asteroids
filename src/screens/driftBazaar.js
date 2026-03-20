import { wasPressed } from '../input.js';
import { UI, DRIFT_BAZAAR_ITEMS } from '../constants.js';

const FONT_TITLE = `${UI.FONT_LG} "Press Start 2P", monospace`;
const FONT_MED   = `${UI.FONT_MD} "Press Start 2P", monospace`;
const FONT_SMALL = `${UI.FONT_SM} "Press Start 2P", monospace`;

let _selectedIdx   = 0;
let _leaveSelected = false;

export function resetDriftBazaar() {
  _selectedIdx   = 0;
  _leaveSelected = false;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} W
 * @param {number} H
 * @param {number} dt
 * @param {object} game  — live gs reference
 * @returns {'continue'|null}
 */
export function updateAndDrawDriftBazaar(ctx, W, H, dt, game) {
  // ── Input ────────────────────────────────────────────────────────────────
  if (wasPressed('ArrowUp')) {
    if (_leaveSelected) {
      _leaveSelected = false;
      _selectedIdx   = DRIFT_BAZAAR_ITEMS.length - 1;
    } else {
      _selectedIdx = Math.max(0, _selectedIdx - 1);
    }
  }

  if (wasPressed('ArrowDown')) {
    if (!_leaveSelected) {
      _selectedIdx++;
      if (_selectedIdx >= DRIFT_BAZAAR_ITEMS.length) {
        _leaveSelected = true;
        _selectedIdx   = DRIFT_BAZAAR_ITEMS.length - 1;
      }
    }
  }

  if (wasPressed('Enter') || wasPressed(' ')) {
    if (_leaveSelected) return 'continue';
    const item = DRIFT_BAZAAR_ITEMS[_selectedIdx];
    if (item && game.currencies.scrip >= item.cost && _canBuy(item, game)) {
      game.currencies.scrip -= item.cost;
      _applyPurchase(item, game);
    }
  }

  // ── Draw ─────────────────────────────────────────────────────────────────
  ctx.save();
  ctx.fillStyle = UI.OVERLAY_HEAVIER;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  // Header
  const hdrY = H * 0.07;
  ctx.font        = FONT_TITLE;
  ctx.fillStyle   = UI.ACCENT_AMBER;
  ctx.shadowColor = UI.ACCENT_AMBER;
  ctx.shadowBlur  = 16;
  ctx.fillText('DRIFT BAZAAR', W / 2, hdrY);
  ctx.shadowBlur  = 0;

  ctx.font      = FONT_MED;
  ctx.fillStyle = UI.ACCENT_AMBER;
  ctx.fillText(`SCRIP: ${game.currencies?.scrip ?? 0}`, W / 2, hdrY + 22);

  _divider(ctx, W, hdrY + 38);

  // Items
  const listTop = hdrY + 56;
  const rowH    = 34;

  DRIFT_BAZAAR_ITEMS.forEach((item, i) => {
    const isSel     = !_leaveSelected && i === _selectedIdx;
    const canAfford = (game.currencies?.scrip ?? 0) >= item.cost;
    const avail     = _canBuy(item, game);
    const y         = listTop + i * rowH;

    if (isSel) {
      ctx.fillStyle = 'rgba(246, 166, 35, 0.08)';
      ctx.fillRect(W / 2 - 240, y - rowH / 2 + 4, 480, rowH - 8);
    }

    let nameColor = canAfford && avail ? UI.TEXT_PRIMARY : UI.TEXT_MUTED;
    let costColor = canAfford && avail ? UI.ACCENT_AMBER : UI.TEXT_MUTED;
    let suffix    = '';

    if (item.id === 'targeting_chip') {
      const owned = game.upgrades?.targeting_chip ?? 0;
      if (owned >= 4)   { suffix = ' [MAX]';        nameColor = UI.TEXT_MUTED;      costColor = UI.TEXT_MUTED; }
      else if (owned > 0) { suffix = ` [${owned}/4]`; nameColor = UI.TEXT_SECONDARY; }
    }
    if (item.id === 'overcharge_core' && (game.upgrades?.overcharge_core ?? 0) >= 1) {
      suffix = ' [OWNED]'; nameColor = UI.TEXT_MUTED; costColor = UI.TEXT_MUTED;
    }
    if (item.id === 'engine_boost') {
      const owned = game.upgrades?.engine_boost ?? 0;
      if (owned >= 3)   { suffix = ' [MAX]';        nameColor = UI.TEXT_MUTED;      costColor = UI.TEXT_MUTED; }
      else if (owned > 0) { suffix = ` [${owned}/3]`; nameColor = UI.TEXT_SECONDARY; }
    }
    if (item.id === 'hull_repair' && game.lives >= 5) {
      suffix = ' [MAX]'; nameColor = UI.TEXT_MUTED; costColor = UI.TEXT_MUTED;
    }

    if (isSel) {
      ctx.font      = FONT_MED;
      ctx.fillStyle = UI.ACCENT_AMBER;
      ctx.textAlign = 'right';
      ctx.fillText('>', W / 2 - 218, y);
    }

    ctx.font      = FONT_MED;
    ctx.fillStyle = nameColor;
    ctx.textAlign = 'left';
    ctx.fillText(`${item.label}${suffix}`, W / 2 - 210, y);

    ctx.fillStyle = costColor;
    ctx.textAlign = 'right';
    ctx.fillText(`${item.cost} SCR`, W / 2 + 210, y);
  });

  // Description
  const descY = listTop + DRIFT_BAZAAR_ITEMS.length * rowH + 16;
  _divider(ctx, W, descY - 8);
  const selItem = _leaveSelected ? null : DRIFT_BAZAAR_ITEMS[_selectedIdx];
  if (selItem) {
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.ACCENT_GREEN;
    ctx.textAlign = 'center';
    ctx.fillText(`\u21b3 ${selItem.mechanical}`, W / 2, descY + 12);
  }

  // Leave button
  const leaveY = descY + 44;
  _divider(ctx, W, leaveY - 14);
  if (_leaveSelected) {
    ctx.fillStyle = 'rgba(104, 211, 145, 0.12)';
    ctx.fillRect(W / 2 - 240, leaveY - 16, 480, 32);
  }
  ctx.font      = FONT_MED;
  ctx.fillStyle = _leaveSelected ? UI.ACCENT_GREEN : UI.TEXT_MUTED;
  ctx.textAlign = 'center';
  ctx.fillText('[ LEAVE BAZAAR ]', W / 2, leaveY);

  // Footer
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.fillText('\u2191\u2193 item  ENTER buy / leave', W / 2, H - 18);

  ctx.restore();
  return null;
}

function _canBuy(item, game) {
  if (item.id === 'targeting_chip')  return (game.upgrades?.targeting_chip  ?? 0) < 4;
  if (item.id === 'hull_repair')     return game.lives < 5;
  if (item.id === 'overcharge_core') return (game.upgrades?.overcharge_core ?? 0) < 1;
  if (item.id === 'engine_boost')    return (game.upgrades?.engine_boost    ?? 0) < 3;
  return true;
}

function _applyPurchase(item, game) {
  switch (item.id) {
    case 'targeting_chip':
      game.upgrades.targeting_chip = (game.upgrades.targeting_chip ?? 0) + 1;
      break;
    case 'hull_repair':
      game.lives = Math.min(game.lives + 1, 5);
      break;
    case 'overcharge_core':
      game.upgrades.overcharge_core = 1;
      break;
    case 'nav_token':
      game.currencies.navTokens++;
      break;
    case 'engine_boost':
      game.upgrades.engine_boost = (game.upgrades.engine_boost ?? 0) + 1;
      break;
  }
}

function _divider(ctx, W, y) {
  ctx.save();
  ctx.strokeStyle = UI.TEXT_DISABLED;
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 240, y);
  ctx.lineTo(W / 2 + 240, y);
  ctx.stroke();
  ctx.restore();
}
