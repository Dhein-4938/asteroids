/**
 * hqFinale.js — HQ Narrative Finale + Prestige screen.
 *
 * 3-page screen shown when the player reaches the HQ terminal node and
 * completes the run. Grants a prestige badge and returns 'continue' so
 * main.js can route to openTitle() with the prestige flag.
 *
 * Usage:
 *   resetHQFinale(gs);
 *   // each frame:
 *   const next = updateAndDrawHQFinale(ctx, W, H, dt);
 *   if (next === 'continue') { ... openTitle() with prestige flag ... }
 */

import { wasPressed } from '../input.js';
import { UI } from '../constants.js';
import { storage } from '../storage.js';
import { roundRect } from '../draw.js';

const PRESTIGE_KEY = 'voidsweep_prestige_runs';
const FONT_TITLE   = `${UI.FONT_LG} "Press Start 2P", monospace`;
const FONT_MED     = `${UI.FONT_MD} "Press Start 2P", monospace`;
const FONT_SMALL   = `${UI.FONT_SM} "Press Start 2P", monospace`;
const FONT_TINY    = `${UI.FONT_XS} "Press Start 2P", monospace`;

let _page = 0;   // 0, 1, 2
let _data = {};  // { level, score, credits, nodeCount, isFirstPrestige, prestigeCount }

// ── Public API ─────────────────────────────────────────────────────────────

/**
 * Prepare the HQ Finale screen. Call with the live gs object before
 * switching to the hq_finale phase. Increments and persists prestige count.
 * @param {object} gs — live game-state object
 */
export function resetHQFinale(gs) {
  _page = 0;

  const count = parseInt(storage.get(PRESTIGE_KEY) ?? '0', 10);
  storage.set(PRESTIGE_KEY, String(count + 1));

  _data = {
    level:           gs.level,
    score:           gs.score,
    credits:         gs.credits,
    nodeCount:       gs.contractRun?.completedNodes?.length ?? 0,
    isFirstPrestige: count === 0,
    prestigeCount:   count + 1,
  };
}

/**
 * Update + draw the HQ Finale screen.
 * @returns {'continue'|null}
 */
export function updateAndDrawHQFinale(ctx, W, H, dt) {
  const right  = wasPressed('ArrowRight') || wasPressed('Enter') || wasPressed(' ');
  const left   = wasPressed('ArrowLeft');

  if (right) {
    if (_page < 2) {
      _page++;
    } else {
      return 'continue';
    }
  } else if (left && _page > 0) {
    _page--;
  }

  _draw(ctx, W, H);
  return null;
}

/**
 * Returns the current all-time prestige run count from storage.
 */
export function getPrestigeCount() {
  return parseInt(storage.get(PRESTIGE_KEY) ?? '0', 10);
}

// ── Private ───────────────────────────────────────────────────────────────

function _blink() {
  return Math.floor(Date.now() / 500) % 2 === 0;
}

function _draw(ctx, W, H) {
  ctx.save();

  // Dark overlay
  ctx.fillStyle = 'rgba(5,8,16,0.97)';
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = 'top';

  if (_page === 0) _drawPage0(ctx, W, H);
  else if (_page === 1) _drawPage1(ctx, W, H);
  else _drawPage2(ctx, W, H);

  ctx.restore();
}

// ── Page 0 — Contract Complete ────────────────────────────────────────────

function _drawPage0(ctx, W, H) {
  ctx.textAlign = 'center';

  // Title
  ctx.font        = FONT_TITLE;
  ctx.shadowColor = UI.ACCENT_GOLD;
  ctx.shadowBlur  = 12;
  ctx.fillStyle   = UI.ACCENT_GOLD;
  ctx.fillText('CONTRACT COMPLETE', W / 2, 120);
  ctx.shadowBlur  = 0;

  // Subtitle lines
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('VoidSweep Inc. thanks you for', W / 2, 170);
  ctx.fillText('your service, Contractor.', W / 2, 190);

  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText('All debris fields cleared.', W / 2, 240);

  // Next prompt (blinking)
  if (_blink()) {
    ctx.fillStyle = UI.ACCENT_BLUE;
    ctx.fillText('[ NEXT \u2192 ]', W / 2, 280);
  }
}

// ── Page 1 — Mission Report ───────────────────────────────────────────────

function _drawPage1(ctx, W, H) {
  const lx = W / 2 - 120;

  ctx.textAlign = 'center';
  ctx.font      = FONT_MED;
  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText('MISSION REPORT', W / 2, 80);

  // Stats — left-aligned from lx, values in gold
  ctx.textAlign = 'left';
  ctx.font      = FONT_SMALL;

  const rows = [
    { label: 'LEVELS CLEARED:  ', value: String(_data.level),     y: 140 },
    { label: 'NODES VISITED:   ', value: String(_data.nodeCount),  y: 165 },
    { label: 'FINAL SCORE:     ', value: String(_data.score),      y: 190 },
    { label: 'CREDITS EARNED:  ', value: String(_data.credits),    y: 215 },
  ];

  for (const row of rows) {
    // Measure label to position value correctly
    ctx.fillStyle = UI.TEXT_PRIMARY;
    ctx.fillText(row.label, lx, row.y);
    const labelW = ctx.measureText(row.label).width;
    ctx.fillStyle = UI.ACCENT_GOLD;
    ctx.fillText(row.value, lx + labelW, row.y);
  }

  // Nav
  ctx.textAlign = 'center';
  ctx.font      = FONT_TINY;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('[ \u2190 BACK ]  [ NEXT \u2192 ]', W / 2, 260);
}

// ── Page 2 — Prestige ─────────────────────────────────────────────────────

function _drawPage2(ctx, W, H) {
  ctx.textAlign = 'center';

  if (_data.isFirstPrestige) {
    ctx.font        = FONT_MED;
    ctx.shadowColor = UI.ACCENT_GOLD;
    ctx.shadowBlur  = 10;
    ctx.fillStyle   = UI.ACCENT_GOLD;
    ctx.fillText('\u2605 PRESTIGE EARNED \u2605', W / 2, 80);
    ctx.shadowBlur  = 0;
  } else {
    ctx.font      = FONT_MED;
    ctx.fillStyle = UI.TEXT_PRIMARY;
    ctx.fillText('PRESTIGE LEVEL UP', W / 2, 80);
  }

  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_SECONDARY;
  ctx.fillText('Runs completed: ' + _data.prestigeCount, W / 2, 140);

  // 5-point star badge at (W/2, 220)
  _drawStar(ctx, W / 2, 220, 28, 11);

  ctx.font      = FONT_TINY;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('Badge saved to your record.', W / 2, 260);

  // Begin New Run prompt (blinking)
  if (_blink()) {
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.ACCENT_BLUE;
    ctx.fillText('[ BEGIN NEW RUN ]', W / 2, 290);
  }
}

/**
 * Draw a filled 5-point star.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx  — center x
 * @param {number} cy  — center y
 * @param {number} outerR — outer point radius
 * @param {number} innerR — inner (notch) radius
 */
function _drawStar(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle  = (i * Math.PI) / 5 - Math.PI / 2; // start at top
    const radius = i % 2 === 0 ? outerR : innerR;
    const x      = cx + radius * Math.cos(angle);
    const y      = cy + radius * Math.sin(angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = UI.ACCENT_GOLD;
  ctx.fill();
}
