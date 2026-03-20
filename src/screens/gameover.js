import { loadScores, submitScore, isHighScore } from '../scores.js';
import { wasPressed } from '../input.js';
import { UI } from '../constants.js';
import { overlay } from '../draw.js';
import { getTeaser } from '../lore.js';

const FONT_TITLE  = '24px "Press Start 2P", monospace';
const FONT_MED    = '11px "Press Start 2P", monospace';
const FONT_SMALL  = '8px "Press Start 2P", monospace';
const FONT_SCORE  = '10px "Press Start 2P", monospace';

// State for name entry
let phase       = 'show';   // 'show' | 'entry' | 'done'
let nameChars   = ['A', 'A', 'A'];
let charIndex   = 0;
let blinkTimer  = 0;
let pendingScore = null;
let pendingCredits = 0;
let _dailyInfo  = null;
let _teaser     = null;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';

export function resetGameOver(finalScore, level, totalCredits = 0, dailyInfo = null) {
  pendingScore   = { score: finalScore, level };
  pendingCredits = totalCredits;
  _dailyInfo     = dailyInfo;
  _teaser        = getTeaser();
  if (isHighScore(finalScore)) {
    phase     = 'entry';
    nameChars = ['A', 'A', 'A'];
    charIndex = 0;
  } else {
    phase = 'show';
  }
  blinkTimer = 0;
}

/**
 * @returns {'title'|null}
 */
export function updateAndDrawGameOver(ctx, W, H, dt) {
  blinkTimer++;

  ctx.save();

  // ── Background overlay ────────────────────────────────────────────────
  overlay(ctx, W, H, 0.88);

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  // ── Title ─────────────────────────────────────────────────────────────
  ctx.font         = FONT_TITLE;
  ctx.fillStyle    = UI.ACCENT_RED;
  ctx.shadowColor  = UI.ACCENT_RED;
  ctx.shadowBlur   = 18;
  ctx.fillText('GAME  OVER', W / 2, H * 0.13);
  ctx.shadowBlur   = 0;

  // ── Final score ───────────────────────────────────────────────────────
  ctx.font      = FONT_MED;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('SCORE', W / 2, H * 0.22);
  ctx.font      = '16px "Press Start 2P", monospace';
  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText(String(pendingScore?.score ?? 0).padStart(6, '0'), W / 2, H * 0.22 + 26);

  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('LEVEL  ' + (pendingScore?.level ?? 1), W / 2, H * 0.22 + 50);

  // ── VoidSweep credits flavor ───────────────────────────────────────────
  const c = pendingCredits;
  const flavor = c < 100
    ? 'VoidSweep Inc. filed bankruptcy.'
    : c < 500
      ? 'Decent haul, rookie.'
      : 'Promoted to Senior Sweeper.';
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.ACCENT_GOLD;
  ctx.fillText('\u20a1' + String(c).padStart(6, '0') + '  earned', W / 2, H * 0.22 + 70);
  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText(flavor, W / 2, H * 0.22 + 88);

  // ── Intercepted signal teaser ─────────────────────────────────────────
  if (_teaser) {
    ctx.font         = '6px "Press Start 2P", monospace';
    ctx.fillStyle    = 'rgba(103,232,249,0.55)';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    const words      = _teaser;
    ctx.fillText(words, W / 2, H * 0.38);
  }

  // ── Daily challenge panel OR high score table ─────────────────────────
  if (_dailyInfo) {
    _drawDailyPanel(ctx, W, H);
  } else {
    _drawScoreTable(ctx, W, H);
  }

  // ── Name entry (available even in daily mode for leaderboard) ─────────
  if (phase === 'entry') {
    _drawNameEntry(ctx, W, H);
    const done = _handleNameEntry();
    if (done) {
      submitScore(nameChars.join(''), pendingScore.score, pendingScore.level);
      phase = 'done';
    }
  }

  // ── Press to continue ─────────────────────────────────────────────────
  if (phase !== 'entry') {
    if (Math.floor(blinkTimer / 30) % 2 === 0) {
      ctx.font      = FONT_MED;
      ctx.fillStyle = UI.TEXT_PRIMARY;
      ctx.fillText('PRESS  ENTER  TO  CONTINUE', W / 2, H * 0.93);
    }
    if (wasPressed('Enter') || wasPressed(' ')) {
      ctx.restore();
      return 'title';
    }
  }

  ctx.restore();
  return null;
}

// ── Helpers ──────────────────────────────────────────────────────────────

