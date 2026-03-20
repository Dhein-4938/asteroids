import { wasPressed } from '../input.js';
import { UI } from '../constants.js';
import { roundRect, overlay } from '../draw.js';

const FONT_TITLE  = '20px "Press Start 2P", monospace';
const FONT_ITEM   = '11px "Press Start 2P", monospace';
const FONT_HINT   = '8px "Press Start 2P", monospace';

const MENU_ITEMS  = ['RESUME', 'HOW TO PLAY', 'RESTART', 'QUIT TO TITLE'];
let selectedIndex = 0;

export function resetPause() {
  selectedIndex = 0;
}

/**
 * Draw the pause overlay and handle menu navigation.
 * @returns {'playing'|'restart'|'title'|null}
 */
export function updateAndDrawPause(ctx, W, H, dt) {
  ctx.save();
  overlay(ctx, W, H, 0.80);

  // ── Panel ─────────────────────────────────────────────────────────────
  const panelW = 340;
  const panelH = 260;
  const panelX = (W - panelW) / 2;
  const panelY = (H - panelH) / 2;

  ctx.fillStyle   = 'rgba(10, 15, 30, 0.95)';
  ctx.strokeStyle = UI.ACCENT_BLUE;
  ctx.lineWidth   = 2;
  roundRect(ctx, panelX, panelY, panelW, panelH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  // Title
  ctx.font      = FONT_TITLE;
  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText('PAUSED', W / 2, panelY + 40);

  // Divider
  ctx.strokeStyle = UI.TEXT_MUTED;
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(panelX + 24, panelY + 68);
  ctx.lineTo(panelX + panelW - 24, panelY + 68);
  ctx.stroke();

  // Menu items
  MENU_ITEMS.forEach((item, i) => {
    const y       = panelY + 100 + i * 36;
    const active  = i === selectedIndex;
    ctx.font      = FONT_ITEM;
    ctx.fillStyle = active ? UI.ACCENT_BLUE : UI.TEXT_MUTED;
    if (active) {
      ctx.fillText('> ' + item + ' <', W / 2, y);
    } else {
      ctx.fillText(item, W / 2, y);
    }
  });

  // Hint
  ctx.font      = FONT_HINT;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.fillText('UP/DOWN  ·  ENTER  TO  SELECT  ·  P  TO  RESUME', W / 2, panelY + panelH - 16);

  ctx.restore();

  // ── Navigation ────────────────────────────────────────────────────────
  if (wasPressed('ArrowUp')   || wasPressed('w') || wasPressed('W')) {
    selectedIndex = (selectedIndex - 1 + MENU_ITEMS.length) % MENU_ITEMS.length;
  }
  if (wasPressed('ArrowDown') || wasPressed('s') || wasPressed('S')) {
    selectedIndex = (selectedIndex + 1) % MENU_ITEMS.length;
  }

  // P or Escape resumes
  if (wasPressed('p') || wasPressed('P') || wasPressed('Escape')) return 'playing';

  if (wasPressed('Enter') || wasPressed(' ')) {
    if (selectedIndex === 0) return 'playing';
    if (selectedIndex === 1) return 'how_to_play';
    if (selectedIndex === 2) return 'restart';
    if (selectedIndex === 3) return 'title';
  }

  return null;
}

// roundRect imported from ../draw.js
