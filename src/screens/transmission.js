/**
 * transmission.js — Archivist / VoidSweep transmission screen.
 *
 * Displays a single transmission in terminal style (sender, subject, body).
 * Auto-advances after 6 seconds; skippable with Enter or Space.
 * Inserted between debrief and map/shop in the game state machine.
 *
 * Usage:
 *   resetTransmission(transmissionObject);
 *   // each frame:
 *   const next = updateAndDrawTransmission(ctx, W, H, dt);
 *   if (next === 'continue') { ... proceed ... }
 */

import { wasPressed } from '../input.js';
import { UI } from '../constants.js';
import { overlay } from '../draw.js';

const AUTO_ADVANCE_FRAMES = 360; // 6 seconds at 60fps

let _tx    = null;
let _timer = 0;

/**
 * Prepare a transmission for display. Call before switching to 'transmission' phase.
 * @param {object} tx — transmission object from TRANSMISSION_LOG
 */
export function resetTransmission(tx) {
  _tx    = tx;
  _timer = AUTO_ADVANCE_FRAMES;
}

/**
 * Update + draw the transmission screen.
 * @returns {'continue'|null}
 */
export function updateAndDrawTransmission(ctx, W, H, dt) {
  _timer -= dt;

  if (wasPressed('Enter') || wasPressed(' ') || _timer <= 0) {
    return 'continue';
  }

  _draw(ctx, W, H);
  return null;
}

// ── Private ───────────────────────────────────────────────────────────────

function _draw(ctx, W, H) {
  ctx.save();
  overlay(ctx, W, H, 0.97);

  if (!_tx) { ctx.restore(); return; }

  const panelW = Math.min(580, W - 80);
  const panelX = (W - panelW) / 2;
  let   y      = H * 0.12;

  ctx.textAlign    = 'left';
  ctx.textBaseline = 'top';

  // ── Transmission header label ──────────────────────────────────────────
  ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.fillText('INCOMING TRANSMISSION', panelX, y);
  y += 16;

  // Divider
  _hline(ctx, panelX, panelX + panelW, y);
  y += 12;

  // ── Sender ────────────────────────────────────────────────────────────
  ctx.font      = `${UI.FONT_SM} "Press Start 2P", monospace`;
  ctx.fillStyle = UI.ACCENT_GREEN;
  ctx.fillText(`FROM: ${_tx.sender}`, panelX, y);
  y += 16;

  // ── Subject ───────────────────────────────────────────────────────────
  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText(`RE:   ${_tx.subject}`, panelX, y);
  y += 14;

  // Divider
  _hline(ctx, panelX, panelX + panelW, y);
  y += 16;

  // ── Body ──────────────────────────────────────────────────────────────
  ctx.font      = `${UI.FONT_SM} "Press Start 2P", monospace`;
  ctx.fillStyle = UI.TEXT_SECONDARY;

  const paragraphs = _tx.body.split('\n');
  for (const para of paragraphs) {
    if (para === '') {
      y += 8; // blank line between paragraphs
      continue;
    }
    // Soft-wrap long paragraphs
    const lines = _wrap(ctx, para, panelW);
    for (const line of lines) {
      ctx.fillText(line, panelX, y);
      y += 14;
    }
  }

  // ── Progress bar + skip hint ───────────────────────────────────────────
  const progress = Math.max(0, _timer / AUTO_ADVANCE_FRAMES);
  const barY     = H - 32;

  ctx.fillStyle   = UI.BORDER_DEFAULT;
  ctx.fillRect(panelX, barY, panelW, 3);
  ctx.fillStyle   = UI.ACCENT_BLUE;
  ctx.globalAlpha = 0.6;
  ctx.fillRect(panelX, barY, panelW * progress, 3);
  ctx.globalAlpha = 1;

  ctx.font         = `${UI.FONT_XS} "Press Start 2P", monospace`;
  ctx.fillStyle    = UI.TEXT_DISABLED;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('ENTER / SPACE \u2014 SKIP', W / 2, H - 10);

  ctx.restore();
}

function _hline(ctx, x1, x2, y) {
  ctx.strokeStyle = UI.BORDER_DEFAULT;
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
}

function _wrap(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let   line  = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}
