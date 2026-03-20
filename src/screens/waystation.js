import { wasPressed } from '../input.js';
import { UI, WAYSTATION_ITEMS } from '../constants.js';

// fuelChips: reserved for Phase C hyperspace mechanic — hidden from Phase A UI
const VISIBLE_VISIBLE_WAYSTATION_ITEMS = VISIBLE_WAYSTATION_ITEMS.filter(item => item.id !== 'fuel_chip');

const FONT_TITLE = `${UI.FONT_LG} "Press Start 2P", monospace`;
const FONT_MED   = `${UI.FONT_MD} "Press Start 2P", monospace`;
const FONT_SMALL = `${UI.FONT_SM} "Press Start 2P", monospace`;

let _selectedIdx    = 0;
let _departSelected = false;

export function resetWaystation() {
  _selectedIdx    = 0;
  _departSelected = false;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} W
 * @param {number} H
 * @param {number} dt
 * @param {object} game  — live gs reference
 * @returns {'continue'|null}
 */
export function updateAndDrawWaystation(ctx, W, H, dt, game) {
  // ── Input ────────────────────────────────────────────────────────────────
  if (wasPressed('ArrowUp')) {
    if (_departSelected) {
      _departSelected = false;
      _selectedIdx    = VISIBLE_WAYSTATION_ITEMS.length - 1;
    } else {
      _selectedIdx = Math.max(0, _selectedIdx - 1);
    }
  }

  if (wasPressed('ArrowDown')) {
    if (!_departSelected) {
      _selectedIdx++;
      if (_selectedIdx >= VISIBLE_WAYSTATION_ITEMS.length) {
        _departSelected = true;
        _selectedIdx    = VISIBLE_WAYSTATION_ITEMS.length - 1;
      }
    }
  }

  if (wasPressed('Enter') || wasPressed(' ')) {
    if (_departSelected) return 'continue';
    const item = VISIBLE_WAYSTATION_ITEMS[_selectedIdx];
    if (item && _canBuy(item, game)) {
      game.credits -= item.cost;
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
  const hdrY = H * 0.08;
  ctx.font        = FONT_TITLE;
  ctx.fillStyle   = '#67e8f9';
  ctx.shadowColor = '#67e8f9';
  ctx.shadowBlur  = 16;
  ctx.fillText('WAYSTATION \u2014 SERVICES AVAILABLE', W / 2, hdrY);
  ctx.shadowBlur  = 0;

  ctx.font      = FONT_MED;
  ctx.fillStyle = UI.ACCENT_GOLD;
  ctx.fillText(`\u20a1 ${game.credits}  |  \u25c7 ${game.currencies?.navTokens ?? 0} NAV`, W / 2, hdrY + 22);

  _divider(ctx, W, hdrY + 38);

  // Items
  const listTop = hdrY + 56;
  const rowH    = 34;

  VISIBLE_WAYSTATION_ITEMS.forEach((item, i) => {
    const isSel    = !_departSelected && i === _selectedIdx;
    const canAfford = game.credits >= item.cost;
    const avail    = _isAvailable(item, game);
    const y        = listTop + i * rowH;

    if (isSel) {
      ctx.fillStyle = 'rgba(103, 232, 249, 0.08)';
      ctx.fillRect(W / 2 - 240, y - rowH / 2 + 4, 480, rowH - 8);
    }

    let nameColor = canAfford && avail ? UI.TEXT_PRIMARY : UI.TEXT_MUTED;
    let costColor = canAfford && avail ? UI.ACCENT_GOLD  : UI.TEXT_MUTED;
    let suffix    = '';

    if (item.id === 'hull_repair'  && game.lives >= 5)    { suffix = ' [MAX]';    nameColor = UI.TEXT_MUTED; costColor = UI.TEXT_MUTED; }
    if (item.id === 'shield'       && game.shieldActive)  { suffix = ' [ACTIVE]'; nameColor = UI.TEXT_MUTED; costColor = UI.TEXT_MUTED; }

    if (isSel) {
      ctx.font      = FONT_MED;
      ctx.fillStyle = '#67e8f9';
      ctx.textAlign = 'right';
      ctx.fillText('>', W / 2 - 218, y);
    }

    ctx.font      = FONT_MED;
    ctx.fillStyle = nameColor;
    ctx.textAlign = 'left';
    ctx.fillText(`${item.label}${suffix}`, W / 2 - 210, y);

    ctx.fillStyle = costColor;
    ctx.textAlign = 'right';
    ctx.fillText(`\u20a1${item.cost}`, W / 2 + 210, y);
  });

  // Description
  const descY = listTop + VISIBLE_WAYSTATION_ITEMS.length * rowH + 16;
  _divider(ctx, W, descY - 8);
  const selItem = _departSelected ? null : VISIBLE_WAYSTATION_ITEMS[_selectedIdx];
  if (selItem) {
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.ACCENT_GREEN;
    ctx.textAlign = 'center';
    ctx.fillText(`\u21b3 ${selItem.mechanical}`, W / 2, descY + 12);
  }

  // Depart button
  const departY = descY + 44;
  _divider(ctx, W, departY - 14);
  if (_departSelected) {
    ctx.fillStyle = 'rgba(104, 211, 145, 0.12)';
    ctx.fillRect(W / 2 - 240, departY - 16, 480, 32);
  }
  ctx.font      = FONT_MED;
  ctx.fillStyle = _departSelected ? UI.ACCENT_GREEN : UI.TEXT_MUTED;
  ctx.textAlign = 'center';
  ctx.fillText('[ DEPART ]', W / 2, departY);

  // Footer
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.fillText('\u2191\u2193 item  ENTER buy / depart', W / 2, H - 18);

  ctx.restore();
  return null;
}

function _isAvailable(item, game) {
  if (item.id === 'hull_repair') return game.lives < 5;
  if (item.id === 'shield')      return !game.shieldActive;
  return true;
}

function _canBuy(item, game) {
  if (!_isAvailable(item, game)) return false;
  return game.credits >= item.cost;
}

function _applyPurchase(item, game) {
  switch (item.id) {
    case 'hull_repair':  game.lives = Math.min(game.lives + 1, 5);  break;
    case 'nav_token':    game.currencies.navTokens++;                break;
    case 'fuel_chip':    game.currencies.fuelChips++;               break;
    case 'shield':       game.shieldActive = true;                   break;
    case 'net_ammo_kit': game.netAmmo = Math.min(game.netAmmo + 3, 10); break;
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