function _drawScoreTable(ctx, W, H) {
  const scores = loadScores();
  const tableY = H * 0.42;
  const rowH   = 26;

  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('HIGH  SCORES', W / 2, tableY);

  // Divider
  ctx.strokeStyle = UI.TEXT_DISABLED;
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 160, tableY + 14);
  ctx.lineTo(W / 2 + 160, tableY + 14);
  ctx.stroke();

  scores.forEach((entry, i) => {
    const y        = tableY + 28 + i * rowH;
    const isCurrent = pendingScore && entry.score === pendingScore.score;
    ctx.font      = FONT_SCORE;
    ctx.fillStyle = isCurrent ? UI.ACCENT_GOLD : (i === 0 ? UI.ACCENT_BLUE : UI.TEXT_MUTED);

    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.`, W / 2 - 150, y);
    ctx.fillText(entry.name || 'AAA', W / 2 - 120, y);
    ctx.textAlign = 'right';
    ctx.fillText(String(entry.score).padStart(6, '0'), W / 2 + 150, y);
    ctx.textAlign = 'center';
  });

  // Fill empty slots
  for (let i = scores.length; i < 5; i++) {
    const y = tableY + 28 + i * rowH;
    ctx.font      = FONT_SCORE;
    ctx.fillStyle = UI.TEXT_DISABLED;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.`, W / 2 - 150, y);
    ctx.fillText('---', W / 2 - 120, y);
    ctx.textAlign = 'right';
    ctx.fillText('------', W / 2 + 150, y);
    ctx.textAlign = 'center';
  }
}

function _drawNameEntry(ctx, W, H) {
  const entryY = H * 0.86;

  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.ACCENT_BLUE;
  ctx.fillText('NEW  HIGH  SCORE!  ENTER  NAME:', W / 2, entryY - 20);

  // Three character boxes
  const boxW = 34;
  const gap  = 10;
  const totalW = boxW * 3 + gap * 2;
  const startX = W / 2 - totalW / 2;

  nameChars.forEach((ch, i) => {
    const x      = startX + i * (boxW + gap);
    const active = i === charIndex;

    ctx.strokeStyle = active ? UI.ACCENT_BLUE : UI.TEXT_MUTED;
    ctx.lineWidth   = active ? 2 : 1;
    ctx.strokeRect(x, entryY, boxW, 32);

    // Blink active cursor
    if (!active || Math.floor(blinkTimer / 15) % 2 === 0) {
      ctx.font      = FONT_MED;
      ctx.fillStyle = active ? UI.TEXT_PRIMARY : UI.TEXT_MUTED;
      ctx.fillText(ch, x + boxW / 2, entryY + 16);
    }
  });

  ctx.font      = FONT_SMALL;
  ctx.fillStyle = UI.TEXT_DISABLED;
  ctx.fillText('UP/DOWN  ·  LEFT/RIGHT  ·  ENTER', W / 2, entryY + 48);
}

function _handleNameEntry() {
  if (wasPressed('ArrowUp')    || wasPressed('w') || wasPressed('W')) _cycleChar(1);
  if (wasPressed('ArrowDown')  || wasPressed('s') || wasPressed('S')) _cycleChar(-1);
  if (wasPressed('ArrowRight') || wasPressed('d') || wasPressed('D')) {
    charIndex = Math.min(charIndex + 1, nameChars.length - 1);
  }
  if (wasPressed('ArrowLeft')  || wasPressed('a') || wasPressed('A')) {
    charIndex = Math.max(charIndex - 1, 0);
  }
  if (wasPressed('Enter')) return true; // done
  return false;
}

function _cycleChar(dir) {
  const idx = ALPHABET.indexOf(nameChars[charIndex]);
  nameChars[charIndex] = ALPHABET[(idx + dir + ALPHABET.length) % ALPHABET.length];
}

function _drawDailyPanel(ctx, W, H) {
  const { streak, bestStreak, best } = _dailyInfo;
  const tableY = H * 0.42;
  const rowH   = 26;

  ctx.font         = FONT_SMALL;
  ctx.fillStyle    = UI.ACCENT_GOLD;
  ctx.shadowColor  = UI.ACCENT_GOLD;
  ctx.shadowBlur   = 8;
  ctx.textAlign    = 'center';
  ctx.fillText('DAILY  CHALLENGE', W / 2, tableY);
  ctx.shadowBlur   = 0;

  // Divider
  ctx.strokeStyle = UI.TEXT_DISABLED;
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 160, tableY + 14);
  ctx.lineTo(W / 2 + 160, tableY + 14);
  ctx.stroke();

  let y = tableY + 34;

  // Score
  ctx.font      = FONT_SCORE;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('SCORE', W / 2, y);
  y += rowH;
  ctx.font      = FONT_MED;
  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText(String(pendingScore?.score ?? 0).padStart(7, '0'), W / 2, y);
  y += rowH;

  // Streak
  ctx.font      = FONT_SCORE;
  ctx.fillStyle = streak > 1 ? UI.ACCENT_GOLD : UI.TEXT_MUTED;
  ctx.fillText(`STREAK: ${streak} DAY${streak !== 1 ? 'S' : ''}`, W / 2, y);
  y += rowH;

  // Best streak
  ctx.font      = FONT_SCORE;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText(`BEST STREAK: ${bestStreak} DAY${bestStreak !== 1 ? 'S' : ''}`, W / 2, y);
  y += rowH;

  // Today's personal best
  if (best) {
    const isNewBest = !best || (pendingScore?.score ?? 0) >= best.score;
    ctx.font      = FONT_SCORE;
    ctx.fillStyle = isNewBest ? UI.ACCENT_GREEN : UI.TEXT_MUTED;
    ctx.fillText(
      isNewBest
        ? `NEW BEST: ${String(best.score).padStart(7, '0')}`
        : `TODAY\'S BEST: ${String(best.score).padStart(7, '0')}`,
      W / 2, y
    );
  }
}
