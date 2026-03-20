import { wasPressed } from '../input.js';
import { SHOP_ITEMS, SHOP_CATEGORIES, CONTRACTS, SHIP_SKINS, UI } from '../constants.js';
import { getClearance, clearanceTier } from '../lore.js';
import { getUnlocked } from '../achievements.js';
const ALL_CATEGORIES = [...SHOP_CATEGORIES, 'APPEARANCE'];

const FONT_TITLE = `${UI.FONT_LG} "Press Start 2P", monospace`;
const FONT_MED   = `${UI.FONT_MD} "Press Start 2P", monospace`;
const FONT_SMALL = `${UI.FONT_SM} "Press Start 2P", monospace`;

let selectedCatIdx   = 0;  // index into SHOP_CATEGORIES
let selectedItemIdx  = 0;  // index within that category's items
let continueSelected = false;
let categoryFlashTimer = 0; // ms — brief flash when jumping category

let contract      = null;
let levelNum      = 1;
let creditsEarned = 0;

/**
 * Call before showing the shop to set context.
 * @param {number} level
 * @param {number} earned  credits earned this level
 */
export function resetShop(level, earned) {
  levelNum      = level;
  creditsEarned = earned;
  selectedCatIdx   = 0;
  selectedItemIdx  = 0;
  continueSelected = false;
  categoryFlashTimer = 0;
  contract      = CONTRACTS[(level - 1) % CONTRACTS.length];
}

/** Items belonging to a category, in order. */
function catItems(catIdx) {
  const cat = ALL_CATEGORIES[catIdx];
  if (cat === 'APPEARANCE') return SHIP_SKINS.map(s => ({ ...s, category: 'APPEARANCE', maxOwned: 1, isSkin: true }));
  return SHOP_ITEMS.filter(i => i.category === cat);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} W
 * @param {number} H
 * @param {number} dt
 * @param {{ credits: number, upgrades: object, lives: number }} game
 * @returns {'continue'|null}
 */
