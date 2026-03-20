import { UI, ZONE_GRAPH, CURRENCIES } from '../constants.js';
import { roundRect } from '../draw.js';
import { getTopScore } from '../scores.js';
import { getToast } from '../achievements.js';

const FONT_LARGE = `${UI.FONT_LG} "Press Start 2P", monospace`;
const FONT_SMALL = `${UI.FONT_MD} "Press Start 2P", monospace`;
const FONT_TINY  = `${UI.FONT_SM} "Press Start 2P", monospace`;

/**
 * Draw the HUD overlay during gameplay.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ score, lives, level, credits, currentTool, netUnlocked, contractClient }} game
 * @param {number} W canvas width
 * @param {number} H canvas height
 */
export function drawHUD(ctx, game, W, H) {
  const { score, lives, level, credits = 0, currentTool = 'laser', netUnlocked = false, netAmmo = 0, emergencyActive = false, contractClient = '', isDailyMode = false, activeModifier = null, contractCalloutTimer = 0, contractRun = null, currencies = null, quarantineTimer = 0, quarantineActive = false, threatLevel = 0, saveFailWarning = false } = game;
  const hi = Math.max(getTopScore(), score);

  ctx.save();
  ctx.fillStyle   = UI.TEXT_PRIMARY;
  ctx.strokeStyle = UI.TEXT_PRIMARY;
  ctx.textBaseline = 'top';

  // ── Score (top-left) ──────────────────────────────────────────────────
  ctx.font = FONT_LARGE;
  ctx.fillText(String(score).padStart(6, '0'), 16, 14);

  // ── Hi-score (top-center) ─────────────────────────────────────────────
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('HI', W / 2, 10);
  ctx.font      = FONT_LARGE;
  ctx.fillStyle = UI.ACCENT_BLUE;
  ctx.fillText(String(hi).padStart(6, '0'), W / 2, 22);
  ctx.textAlign = 'left';

  // ── Level (top-right) ─────────────────────────────────────────────────
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.textAlign = 'right';
  ctx.fillText('LVL', W - 16, 10);
  ctx.font      = FONT_LARGE;
  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText(String(level).padStart(2, '0'), W - 16, 22);
  ctx.textAlign = 'left';

  // ── Daily badge (top-right, below level) ─────────────────────────────
  if (isDailyMode) {
    ctx.font      = '8px "Press Start 2P", monospace';
    ctx.fillStyle = UI.ACCENT_GOLD;
    ctx.textAlign = 'right';
    ctx.fillText('DAILY', W - 16, 42);
  }

  // ── Contract modifier badge (top-center, below hi-score) ──────────────
  if (activeModifier && activeModifier.id !== 'standard') {
    ctx.font      = `${UI.FONT_SM} "Press Start 2P", monospace`;
    ctx.fillStyle = activeModifier.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.shadowColor = activeModifier.color;
    ctx.shadowBlur  = 6;
    ctx.fillText(`${activeModifier.icon}  ${activeModifier.name.toUpperCase()}`, W / 2, 42);
    ctx.shadowBlur  = 0;
  }

  // ── NODE progress badge (top-center, below modifier badge) ────────────
  if (contractRun && !isDailyMode) {
    const total = ZONE_GRAPH.nodes.length - 1; // exclude start node
    const done  = contractRun.completedNodes.length;
    ctx.font         = `${UI.FONT_SM} "Press Start 2P", monospace`;
    ctx.fillStyle    = UI.TEXT_MUTED;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`NODE ${done}/${total}`, W / 2, 56);
  }

  // ── Quarantine countdown (top-center, below node badge) ────────────────
  if (quarantineActive) {
    const secs   = Math.max(0, Math.ceil(quarantineTimer));
    const urgent = quarantineTimer < 15;
    const flash  = urgent && Math.floor(Date.now() / 400) % 2 === 0;

    ctx.font         = `${UI.FONT_MD} "Press Start 2P", monospace`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle    = flash ? UI.ACCENT_RED : urgent ? UI.ACCENT_AMBER : UI.ACCENT_GOLD;
    if (urgent) {
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur  = 8;
    }
    ctx.fillText(`\u23f1 ${secs}s`, W / 2, 68);
    ctx.shadowBlur = 0;
  }

  // ── Threat meter (left side, below lives area) ────────────────────────
  if (threatLevel > 0) {
    const dots   = 3; // always 3 dots representing threat 0-5 scale
    const dotR   = 4;
    const dotGap = 12;
    const startX = 18;
    const dotY   = H - 64;
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font         = '6px "Press Start 2P", monospace';
    ctx.fillStyle    = UI.TEXT_MUTED;
    ctx.textAlign    = 'left';
    ctx.fillText('THR', startX, dotY - 10);

    // 0 dots = threat 0; 1 dot = 1-2; 2 dots = 3-4; 3 dots = 5
    const filledDots = threatLevel >= 5 ? 3 : threatLevel >= 3 ? 2 : 1;
    const flashOn    = threatLevel >= 5 && Math.floor(Date.now() / 300) % 2 === 0;

    for (let i = 0; i < dots; i++) {
      const cx     = startX + dotR + i * dotGap;
      const filled = i < filledDots;
      const color  = threatLevel >= 5 ? UI.ACCENT_RED : UI.ACCENT_AMBER;
      ctx.beginPath();
      ctx.arc(cx, dotY, dotR, 0, Math.PI * 2);
      if (filled) {
        ctx.fillStyle    = flashOn && i === filledDots - 1 ? '#ffffff' : color;
        ctx.shadowColor  = color;
        ctx.shadowBlur   = 6;
        ctx.fill();
        ctx.shadowBlur   = 0;
      } else {
        ctx.strokeStyle = UI.TEXT_DISABLED;
        ctx.lineWidth   = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ── Lives (mini ship icons, bottom-left) ──────────────────────────────
  for (let i = 0; i < lives; i++) {
    drawMiniShip(ctx, 20 + i * 28, H - 44);
  }

  // ── Emergency Repair indicator (top-right, below level) ──────────────
  if (emergencyActive) {
    ctx.font      = FONT_TINY;
    ctx.fillStyle = UI.ACCENT_GREEN;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.shadowColor = UI.ACCENT_GREEN;
    ctx.shadowBlur  = 6;
    ctx.fillText('\u26a1 REPAIR READY', W - 16, 42);
    ctx.shadowBlur  = 0;
  }

  // ── Contract client (bottom-left, below lives) ────────────────────────
  if (contractClient) {
    ctx.font      = FONT_TINY;
    ctx.fillStyle = UI.TEXT_DISABLED;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`CLIENT: ${contractClient}`, 14, H - 18);
  }

  // ── Tool indicator (bottom-center) ────────────────────────────────────
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'bottom';
  if (netUnlocked) {
    const ammoColor = netAmmo === 0 ? UI.ACCENT_RED : netAmmo <= 2 ? UI.ACCENT_AMBER : UI.ACCENT_GREEN;
    const netLabel  = currentTool === 'net'
      ? `[NET \u00d7${netAmmo}]`
      : `[LASER]  NET:\u00d7${netAmmo}`;
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = currentTool === 'net' ? ammoColor : UI.ACCENT_BLUE;
    ctx.fillText(netLabel, W / 2, H - 8);
  } else {
    ctx.font      = FONT_TINY;
    ctx.fillStyle = UI.TEXT_DISABLED;
    ctx.fillText('[LASER]  TAB: NET [LOCKED]', W / 2, H - 8);
  }

  // ── Secondary currencies (bottom-right, stacked above credits) ────────
  if (currencies) {
    const FONT_CURR = `${UI.FONT_XS} "Press Start 2P", monospace`;
    ctx.font         = FONT_CURR;
    ctx.textAlign    = 'right';
    ctx.textBaseline = 'bottom';

    // Build list of non-zero currencies in display order
    const currencyOrder = ['navTokens', 'scrip'];
    const activeCurr    = currencyOrder.filter(k => (currencies[k] ?? 0) > 0);

    // Positions: credits at H-14; stack currencies 12px apart above it
    const baseY = H - 14;
    activeCurr.forEach((key, i) => {
      const cfg = CURRENCIES[key];
      const y   = baseY - (activeCurr.length - i) * 12;
      ctx.fillStyle = cfg.color;
      ctx.fillText(`${cfg.icon} ${cfg.abbrev} ${currencies[key]}`, W - 16, y);
    });
  }

  // ── Credits (bottom-right) ────────────────────────────────────────────
  ctx.font         = FONT_SMALL;
  ctx.fillStyle    = UI.TEXT_MUTED;
  ctx.textAlign    = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('\u20a1', W - 16 - 58, H - 20);
  ctx.font      = FONT_LARGE;
  ctx.fillStyle = UI.ACCENT_GOLD;
  ctx.fillText(String(credits).padStart(6, '0'), W - 16, H - 14);

  // ── Save-fail warning banner ───────────────────────────────────────────
  if (saveFailWarning) {
    ctx.save();
    ctx.font         = `${UI.FONT_XS} "Press Start 2P", monospace`;
    ctx.fillStyle    = '#fbbf24';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'top';
    ctx.globalAlpha  = 0.85;
    ctx.fillText('\u26a0 Save unavailable \u2014 progress will be lost this session', W / 2, 2);
    ctx.restore();
  }

  // ── Achievement toast ──────────────────────────────────────────────────
  const toast = getToast();
  if (toast) {
    const toastW = 320;
    const toastH = 42;
    const toastX = (W - toastW) / 2;
    const toastY = 52;

    ctx.save();
    ctx.fillStyle   = 'rgba(10, 15, 30, 0.92)';
    ctx.strokeStyle = UI.ACCENT_GOLD;
    ctx.lineWidth   = 1.5;
    ctx.shadowColor = UI.ACCENT_GOLD;
    ctx.shadowBlur  = 10;
    roundRect(ctx, toastX, toastY, toastW, toastH, 6);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.font         = `${UI.FONT_SM} "Press Start 2P", monospace`;
    ctx.fillStyle    = UI.ACCENT_GOLD;
    ctx.fillText(`\u2605 ${toast.label} \u2605`, W / 2, toastY + 14);

    ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
    ctx.fillStyle = UI.TEXT_SECONDARY;
    ctx.fillText(toast.desc, W / 2, toastY + 28);
    ctx.restore();
  }

  // ── Contract active callout (fades in first 2 seconds of level) ───────
  if (contractCalloutTimer > 0 && activeModifier && activeModifier.id !== 'standard') {
    // Fade in over first 20 frames, hold, fade out over last 30 frames
    let alpha = 1;
    if (contractCalloutTimer > 90)       alpha = (120 - contractCalloutTimer) / 30;
    else if (contractCalloutTimer < 30)  alpha = contractCalloutTimer / 30;
    alpha = Math.max(0, Math.min(1, alpha));

    ctx.save();
    ctx.globalAlpha  = alpha * 0.9;
    ctx.font         = `${UI.FONT_MD} "Press Start 2P", monospace`;
    ctx.fillStyle    = activeModifier.color;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor  = activeModifier.color;
    ctx.shadowBlur   = 12;
    ctx.fillText(`${activeModifier.icon}  CONTRACT ACTIVE: ${activeModifier.name.toUpperCase()}`, W / 2, H / 2 - 60);
    ctx.shadowBlur   = 0;
    ctx.restore();
  }

  ctx.restore();
}

/** Draw a tiny ship icon. */
function drawMiniShip(ctx, x, y) {
  const s = 8;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2); // point up
  ctx.beginPath();
  ctx.moveTo( s,    0);
  ctx.lineTo(-s * 0.6,  s * 0.65);
  ctx.lineTo(-s * 0.3,  0);
  ctx.lineTo(-s * 0.6, -s * 0.65);
  ctx.closePath();
  ctx.strokeStyle = UI.TEXT_PRIMARY;
  ctx.lineWidth   = 1.5;
  ctx.stroke();
  ctx.restore();
}
