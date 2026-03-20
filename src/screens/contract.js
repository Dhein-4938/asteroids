/**
 * contract.js — Pre-level contract selection screen.
 *
 * Shows 3 cards: always Standard Contract + 2 random from modifier pool.
 * Player selects one with arrow keys + Enter. R to reroll (once per level).
 * Returns 'shop' when selection confirmed.
 */

import { CONTRACT_MODIFIER_POOL, CONTRACT_REROLLS, UI } from '../constants.js';
import { wasPressed } from '../input.js';
import { roundRect, overlay } from '../draw.js';

let _cards        = [];   // array of 3 modifier objects from pool
let _sel          = 0;    // 0-2, currently highlighted card
let _rerollsLeft  = 0;

// ── Public API ────────────────────────────────────────────────────────────

export function resetContract() {
  _sel         = 0;
  _rerollsLeft = CONTRACT_REROLLS;
  _drawCards();
}

/** Returns the modifier object the player confirmed, or null if not yet selected. */
export function getSelectedModifier() {
  return _cards[_sel] ?? null;
}

/**
 * @returns {'shop'|null}
 */
export function updateAndDrawContract(ctx, W, H, dt) {
  // ── Input ───────────────────────────────────────────────────────────────
  if (wasPressed('ArrowLeft')  || wasPressed('a') || wasPressed('A')) _sel = Math.max(0, _sel - 1);
  if (wasPressed('ArrowRight') || wasPressed('d') || wasPressed('D')) _sel = Math.min(2, _sel + 1);
  if ((wasPressed('r') || wasPressed('R')) && _rerollsLeft > 0) {
    _rerolling();
  }
  if (wasPressed('Enter') || wasPressed(' ')) return 'shop';

  _drawScreen(ctx, W, H);
  return null;
}

// ── Private helpers ────────────────────────────────────────────────────────

function _drawCards() {
  // Slot 0: always Standard Contract
  const standard = CONTRACT_MODIFIER_POOL[0];
  // Slots 1-2: pick 2 at random from the rest of the pool (no duplicates)
  const rest    = CONTRACT_MODIFIER_POOL.slice(1);
  const shuffled = [...rest].sort(() => Math.random() - 0.5);
  _cards = [standard, shuffled[0], shuffled[1]];
}

function _rerolling() {
  if (_rerollsLeft <= 0) return;
  _rerollsLeft--;
  // Re-randomize slots 1 and 2 only; keep standard in slot 0
  const rest     = CONTRACT_MODIFIER_POOL.slice(1);
  const shuffled = [...rest].sort(() => Math.random() - 0.5);
  _cards[1] = shuffled[0];
  _cards[2] = shuffled[1];
  // Reset selection to slot 0 if player was on a rerolled slot
  if (_sel > 0) _sel = 0;
}

function _drawScreen(ctx, W, H) {
  ctx.save();
  overlay(ctx, W, H, 0.92);

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  // ── Header ──────────────────────────────────────────────────────────────
  ctx.font        = `${UI.FONT_LG} "Press Start 2P", monospace`;
  ctx.fillStyle   = UI.TEXT_PRIMARY;
  ctx.shadowColor = UI.ACCENT_BLUE;
  ctx.shadowBlur  = 14;
  ctx.fillText('CHOOSE YOUR CONTRACT', W / 2, H * 0.14);
  ctx.shadowBlur  = 0;

  ctx.font      = `${UI.FONT_SM} "Press Start 2P", monospace`;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('LEVEL CONTRACT  \u2014  ONE MODIFIER APPLIES THIS LEVEL ONLY', W / 2, H * 0.14 + 28);

  // ── Cards ────────────────────────────────────────────────────────────────
  const cardW   = 158;
  const cardH   = 210;
  const gap     = 18;
  const totalW  = cardW * 3 + gap * 2;
  const startX  = (W - totalW) / 2;
  const cardY   = H * 0.27;

  _cards.forEach((mod, i) => {
    _drawCard(ctx, mod, startX + i * (cardW + gap), cardY, cardW, cardH, i === _sel);
  });

  // ── Reroll button ────────────────────────────────────────────────────────
  if (_rerollsLeft > 0) {
    ctx.font      = `${UI.FONT_SM} "Press Start 2P", monospace`;
    ctx.fillStyle = UI.TEXT_MUTED;
    ctx.textAlign = 'center';
    ctx.fillText(`[R]  REROLL  (${_rerollsLeft} left)`, W / 2, cardY + cardH + 26);
  }

  // ── Footer nav hint ──────────────────────────────────────────────────────
  ctx.font      = `${UI.FONT_SM} "Press Start 2P", monospace`;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.fillText('\u2190 \u2192  CHOOSE     ENTER  CONFIRM', W / 2, H - 22);

  ctx.restore();
}

function _drawCard(ctx, mod, x, y, w, h, selected) {
  ctx.save();

  // Card background
  ctx.fillStyle   = selected ? 'rgba(15, 22, 42, 0.98)' : 'rgba(10, 15, 30, 0.85)';
  ctx.strokeStyle = selected ? mod.color : UI.TEXT_DISABLED;
  ctx.lineWidth   = selected ? 2.5 : 1;
  if (selected) {
    ctx.shadowColor = mod.color;
    ctx.shadowBlur  = 14;
  }
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  const cx = x + w / 2;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  let cy = y + 30;

  // Icon
  ctx.font      = '22px monospace';
  ctx.fillStyle = selected ? mod.color : UI.TEXT_MUTED;
  ctx.fillText(mod.icon, cx, cy);
  cy += 30;

  // Modifier name
  ctx.font      = `${UI.FONT_SM} "Press Start 2P", monospace`;
  ctx.fillStyle = selected ? UI.TEXT_PRIMARY : UI.TEXT_MUTED;
  // Word-wrap name if needed (split at space)
  const words = mod.name.split(' ');
  if (words.length <= 2) {
    ctx.fillText(mod.name.toUpperCase(), cx, cy);
    cy += 14;
  } else {
    ctx.fillText(words.slice(0, 2).join(' ').toUpperCase(), cx, cy);
    cy += 13;
    ctx.fillText(words.slice(2).join(' ').toUpperCase(), cx, cy);
    cy += 14;
  }

  // Client flavor
  ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.fillText(mod.client, cx, cy);
  cy += 18;

  // Divider
  ctx.strokeStyle = selected ? mod.color : UI.TEXT_DISABLED;
  ctx.lineWidth   = 0.5;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.moveTo(x + 12, cy);
  ctx.lineTo(x + w - 12, cy);
  ctx.stroke();
  ctx.globalAlpha = 1;
  cy += 14;

  // Mechanic description — always white, always readable
  ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
  ctx.fillStyle = selected ? UI.TEXT_PRIMARY : UI.TEXT_SECONDARY;
  // Simple word wrap at ~22 chars
  _drawWrapped(ctx, mod.desc, cx, cy, w - 20, 12);

  ctx.restore();
}

function _drawWrapped(ctx, text, cx, y, maxW, lineH) {
  // Split on spaces and break into lines that fit maxW
  const words = text.split(' ');
  let line  = '';
  let lineY = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, lineY);
      line  = word;
      lineY += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, lineY);
}

// roundRect imported from ../draw.js
