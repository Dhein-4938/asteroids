#!/usr/bin/env node
/**
 * agent-harness.js — multi-strategy batch runner for balance analysis.
 *
 * Runs N simulations with multiple bot strategies and outputs a structured
 * JSON report for automated or manual analysis.
 *
 * Usage:
 *   node scripts/agent-harness.js --runs=200 --seeds=100
 *   node scripts/agent-harness.js --runs=100 --bot=type_aware,aggressive
 *
 * Flags:
 *   --runs=N       runs per bot strategy (default: 100)
 *   --seeds=N      seed count; seeds are 1..N (default: same as --runs)
 *   --bot=LIST     comma-separated bot list (default: all built-ins)
 *   --output=FILE  write JSON report to file (default: stdout)
 */

import { runSimulation, _pickNextNode } from '../src/simulator.js';

const args = Object.fromEntries(
  process.argv.slice(2)
    .filter(a => a.startsWith('--'))
    .map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; })
);

const RUNS      = parseInt(args.runs  ?? '100', 10);
const SEEDS     = parseInt(args.seeds ?? String(RUNS), 10);
const BOT_LIST  = args.bot ? args.bot.split(',') : ['random', 'aggressive', 'economy', 'type_aware'];
const OUT_FILE  = args.output ?? null;
const MAX_FRAMES = 36000;

const BOTS = {
  random:     (_gs) => ({ left: Math.random()<0.15, right: Math.random()<0.15, up: Math.random()<0.40, fire: Math.random()<0.50, tab: false }),
  aggressive: (_gs) => ({ left: false, right: false, up: true, fire: true, tab: false }),
  economy:    (_gs) => ({ left: Math.random()<0.25, right: Math.random()<0.25, up: Math.random()<0.30, fire: Math.random()<0.35, tab: false }),
  type_aware: (_gs) => ({ left: Math.random()<0.20, right: Math.random()<0.20, up: Math.random()<0.45, fire: Math.random()<0.45, tab: false }),
};

// type_aware uses _pickNextNode for map traversal
const MAP_BOTS = {
  type_aware: (mapNodes, unvisitedIds, _cur) => _pickNextNode(mapNodes, unvisitedIds),
};

const report = { generated: new Date().toISOString(), runs: RUNS, seeds: SEEDS, bots: {} };

for (const botName of BOT_LIST) {
  const botFn    = BOTS[botName];
  const mapBotFn = MAP_BOTS[botName] ?? null;
  if (!botFn) { console.error(`Unknown bot: ${botName}`); continue; }

  process.stderr.write(`Running ${RUNS} simulations with bot=${botName}...\n`);

  const results = [];
  let errors = 0;
  for (let i = 0; i < RUNS; i++) {
    const seed = (i % SEEDS) + 1;
    try {
      results.push(runSimulation(seed, botFn, MAX_FRAMES, mapBotFn));
    } catch (e) {
      errors++;
      process.stderr.write(`  FAILED seed=${seed}: ${e.message}\n`);
      if (errors > 10) { process.stderr.write('Too many errors.\n'); break; }
    }
  }

  // Aggregate
  const pct = (arr, p) => { const s=[...arr].sort((a,b)=>a-b); return s[Math.min(Math.floor(s.length*p/100),s.length-1)]; };
  const mean = arr => arr.reduce((a,b)=>a+b,0)/arr.length;

  const scores  = results.map(r=>r.finalScore);
  const credits = results.map(r=>r.finalCredits);
  const levels  = results.map(r=>r.finalLevel);
  const navToks = results.map(r=>r.currencies?.navTokens??0);
  const scrips  = results.map(r=>r.currencies?.scrip??0);
  const deaths  = {};
  results.forEach(r=>{ deaths[r.deathCause]=(deaths[r.deathCause]??0)+1; });

  report.bots[botName] = {
    errors,
    score:      { mean: Math.round(mean(scores)),   p50: pct(scores,50),   p90: pct(scores,90),   max: Math.max(...scores)   },
    credits:    { mean: Math.round(mean(credits)),  p50: pct(credits,50),  p90: pct(credits,90)  },
    currencies: {
      navTokens: { mean: Math.round(mean(navToks)*10)/10, p50: pct(navToks,50) },
      scrip:     { mean: Math.round(mean(scrips)*10)/10,  p50: pct(scrips,50)  },
    },
    level:      { mean: Math.round(mean(levels)*10)/10, max: Math.max(...levels) },
    deaths,
  };

  process.stderr.write(`  score p50=${pct(scores,50)} | level mean=${mean(levels).toFixed(1)} | deaths=${JSON.stringify(deaths)}\n`);
}

const json = JSON.stringify(report, null, 2);
if (OUT_FILE) {
  const { writeFileSync } = await import('fs');
  writeFileSync(OUT_FILE, json);
  process.stderr.write(`\nReport written to ${OUT_FILE}\n`);
} else {
  console.log(json);
}
