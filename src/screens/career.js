/**
 * career.js — Career Stats screen.
 * Accessible from title via "C" key.
 */

import { wasPressed } from '../input.js';
import { UI } from '../constants.js';
import { getCareerStats } from '../scores.js';
import { getPrestigeCount } from './hqFinale.js';

const FONT_TITLE = `${UI.FONT_LG} "Press Start 2P", monospace`;
const FONT_MED   = `${UI.FONT_MD} "Press Start 2P", monospace`;
const FONT_SMALL = `${UI.FONT_SM} "Press Start 2P", monospace`;
const FONT_TINY  = `${UI.FONT_XS} "Press Start 2P", monospace`;

export function resetCareer() {
  // nothing to reset — reads live from storage each frame
}

export function updateAndDrawCareer(ctx, W, H, dt) {
  if (wasPressed('Escape') || wasPressed('Enter') || wasPressed(' ') || wasPressed('c') || wasPressed('C')) {
    return 'back';
  }
  _draw(ctx, W, H);
  return null;
}

function _draw(ctx, W, H) {
  const s = getCareerStats();

  ctx.save();
  ctx.fillStyle = 'rgba(5,8,16,0.97)';
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'top';

  // Title
  ctx.font        = FONT_MED;
  ctx.fillStyle   = UI.ACCENT_BLUE;
  ctx.shadowColor = UI.ACCENT_BLUE;
  ctx.shadowBlur  = 10;
  ctx.fillText('CONTRACTOR RECORD', W / 2, 40);
  ctx.shadowBlur  = 0;

  // Stats grid — 2 columns
  const stats = [
    { label: 'TOTAL RUNS',       value: String(s.totalRuns ?? 0)                          },
    { label: 'PRESTIGE BADGES',  value: String(getPrestigeCount())                        },
    { label: 'BEST SCORE',       value: String(s.bestScore ?? 0).padStart(6, '0')         },
    { label: 'BEST CREDITS',     value: `\u20a1${s.bestCredits ?? 0}`                     },
    { label: 'TOTAL SCORE',      value: String(s.totalScore ?? 0)                         },
    { label: 'TOTAL CREDITS',    value: `\u20a1${s.totalCredits ?? 0}`                    },
    { label: 'ASTEROIDS BUSTED', value: String(s.totalAsteroids ?? 0)                     },
    { label: 'NET CAPTURES',     value: String(s.totalNetCaptures ?? 0)                   },
    { label: 'LEVELS CLEARED',   value: String(s.totalLevels ?? 0)                        },
    { label: 'NODES CLEARED',    value: String(Object.values(s.nodeClearCounts ?? {}).reduce((a,b)=>a+b,0)) },
  ];

  ctx.textAlign = 'left';
  const colW  = W / 2 - 20;
  const startY = 100;
  const rowH   = 36;

  stats.forEach((row, i) => {
    const col = i % 2;
    const rx  = col === 0 ? 40 : W / 2 + 20;
    const ry  = startY + Math.floor(i / 2) * rowH;

    ctx.font      = FONT_TINY;
    ctx.fillStyle = UI.TEXT_MUTED;
    ctx.fillText(row.label, rx, ry);

    ctx.font      = FONT_SMALL;
    ctx.fillStyle = UI.TEXT_PRIMARY;
    ctx.fillText(row.value, rx, ry + 14);
  });

  // Node type breakdown (if any data)
  const ncounts = s.nodeClearCounts ?? {};
  const nodeEntries = Object.entries(ncounts).filter(([,v]) => v > 0);
  if (nodeEntries.length > 0) {
    const byY = startY + Math.ceil(stats.length / 2) * rowH + 10;
    ctx.textAlign = 'center';
    ctx.font      = FONT_TINY;
    ctx.fillStyle = UI.TEXT_MUTED;
    ctx.fillText('NODES BY TYPE', W / 2, byY);

    const line = nodeEntries.map(([k, v]) => `${k.replace('_', ' ')}: ${v}`).join('   ');
    ctx.font      = FONT_TINY;
    ctx.fillStyle = UI.TEXT_SECONDARY;
    ctx.fillText(line, W / 2, byY + 14);
  }

  // Back prompt
  ctx.textAlign = 'center';
  ctx.font      = FONT_TINY;
  ctx.fillStyle = UI.TEXT_MUTED;
  ctx.fillText('[ ESC / ENTER ] BACK', W / 2, H - 30);

  ctx.restore();
}
