#!/usr/bin/env node
/**
 * simulate.js — headless batch runner for balance testing.
 *
 * Usage:
 *   node scripts/simulate.js --runs=100 --seed=20260315 --bot=random
 *   node scripts/simulate.js --runs=10  --bot=aggressive
 *   node scripts/simulate.js --runs=50  --bot=net_player --seed=12345
 *   node scripts/simulate.js --runs=20  --bot-file=./my-bot.js
 *   node scripts/simulate.js --runs=50  --level-cap=15
 *
 * Bot types:
 *   random     — random inputs each frame
 *   aggressive — always thrust and fire
 *   net_player — prefers net tool, fires frequently
 *   economy    — minimises engagement, maximises credits/survival
 *
 * Flags:
 *   --runs=N          number of simulations (default: 10)
 *   --seed=N          base integer seed; runs use seed+0, seed+1, … (default: random)
 *   --bot=TYPE        bot behaviour (default: random)
 *   --bot-file=PATH   load a custom ES module bot (overrides --bot)
 *   --max-frames=N    per-run frame cap (default: 36000 ≈ 10 min at 60 fps)
 *   --level-cap=N     stop each run at level N (0 = no cap; default: 0)
 *
 * Output: human-readable summary + a JSON block for piping.
 *
 * Spawns and spectral types are seeded via rng.js for full determinism.
 */

import { runSimulation } from '../src/simulator.js';

