import { wasPressed } from '../input.js';
import { UI, BLACK_HOLE_TOKEN_COST } from '../constants.js';

const FONT_TITLE = `${UI.FONT_LG} "Press Start 2P", monospace`;
const FONT_MED   = `${UI.FONT_MD} "Press Start 2P", monospace`;
const FONT_SMALL = `${UI.FONT_SM} "Press Start 2P", monospace`;

const TYPE_COLORS = {
  standard:    '#7eb8f7',
  salvage:     '#68d391',
  hostile:     '#f56565',
  contested:   '#f6c90e',
  waystation:  '#67e8f9',
  derelict:    '#94a3b8',
  beacon:      '#67e8f9',
  quarantine:  '#f56565',
  ghost_colony:'#a0aec0',
  black_hole:  '#f472b6',
  hq:          '#7eb8f7',
  black_market:'#f6a623',
};

let _availableDests = [];
let _selectedIdx    = 0;

/**
 * Populate destination list from fog-of-war minus current + completed nodes.
 * @param {object} gs
 */
export function resetBlackHole(gs) {
  _selectedIdx    = 0;
  _availableDests = [];

  if (!gs.mapState || !gs._fogOfWar) return;

  const completedSet = new Set(gs.contractRun.completedNodes);
  const currentId    = gs.contractRun.currentNodeId;

  _availableDests = gs.mapState.nodes
    .filter(n =>
      gs._fogOfWar.has(n.id) &&
      n.id !== currentId      &&
      !completedSet.has(n.id)
    )
    .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} W
 * @param {number} H
 * @param {number} dt
 * @param {object} gs — live gs reference
 * @returns {{ jumpToNodeId: string } | 'cancel' | null}
 */
export function updateAndDrawBlackHole(ctx, W, H, dt, gs) {
  const canJump = (gs.currencies?.navTokens ?? 0) >= BLACK_HOLE_TOKEN_COST;

  // ── Input ────────────────────────────────────────────────────────────────
  if (wasPressed('ArrowUp')) {
    _selectedIdx = Math.max(0, _selectedIdx - 1);
  }
  if (wasPressed('ArrowDown')) {
    _selectedIdx = Math.min(_availableDests.length - 1, _selectedIdx + 1);
  }

  if (wasPressed('Enter')) {
    if (_availableDests.length > 0 && canJump) {
      return { jumpToNodeId: _availableDests[_selectedIdx].id };
    }
  }
  if (wasPressed('Escape')) {
    return 'cancel';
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
  ctx.fillStyle   = '#f472b6';
  ctx.shadowColor = '#f472b6';
  ctx.shadowBlur  = 16;
  ctx.fillText('SPATIAL THRESHOLD POINT', W / 2, hdrY);
  ctx.shadowBlur  = 0;

  ctx.font      = FONT_MED;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText(`COST: ${BLACK_HOLE_TOKEN_COST} NAV TOKENS  |  BALANCE: ${gs.currencies?.navTokens ?? 0}`, W / 2, hdrY + 24);

  _divider(ctx, W, hdrY + 40);

  // Destination list
  const listTop = hdrY + 60;
  const rowH    = 28;

  if (_availableDests.length === 0) {
    ctx.font      = FONT_MED;
    ctx.fillStyle = UI.TEXT_MUTED;
    ctx.fillText('NO DESTINATIONS IN RANGE', W / 2, listTop + 20);
  } else {
    _availableDests.forEach((dest, i) => {
      const isSel = i === _selectedIdx;
      const y     = listTop + i * rowH;

      if (isSel) {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.08)';
        ctx.fillRect(W / 2 - 200, y - rowH / 2 + 4, 400, rowH - 8);
      }

      const typeColor = TYPE_COLORS[dest.type] ?? UI.TEXT_PRIMARY;

      if (isSel) {
        ctx.font      = FONT_MED;
        ctx.fillStyle = '#f472b6';
        ctx.textAlign = 'right';
        ctx.fillText('>', W / 2 - 178, y);
      }

      ctx.font      = FONT_MED;
      ctx.fillStyle = typeColor;
      ctx.textAlign = 'left';
      ctx.fillText(dest.label, W / 2 - 170, y);

      ctx.fillStyle = UI.TEXT_DISABLED;
      ctx.textAlign = 'right';
      ctx.fillText(dest.type.replace('_', ' ').toUpperCase(), W / 2 + 190, y);
    });
  }

  // Insufficient tokens warning
  if (!canJump) {
    const warnY = listTop + Math.max(_availableDests.length, 1) * rowH + 14;
    _divider(ctx, W, warnY - 8);
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.ACCENT_RED;
    ctx.textAlign = 'center';
    ctx.fillText(
      `INSUFFICIENT NAV TOKENS \u2014 ${gs.currencies?.navTokens ?? 0}/${BLACK_HOLE_TOKEN_COST}`,
      W / 2, warnY + 12
    );
  }

  // Footer
  _divider(ctx, W, H - 38);
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.textAlign = 'center';
  ctx.fillText(
    canJump
      ? '\u2191\u2193 destination  ENTER jump  ESC cancel'
      : 'ESC \u2014 CANCEL',
    W / 2, H - 22
  );

  ctx.restore();
  return null;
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
