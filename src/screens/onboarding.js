/**
 * onboarding.js — First-run tutorial modal (3 screens).
 *
 * Shown on first launch (no 'voidweep_onboarded' key in localStorage).
 * Also accessible from the pause menu via "HOW TO PLAY".
 *
 * Returns 'done' when the player dismisses the final screen.
 */

import { wasPressed } from '../input.js';
import { UI } from '../constants.js';
import { roundRect, overlay } from '../draw.js';

const SCREENS = [
  {
    title: 'CONTROLS',
    lines: [
      'ARROWS / WASD \u2014 THRUST & ROTATE',
      'SPACE / Z \u2014 FIRE WEAPON',
      'TAB \u2014 SWITCH LASER / NET',
      'P / ESC \u2014 PAUSE GAME',
    ],
  },
  {
    title: 'MAP NAVIGATION',
    lines: [
      'SELECT NODES ON THE SECTOR MAP',
      'CREDITS BUY UPGRADES AT DEBRIEF',
      'FOG CLEARS AS YOU EXPLORE SECTORS',
      'REACH THE TERMINAL NODE TO WIN',
    ],
  },
  {
    title: 'NET VS LASER',
    lines: [
      'LASER \u2014 40% CREDIT YIELD',
      'NET \u2014 100% YIELD, LIMITED AMMO',
      'TAB SWITCHES WEAPON MID-LEVEL',
      '\u2192 PRESS ENTER TO BEGIN',
    ],
  },
];

let _screenIdx = 0;

export function resetOnboarding() {
  _screenIdx = 0;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} W
 * @param {number} H
 * @param {number} dt
 * @returns {'done'|null}
 */
export function updateAndDrawOnboarding(ctx, W, H, dt) {
  overlay(ctx, W, H, 0.85);

  const screen = SCREENS[_screenIdx];
  const isLast = _screenIdx === SCREENS.length - 1;

  const panelW = 520;
  const panelH = 250;
  const panelX = (W - panelW) / 2;
  const panelY = (H - panelH) / 2 - 20;

  ctx.save();
  ctx.fillStyle   = 'rgba(5, 8, 16, 0.98)';
  ctx.strokeStyle = UI.ACCENT_BLUE;
  ctx.lineWidth   = 2;
  ctx.shadowColor = UI.ACCENT_BLUE;
  ctx.shadowBlur  = 12;
  roundRect(ctx, panelX, panelY, panelW, panelH, 8);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  // Progress dots
  const dotY = panelY + 20;
  SCREENS.forEach((_, i) => {
    ctx.beginPath();
    ctx.arc(W / 2 + (i - 1) * 18, dotY, 4, 0, Math.PI * 2);
    ctx.fillStyle   = i === _screenIdx ? UI.ACCENT_BLUE : UI.TEXT_DISABLED;
    ctx.shadowColor = i === _screenIdx ? UI.ACCENT_BLUE : 'transparent';
    ctx.shadowBlur  = i === _screenIdx ? 6 : 0;
    ctx.fill();
    ctx.shadowBlur  = 0;
  });

  // Title
  ctx.font      = `${UI.FONT_MD} "Press Start 2P", monospace`;
  ctx.fillStyle = UI.ACCENT_BLUE;
  ctx.fillText(screen.title, W / 2, panelY + 54);

  // Divider
  ctx.save();
  ctx.strokeStyle = UI.TEXT_DISABLED;
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(panelX + 24, panelY + 72);
  ctx.lineTo(panelX + panelW - 24, panelY + 72);
  ctx.stroke();
  ctx.restore();

  // Content lines
  ctx.font = `${UI.FONT_SM} "Press Start 2P", monospace`;
  screen.lines.forEach((line, i) => {
    const isHighlight = isLast && i === screen.lines.length - 1;
    ctx.fillStyle = isHighlight ? UI.ACCENT_GOLD : UI.TEXT_PRIMARY;
    ctx.fillText(line, W / 2, panelY + 96 + i * 28);
  });

  // Footer hint
  ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
  ctx.fillStyle = UI.TEXT_DISABLED;
  const hintText = isLast
    ? 'ENTER / SPACE TO START'
    : `ENTER / SPACE \u2014 NEXT  (${_screenIdx + 1}/${SCREENS.length})`;
  ctx.fillText(hintText, W / 2, panelY + panelH - 18);

  ctx.restore();

  // Input
  if (wasPressed('Enter') || wasPressed(' ') || wasPressed('ArrowRight')) {
    if (_screenIdx < SCREENS.length - 1) {
      _screenIdx++;
    } else {
      return 'done';
    }
  }
  if (wasPressed('ArrowLeft') && _screenIdx > 0) {
    _screenIdx--;
  }

  return null;
}
