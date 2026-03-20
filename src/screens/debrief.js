import { wasPressed } from '../input.js';
import { UI, ZONE_GRAPH } from '../constants.js';
import { roundRect, overlay } from '../draw.js';

const FONT_TITLE = `${UI.FONT_LG} "Press Start 2P", monospace`;
const FONT_MED   = `${UI.FONT_MD} "Press Start 2P", monospace`;
const FONT_SMALL = `${UI.FONT_SM} "Press Start 2P", monospace`;

let _snap        = null;
let _autoTimer   = 0;   // counts down in dt units (60fps normalized)
let _blinkTimer  = 0;

const AUTO_ADVANCE_FRAMES = 300; // ~5 seconds at 60fps

/**
 * @param {{ level, score, levelCredits, credits, contract, upgrades, contractRun, pendingPermanentReward }} snap
 */
export function resetDebrief(snap) {
  _snap       = snap;
  _autoTimer  = AUTO_ADVANCE_FRAMES;
  _blinkTimer = 0;
}

/**
 * @returns {'shop'|null}
 */
export function updateAndDrawDebrief(ctx, W, H, dt) {
  _autoTimer  -= dt;
  _blinkTimer += dt;

  const _returnSignal = _snap?.contractRun?.runComplete ? 'new_contract' : 'shop';
  if (_autoTimer <= 0) return _returnSignal;
  if (wasPressed('Enter') || wasPressed(' ')) return _returnSignal;

  const { level, score, levelCredits, credits, contract, upgrades, isDailyMode, contractRun, pendingPermanentReward } = _snap;
  const runComplete = contractRun?.runComplete ?? false;

  ctx.save();

  overlay(ctx, W, H, 0.88);

  // Panel card
  const panelW = 480;
  const panelH = pendingPermanentReward ? 400 : 360;
  const panelX = (W - panelW) / 2;
  const panelY = (H - panelH) / 2;

  ctx.fillStyle   = 'rgba(10, 15, 30, 0.97)';
  ctx.strokeStyle = runComplete ? UI.ACCENT_GOLD : UI.ACCENT_GREEN;
  ctx.lineWidth   = 2;
  roundRect(ctx, panelX, panelY, panelW, panelH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  let y = panelY + 36;

  // Header
  ctx.font        = FONT_TITLE;
  ctx.fillStyle   = runComplete ? UI.ACCENT_GOLD : UI.ACCENT_GREEN;
  ctx.shadowColor = runComplete ? UI.ACCENT_GOLD : UI.ACCENT_GREEN;
  ctx.shadowBlur  = 14;
  ctx.fillText(runComplete ? 'CONTRACT FULFILLED' : 'MISSION COMPLETE', W / 2, y);
  ctx.shadowBlur  = 0;

  y += 26;

  // Contract client/job (or Daily Challenge sub-header)
  if (isDailyMode) {
    ctx.font         = FONT_SMALL;
    ctx.fillStyle    = UI.ACCENT_GOLD;
    ctx.shadowColor  = UI.ACCENT_GOLD;
    ctx.shadowBlur   = 6;
    ctx.fillText('DAILY  CHALLENGE', W / 2, y);
    ctx.shadowBlur   = 0;
    y += 14;
  } else if (runComplete) {
    const totalNodes = ZONE_GRAPH.nodes.length - 1;
    const done       = (contractRun?.completedNodes?.length ?? 0);
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.TEXT_SECONDARY;
    ctx.fillText(`PATH: ${done} nodes \u2014 \u20a1${credits} credits earned`, W / 2, y);
    y += 14;
  } else if (contract) {
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.TEXT_SECONDARY;
    ctx.fillText(`${contract.client}`, W / 2, y);
    y += 14;
    ctx.fillStyle = UI.TEXT_MUTED;
    ctx.fillText(`${contract.job}`, W / 2, y);
    y += 14;
  }

  // Divider
  _divider(ctx, panelX, panelW, y + 4);
  y += 18;

  // Level cleared
  ctx.font      = FONT_MED;
  ctx.fillStyle = UI.ACCENT_BLUE;
  ctx.fillText(`LEVEL ${level} CLEARED`, W / 2, y);
  y += 26;

  // Credits earned / total
  ctx.font      = FONT_MED;
  ctx.fillStyle = UI.ACCENT_GOLD;
  ctx.fillText(`Credits earned: \u20a1${levelCredits}`, W / 2, y);
  y += 20;
  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText(`Total credits:  \u20a1${credits}`, W / 2, y);
  y += 26;

  // Divider
  _divider(ctx, panelX, panelW, y);
  y += 16;

  // Upgrades owned
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('EQUIPMENT', W / 2, y);
  y += 16;

  const upgradeLabels = {
    capture_net:      'Capture Net',
    targeting_chip:   'Targeting Chip',
    triple_fire:      'Triple Fire',
    engine_boost:     'Engine Boost',
    shield:           'Reinforced Hull',
    overcharge_core:  'Overcharge Core',
    reactive_armor:   'Reactive Armor',
    neural_interface: 'Neural Interface',
  };

  const ownedList = Object.entries(upgrades)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => upgradeLabels[k] ? `${upgradeLabels[k]}${v > 1 ? ` x${v}` : ''}` : null)
    .filter(Boolean);

  if (ownedList.length === 0) {
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.TEXT_DISABLED;
    ctx.fillText('— none —', W / 2, y);
    y += 14;
  } else {
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.ACCENT_GREEN;
    ctx.fillText(ownedList.join('  \u00b7  '), W / 2, y);
    y += 14;
  }

  // Permanent reward banner
  if (pendingPermanentReward) {
    _divider(ctx, panelX, panelW, y + 4);
    y += 18;
    ctx.font        = FONT_SMALL;
    ctx.fillStyle   = UI.ACCENT_GOLD;
    ctx.shadowColor = UI.ACCENT_GOLD;
    ctx.shadowBlur  = 10;
    ctx.fillText('PERMANENT REWARD UNLOCKED', W / 2, y);
    ctx.shadowBlur  = 0;
    y += 16;
    ctx.font      = FONT_MED;
    ctx.fillStyle = UI.ACCENT_GOLD;
    ctx.fillText(pendingPermanentReward.label, W / 2, y);
    y += 16;
  }

  // Divider
  _divider(ctx, panelX, panelW, y + 4);
  y += 20;

  // Blinking prompt
  const showPrompt = Math.floor(_blinkTimer / 30) % 2 === 0;
  if (showPrompt) {
    const promptText = isDailyMode
      ? '[ENTER] NEXT LEVEL'
      : runComplete
        ? '[ENTER] START NEW CONTRACT'
        : '[ENTER] PROCEED TO SHOP';
    ctx.font      = FONT_MED;
    ctx.fillStyle = UI.ACCENT_GREEN;
    ctx.fillText(promptText, W / 2, y);
  }

  // Auto-advance progress hint
  const secsLeft = Math.ceil(_autoTimer / 60);
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.fillText(`auto-advancing in ${secsLeft}s`, W / 2, panelY + panelH - 16);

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