export function updateAndDrawShop(ctx, W, H, dt, game) {

  // ── Input ──────────────────────────────────────────────────────────────
  const items = catItems(selectedCatIdx);

  if (wasPressed('ArrowUp')) {
    if (continueSelected) {
      continueSelected = false;
      selectedItemIdx  = items.length - 1;
    } else {
      selectedItemIdx--;
      if (selectedItemIdx < 0) selectedItemIdx = 0; // stop at top
    }
  }

  if (wasPressed('ArrowDown')) {
    if (!continueSelected) {
      selectedItemIdx++;
      if (selectedItemIdx >= items.length) {
        continueSelected = true;
        selectedItemIdx  = items.length - 1;
      }
    }
  }

  // Left/Right: jump category (arrow keys only — no A/D aliases)
  if (wasPressed('ArrowLeft')) {
    if (selectedCatIdx > 0) {
      selectedCatIdx--;
      selectedItemIdx  = 0;
      continueSelected = false;
      categoryFlashTimer = 100;
    }
  }
  if (wasPressed('ArrowRight')) {
    if (selectedCatIdx < ALL_CATEGORIES.length - 1) {
      selectedCatIdx++;
      selectedItemIdx  = 0;
      continueSelected = false;
      categoryFlashTimer = 100;
    }
  }

  if (categoryFlashTimer > 0) categoryFlashTimer -= dt * 16.67; // convert frames to ms approx

  if (wasPressed('Enter') || wasPressed(' ')) {
    if (continueSelected) return 'continue';
    const currentItems = catItems(selectedCatIdx);
    const item   = currentItems[selectedItemIdx];
    if (!item) return null;
    const owned  = game.upgrades[item.id] ?? 0;
    const canBuy = _canBuy(item, owned, game.credits, game.lives, game);
    if (canBuy) {
      if (item.isSkin) {
        if (item.id === 'default' || (game.upgrades[`skin_${item.id}`] ?? 0) >= 1) {
          // Already owned or free — just equip
          game.activeSkin = item.id;
          localStorage.setItem('asteroids_skin', item.id);
        } else {
          game.credits -= item.cost;
          game.upgrades[`skin_${item.id}`] = 1;
          game.activeSkin = item.id;
          localStorage.setItem('asteroids_skin', item.id);
        }
      } else {
        game.credits -= effectiveCost(item, owned);
        if (item.id === 'hull_repair') {
          game.lives = Math.min(game.lives + 1, 5);
        } else {
          game.upgrades[item.id] = (game.upgrades[item.id] ?? 0) + 1;
        }
      }
    }
  }

  // ── Draw ───────────────────────────────────────────────────────────────
  ctx.save();

  // Overlay
  ctx.fillStyle = UI.OVERLAY_HEAVIER;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  // ── Header ────────────────────────────────────────────────────────────
  const hdrY = H * 0.06;
  ctx.font      = FONT_TITLE;
  ctx.fillStyle = UI.ACCENT_BLUE;
  ctx.shadowColor = UI.ACCENT_BLUE;
  ctx.shadowBlur  = 16;
  ctx.fillText(`CONTRACT COMPLETE \u2014 LEVEL ${levelNum}`, W / 2, hdrY);
  ctx.shadowBlur = 0;

  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.ACCENT_GREEN;
  ctx.fillText(`Client: ${contract?.client ?? ''}`, W / 2, hdrY + 20);
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText(`Job: ${contract?.job ?? ''}`, W / 2, hdrY + 33);

  ctx.font      = FONT_MED;
  ctx.fillStyle = UI.ACCENT_GOLD;
  ctx.fillText(`Credits earned: \u20a1${creditsEarned}`, W / 2, hdrY + 52);
  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText(`Total credits:  \u20a1${game.credits}`, W / 2, hdrY + 68);

  // Divider
  _divider(ctx, W, hdrY + 82);

  // ── Shop items with category headers ──────────────────────────────────
  const listTop = hdrY + 96;
  const rowH    = 30;
  const catHdrH = 20;

  let y = listTop;

  ALL_CATEGORIES.forEach((cat, ci) => {
    const catItemList = catItems(ci);
    const isActiveCat = ci === selectedCatIdx;
    const isFlashing  = isActiveCat && categoryFlashTimer > 0;

    // Category header
    const hdrColor = isFlashing ? UI.ACCENT_BLUE : (isActiveCat ? UI.TEXT_MUTED : UI.TEXT_DISABLED);
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = hdrColor;
    ctx.textAlign = 'center';

    // Dashes flanking the header
    const label     = `\u2500\u2500 ${cat} `;
    const labelW    = 60;
    const lineStart = W / 2 - 240;
    const lineEnd   = W / 2 + 240;

    ctx.textAlign = 'left';
    ctx.fillText(isActiveCat ? `> ${cat}` : cat, W / 2 - 30, y + catHdrH / 2);

    // Draw dash lines manually
    ctx.strokeStyle = hdrColor;
    ctx.lineWidth   = 1;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(lineStart, y + catHdrH / 2);
    ctx.lineTo(W / 2 - 38, y + catHdrH / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W / 2 + 38, y + catHdrH / 2);
    ctx.lineTo(lineEnd, y + catHdrH / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    y += catHdrH;

    // Items in this category (only for active category)
    if (!isActiveCat) return;
    catItemList.forEach((item, ii) => {
      const owned     = item.isSkin ? (game.upgrades[`skin_${item.id}`] ?? 0) : (game.upgrades[item.id] ?? 0);
      const canAfford = game.credits >= effectiveCost(item, owned);
      const isSel     = !continueSelected && isActiveCat && ii === selectedItemIdx;

      // Row background if selected
      if (isSel) {
        ctx.fillStyle = 'rgba(126, 184, 247, 0.08)';
        ctx.fillRect(W / 2 - 240, y - rowH / 2 + 2, 480, rowH - 4);
      }

      // Selector arrow
      if (isSel) {
        ctx.font      = FONT_MED;
        ctx.fillStyle = UI.ACCENT_BLUE;
        ctx.textAlign = 'right';
        ctx.fillText('>', W / 2 - 218, y);
      }

      // Item name color + suffix
      let nameColor = UI.TEXT_PRIMARY;
      let costColor = UI.ACCENT_GOLD;
      let suffix    = '';

      if (item.isSkin) {
        const isActive  = game.activeSkin === item.id;
        const ownedSkin = item.id === 'default' || (game.upgrades[`skin_${item.id}`] ?? 0) >= 1;
        // Achievement-gated skins
        const unlocked  = getUnlocked();
        const achGate   = item.id === 'ghost' ? 'survivor' : (item.id === 'crimson' ? 'exterminator' : null);
        const achLocked = achGate && !unlocked[achGate];
        if (achLocked) {
          nameColor = UI.TEXT_DISABLED; suffix = ' [LOCKED]'; costColor = UI.TEXT_DISABLED;
        } else if (isActive) {
          suffix = ' [ACTIVE]';  nameColor = item.color;      costColor = UI.TEXT_MUTED;
        } else if (ownedSkin) {
          suffix = ' [OWNED]';   nameColor = UI.ACCENT_GREEN; costColor = UI.TEXT_MUTED;
        } else if (game.credits < item.cost) {
          nameColor = UI.TEXT_MUTED; costColor = UI.TEXT_MUTED;
        }
      } else {
        // Clearance gate check
        const reqClearance = clearanceTier(item.requiredClearance ?? 'C0');
        const isClearanceLocked = getClearance() < reqClearance;

        const isLocked = isClearanceLocked
                      || (item.id === 'railgun' && (game.upgrades.triple_fire ?? 0) >= 1)
                      || (item.id === 'triple_fire' && (game.upgrades.railgun ?? 0) >= 1)
                      || (item.id === 'heavy_net' && (game.upgrades.capture_net ?? 0) < 1)
                      || (item.id === 'neural_interface' && (game.upgrades.capture_net ?? 0) < 1);

        if (item.id === 'capture_net' && owned >= 1) {
          nameColor = UI.ACCENT_GREEN; suffix = ' [OWNED]'; costColor = UI.TEXT_MUTED;
        } else if (isClearanceLocked) {
          nameColor = UI.TEXT_DISABLED;
          suffix    = ` [CLEARANCE ${item.requiredClearance} REQUIRED]`;
          costColor = UI.TEXT_DISABLED;
        } else if (isLocked) {
          nameColor = UI.TEXT_MUTED; suffix = ' [LOCKED]'; costColor = UI.TEXT_MUTED;
        } else if (item.id === 'hull_repair' && game.lives >= 5) {
          nameColor = UI.TEXT_MUTED; suffix = ' [MAX]'; costColor = UI.TEXT_MUTED;
        } else if (item.id !== 'hull_repair' && owned >= item.maxOwned) {
          nameColor = UI.TEXT_MUTED; suffix = ' [MAX]'; costColor = UI.TEXT_MUTED;
        } else if (!canAfford) {
          nameColor = UI.TEXT_MUTED; costColor = UI.TEXT_MUTED;
        }

        if (owned > 0 && item.id !== 'capture_net' && item.maxOwned > 1) {
          suffix    = ` [${owned}/${item.maxOwned}]`;
          nameColor = UI.TEXT_SECONDARY;
        }
      }

      ctx.font      = FONT_MED;
      ctx.fillStyle = nameColor;
      ctx.textAlign = 'left';
      ctx.fillText(`${item.label}${suffix}`, W / 2 - 210, y);

      // Color swatch for skin items
      if (item.isSkin) {
        ctx.fillStyle = item.color;
        ctx.fillRect(W / 2 + 110, y - 6, 12, 12);
        ctx.strokeStyle = UI.TEXT_MUTED;
        ctx.lineWidth   = 1;
        ctx.strokeRect(W / 2 + 110, y - 6, 12, 12);
      }

      ctx.fillStyle = costColor;
      ctx.textAlign = 'right';
      ctx.fillText(`\u20a1${effectiveCost(item, owned)}`, W / 2 + 210, y);

      y += rowH;
    });
  });

  // ── Description panel ─────────────────────────────────────────────────
  const descDividerY = y + 8;
  _divider(ctx, W, descDividerY);

  const currentItems = catItems(selectedCatIdx);
  const selItem = !continueSelected ? currentItems[selectedItemIdx] : null;

  if (selItem) {
    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.TEXT_SECONDARY;
    ctx.textAlign = 'center';
    if (selItem.isSkin) {
      ctx.fillStyle = UI.TEXT_MUTED;
      ctx.fillText('Ship hull color — cosmetic only', W / 2, descDividerY + 14);
      ctx.fillStyle = UI.ACCENT_GREEN;
      ctx.fillText(`\u21b3 Equip to change your ship color`, W / 2, descDividerY + 28);
    } else {
      ctx.fillText(`"${selItem.flavor}"`, W / 2, descDividerY + 14);
      ctx.fillStyle = UI.ACCENT_GREEN;
      ctx.fillText(`\u21b3 ${selItem.mechanical}`, W / 2, descDividerY + 28);
    }
  }

  // ── Continue row ──────────────────────────────────────────────────────
  const continueY = descDividerY + 50;
  _divider(ctx, W, continueY - 14);

  if (continueSelected) {
    ctx.fillStyle = 'rgba(104, 211, 145, 0.12)';
    ctx.fillRect(W / 2 - 240, continueY - 16, 480, 32);
  }
  ctx.font      = FONT_MED;
  ctx.fillStyle = continueSelected ? UI.ACCENT_GREEN : UI.TEXT_MUTED;
  ctx.textAlign = 'center';
  ctx.fillText('[ LAUNCH NEXT MISSION ]', W / 2, continueY);

  // ── Footer hint ───────────────────────────────────────────────────────
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.fillText('\u2190\u2192 category  \u2191\u2193 item  ENTER buy  SPACE launch', W / 2, H - 18);

  ctx.restore();
  return null;
}

function effectiveCost(item, owned) {
  if (Array.isArray(item.costs)) {
    return item.costs[Math.min(owned, item.costs.length - 1)];
  }
  return item.cost;
}

function _canBuy(item, owned, credits, lives, game) {
  if (item.isSkin) {
    if (item.id === 'default') return true; // always equippable, free
    if ((game.upgrades[`skin_${item.id}`] ?? 0) >= 1) return true; // already owned, equip free
    // Achievement-gated skins: ghost requires 'survivor', crimson requires 'exterminator'
    const unlocked = getUnlocked();
    if (item.id === 'ghost'   && !unlocked['survivor'])    return false;
    if (item.id === 'crimson' && !unlocked['exterminator']) return false;
    return credits >= item.cost;
  }
  // Clearance gate
  const reqClearance = clearanceTier(item.requiredClearance ?? 'C0');
  if (getClearance() < reqClearance) return false;
  if (credits < effectiveCost(item, owned)) return false;
  if (item.id === 'hull_repair') return lives < 5;
  if (item.id === 'railgun' && (game.upgrades.triple_fire ?? 0) >= 1) return false;
  if (item.id === 'triple_fire' && (game.upgrades.railgun ?? 0) >= 1) return false;
  if (item.id === 'heavy_net' && (game.upgrades.capture_net ?? 0) < 1) return false;
  if (item.id === 'neural_interface' && (game.upgrades.capture_net ?? 0) < 1) return false;
  return owned < item.maxOwned;
}

function _divider(ctx, W, y) {
  ctx.strokeStyle = UI.TEXT_DISABLED;
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 240, y);
  ctx.lineTo(W / 2 + 240, y);
  ctx.stroke();
}