(async () => {

// ── Parse CLI args ────────────────────────────────────────────────────────
const args = Object.fromEntries(
  process.argv.slice(2)
    .filter(a => a.startsWith('--'))
    .map(a => {
      const [k, v] = a.slice(2).split('=');
      return [k, v ?? true];
    })
);

const RUNS       = parseInt(args.runs ?? '10', 10);
const BASE_SEED  = args.seed ? parseInt(args.seed, 10) : null;
const BOT_TYPE   = args.bot ?? 'random';
const MAX_FRAMES = parseInt(args['max-frames'] ?? '36000', 10);
const LEVEL_CAP  = parseInt(args['level-cap'] ?? '0', 10);

// ── Bot definitions ───────────────────────────────────────────────────────
const BOTS = {
  random: (_gs) => ({
    left:  Math.random() < 0.15,
    right: Math.random() < 0.15,
    up:    Math.random() < 0.40,
    fire:  Math.random() < 0.50,
    tab:   Math.random() < 0.01,
  }),

  aggressive: (_gs) => ({
    left:  false,
    right: false,
    up:    true,
    fire:  true,
    tab:   false,
  }),

  net_player: (gs) => {
    const hasNet = (gs.upgrades?.capture_net ?? 0) >= 1;
    return {
      left:  Math.random() < 0.20,
      right: Math.random() < 0.20,
      up:    Math.random() < 0.50,
      fire:  Math.random() < 0.60,
      tab:   hasNet && gs.netAmmo > 0 && Math.random() < 0.05,
    };
  },

  economy: (_gs) => ({
    left:  Math.random() < 0.25,
    right: Math.random() < 0.25,
    up:    Math.random() < 0.30,
    fire:  Math.random() < 0.35,
    tab:   false,
  }),
};

let botFn = BOTS[BOT_TYPE];
if (!botFn) {
  console.error(`Unknown bot: "${BOT_TYPE}". Available: ${Object.keys(BOTS).join(', ')}`);
  process.exit(1);
}

// --bot-file: load a custom ES module bot (overrides --bot)
if (args['bot-file']) {
  const botPath = new URL(args['bot-file'], import.meta.url).href;
  const mod = await import(botPath);
  if (typeof mod.default !== 'function') {
    console.error(`Bot file "${args['bot-file']}" must export a default function(gs) => { left, right, up, fire, tab }`);
    process.exit(1);
  }
  Object.assign(BOTS, { custom: mod.default });
  Object.assign(args, { bot: 'custom' });
  botFn = BOTS.custom;
}

// ── Run simulations ───────────────────────────────────────────────────────
const effectiveBotName = args.bot ?? BOT_TYPE;
const capStr = LEVEL_CAP > 0 ? `, levelCap=${LEVEL_CAP}` : '';
console.log(`\nAsteroids simulator — ${RUNS} run(s), bot=${effectiveBotName}, seed=${BASE_SEED ?? 'random'}, maxFrames=${MAX_FRAMES}${capStr}\n`);

const results  = [];
let errorCount = 0;

for (let i = 0; i < RUNS; i++) {
  const seed = BASE_SEED !== null ? BASE_SEED + i : Date.now() + i;
  try {
    const r = runSimulation(seed, botFn, MAX_FRAMES, null, LEVEL_CAP);
    results.push({ seed, ...r });

    if (RUNS <= 20) {
      const nav = r.currencies?.navTokens ?? 0;
      const scr = r.currencies?.scrip ?? 0;
      process.stdout.write(
        `  run ${String(i + 1).padStart(3)}: ` +
        `lvl=${r.finalLevel} ` +
        `score=${String(r.finalScore).padStart(7)} ` +
        `credits=${String(r.finalCredits).padStart(5)} ` +
        `nav=${nav} scr=${scr} ` +
        `frames=${String(r.frameCount).padStart(6)} ` +
        `[${r.deathCause}]\n`
      );
    } else if ((i + 1) % Math.ceil(RUNS / 10) === 0) {
      process.stdout.write(`  … ${i + 1}/${RUNS} runs complete\n`);
    }
  } catch (err) {
    errorCount++;
    console.error(`  run ${i + 1} FAILED (seed=${seed}): ${err.message}`);
    if (err.stack) console.error(err.stack);
    if (errorCount > 5) { console.error('Too many errors — stopping.'); process.exit(1); }
  }
}

if (results.length === 0) {
  console.error('\nNo successful runs.');
  process.exit(1);
}

// ── Aggregate stats ───────────────────────────────────────────────────────
function pct(arr, p) {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(Math.floor(s.length * p / 100), s.length - 1)];
}
function mean(arr) {
  return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
}

const scores      = results.map(r => r.finalScore);
const credits     = results.map(r => r.finalCredits);
const levels      = results.map(r => r.finalLevel);
const frames      = results.map(r => r.frameCount);
const navToks     = results.map(r => r.currencies?.navTokens ?? 0);
const scrips      = results.map(r => r.currencies?.scrip ?? 0);
const deaths      = {};
const nodeFreq    = {};

// Extended metrics
const ufoKillRates     = results.map(r => r.ufoKillRate ?? 0);
const qFailRates       = results.map(r => r.quarantineFailRate ?? 0);
const ghostComplRates  = results.map(r => r.ghostColonyCompleteRate ?? 0);
const overflowCount    = results.filter(r => r.asteroidCountOverflow).length;
// Per-level credit arrays merged across runs
const allLevelCredits  = [];
results.forEach(r => {
  (r.perLevelCredits ?? []).forEach((c, i) => {
    if (!allLevelCredits[i]) allLevelCredits[i] = [];
    allLevelCredits[i].push(c);
  });
});
const perLevelCreditMeans = allLevelCredits.map(arr => mean(arr));

results.forEach(r => {
  deaths[r.deathCause] = (deaths[r.deathCause] ?? 0) + 1;
  (r.nodesTaken ?? []).forEach(nid => {
    nodeFreq[nid] = (nodeFreq[nid] ?? 0) + 1;
  });
});

const pctFmt = v => (v * 100).toFixed(1) + '%';

console.log('\n── AGGREGATE (' + results.length + ' runs, ' + errorCount + ' failed) ─────────────────────────');
console.log(`  score   mean=${mean(scores).toLocaleString().padStart(8)}  p50=${pct(scores,50).toLocaleString().padStart(8)}  p90=${pct(scores,90).toLocaleString().padStart(8)}  max=${Math.max(...scores).toLocaleString()}`);
console.log(`  credits mean=${String(mean(credits)).padStart(5)}  p50=${String(pct(credits,50)).padStart(5)}  p90=${String(pct(credits,90)).padStart(5)}`);
console.log(`  nav     mean=${String(mean(navToks)).padStart(3)}  p50=${String(pct(navToks,50)).padStart(3)}  p90=${String(pct(navToks,90)).padStart(3)}`);
console.log(`  scrip   mean=${String(mean(scrips)).padStart(3)}  p50=${String(pct(scrips,50)).padStart(3)}  p90=${String(pct(scrips,90)).padStart(3)}`);
console.log(`  level   mean=${(levels.reduce((a,b)=>a+b,0)/levels.length).toFixed(1).padStart(4)}  max=${Math.max(...levels)}`);
console.log(`  frames  mean=${mean(frames).toLocaleString().padStart(7)}  p90=${pct(frames,90).toLocaleString().padStart(7)}`);
console.log(`  deaths  ${JSON.stringify(deaths)}`);
console.log(`  ufoKillRate       mean=${pctFmt(mean(ufoKillRates.map(v => Math.round(v * 100))) / 100)}`);
console.log(`  quarantineFailRate mean=${pctFmt(mean(qFailRates.map(v => Math.round(v * 100))) / 100)}`);
console.log(`  ghostColonyCompleteRate mean=${pctFmt(mean(ghostComplRates.map(v => Math.round(v * 100))) / 100)}`);
console.log(`  asteroidOverflow  ${overflowCount}/${results.length} runs`);
if (perLevelCreditMeans.length > 0) {
  console.log(`  creditsPerLevel   ${perLevelCreditMeans.slice(0, 10).map(v => String(Math.round(v)).padStart(4)).join(' ')}`);
}
console.log('──────────────────────────────────────────────────────────────\n');

const json = {
  runs: results.length, errors: errorCount,
  score:      { mean: mean(scores),   p50: pct(scores,50),   p90: pct(scores,90),   max: Math.max(...scores)   },
  credits:    { mean: mean(credits),  p50: pct(credits,50),  p90: pct(credits,90)  },
  currencies: {
    navTokens: { mean: mean(navToks), p50: pct(navToks,50) },
    scrip:     { mean: mean(scrips),  p50: pct(scrips,50)  },
  },
  level:      { mean: parseFloat((levels.reduce((a,b)=>a+b,0)/levels.length).toFixed(1)), max: Math.max(...levels) },
  frames:     { mean: mean(frames),   p90: pct(frames,90) },
  deaths,
  ufoKillRate:              parseFloat((ufoKillRates.reduce((a,b)=>a+b,0)/ufoKillRates.length).toFixed(3)),
  quarantineFailRate:       parseFloat((qFailRates.reduce((a,b)=>a+b,0)/qFailRates.length).toFixed(3)),
  ghostColonyCompleteRate:  parseFloat((ghostComplRates.reduce((a,b)=>a+b,0)/ghostComplRates.length).toFixed(3)),
  asteroidCountOverflow:    { count: overflowCount, rate: parseFloat((overflowCount/results.length).toFixed(3)) },
  perLevelCredits:          perLevelCreditMeans.map(v => Math.round(v)),
};
console.log(JSON.stringify(json, null, 2));

})();
