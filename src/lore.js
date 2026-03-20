/**
 * lore.js — VoidSweep lore and clearance system.
 *
 * Follows the achievements.js pattern: localStorage persistence,
 * event-listener registration guarded by a flag, and simple query API.
 *
 * Clearance levels (C0–C4) gate shop items, node content, and transmissions.
 * Thread system tracks multi-step narrative discoveries across runs.
 *
 * localStorage keys:
 *   asteroids_clearance          → number 0-4
 *   asteroids_run_count          → number
 *   voidsweep_threads            → JSON { [threadId]: ThreadState }
 *   voidsweep_transmission_seen  → JSON { [transmissionId]: boolean }
 */

import { on, emit } from './events.js';
import { storage } from './storage.js';
import { TRANSMISSION_LOG } from './constants.js';

const CLEARANCE_KEY          = 'asteroids_clearance';
const RUN_COUNT_KEY          = 'asteroids_run_count';
const LIFETIME_CONTRACTS_KEY = 'voidsweep_lifetime_contracts';
const THREADS_KEY            = 'voidsweep_threads';
const TRANSMISSIONS_SEEN_KEY = 'voidsweep_transmission_seen';

// Clearance promotion thresholds (contracts completed + credits condition)
const CLEARANCE_THRESHOLDS = [
  // C0 → C1
  { tier: 1, contractsMin: 3, creditsMin: 500,  threadReq: null },
  // C1 → C2 (run 2+ required in later phases — simplified for Phase A)
  { tier: 2, contractsMin: 8, creditsMin: 1500, threadReq: null },
  // C2 → C3
  { tier: 3, contractsMin: 16, creditsMin: 3000, threadReq: null },
  // C3 → C4
  { tier: 4, contractsMin: 24, creditsMin: 5000, threadReq: null },
];

let _clearance         = 0;
let _runCount          = 0;
let _transmissionsSeen = {};
let _threads           = {};

// Lifetime contracts completed and credits accumulated (for promotion checks)
let _lifetimeContracts = 0;
let _lifetimeCredits   = 0;

function _load() {
  _clearance = parseInt(storage.get(CLEARANCE_KEY) ?? '0', 10) || 0;
  _runCount  = parseInt(storage.get(RUN_COUNT_KEY)  ?? '0', 10) || 0;
  try { _transmissionsSeen = JSON.parse(storage.get(TRANSMISSIONS_SEEN_KEY) ?? '{}'); }
  catch { _transmissionsSeen = {}; }
  try { _threads = JSON.parse(storage.get(THREADS_KEY) ?? '{}'); }
  catch { _threads = {}; }
  _lifetimeContracts = parseInt(storage.get(LIFETIME_CONTRACTS_KEY) ?? '0', 10) || 0;
  _lifetimeCredits   = 0; // updated via updateLifetimeCredits()
}

function _saveClearance() {
  storage.set(CLEARANCE_KEY, String(_clearance));
}

function _saveTransmissions() {
  storage.set(TRANSMISSIONS_SEEN_KEY, JSON.stringify(_transmissionsSeen));
}

/**
 * Initialize the lore system. Call once on startGame().
 * Safe to call multiple times — event listeners registered only once.
 */
export function initLore() {
  _load();

  if (initLore._registered) return;
  initLore._registered = true;

  on('run:complete', () => {
    _lifetimeContracts++;
    storage.set(LIFETIME_CONTRACTS_KEY, String(_lifetimeContracts));
    tryPromoteClearance(_lifetimeCredits);
  });
}
initLore._registered = false;

/**
 * Increment the run counter and persist. Call at startGame().
 */
export function incrementRunCount() {
  _runCount++;
  storage.set(RUN_COUNT_KEY, String(_runCount));
}

/**
 * Update lifetime credits total (call from main.js with gs.credits periodically).
 * Used for clearance promotion checks.
 */
export function updateLifetimeCredits(credits) {
  _lifetimeCredits = Math.max(_lifetimeCredits, credits);
  // Clearance promotion fires only at run:complete, not on every frame update
}

/**
 * Check if the player qualifies for a clearance promotion and apply it.
 */
export function tryPromoteClearance(currentCredits = 0) {
  for (const threshold of CLEARANCE_THRESHOLDS) {
    if (_clearance >= threshold.tier) continue;
    if (_clearance !== threshold.tier - 1) continue;
    if (_lifetimeContracts >= threshold.contractsMin &&
        currentCredits >= threshold.creditsMin &&
        (threshold.threadReq === null || _threads[threshold.threadReq]?.completed)) {
      upgradeClearance(threshold.tier);
      break;
    }
  }
}

/**
 * Directly set clearance to a specific tier and persist.
 */
export function upgradeClearance(tier) {
  const prev = _clearance;
  _clearance = tier;
  _saveClearance();
  emit('clearance:promoted', { from: prev, to: tier });
}

/** Returns the current clearance level (0–4). */
export function getClearance() {
  return _clearance;
}

/** Returns the clearance tier as a number from a 'C0'–'C4' string. */
export function clearanceTier(str) {
  return parseInt(str?.slice(1) ?? '0', 10) || 0;
}

/**
 * Returns the first unseen transmission triggered by completing nodeId.
 * Returns null if none pending.
 */
export function getTransmission(nodeId) {
  return TRANSMISSION_LOG.find(t =>
    !_transmissionsSeen[t.id] &&
    t.triggeredBy.type === 'node_complete' &&
    t.triggeredBy.nodeId === nodeId
  ) ?? null;
}

/**
 * Returns the first unseen daily-start transmission.
 * Returns null if none pending.
 */
export function getDailyTransmission() {
  return TRANSMISSION_LOG.find(t =>
    !_transmissionsSeen[t.id] &&
    t.triggeredBy.type === 'daily_start'
  ) ?? null;
}

/**
 * Mark a transmission as seen so it never repeats. Persist immediately.
 */
export function markTransmissionSeen(id) {
  _transmissionsSeen[id] = true;
  _saveTransmissions();
}

/**
 * Returns all seen transmissions sorted by chronologicalIndex.
 * Used for the Transmission Archive view.
 */
export function getArchive() {
  return TRANSMISSION_LOG
    .filter(t => _transmissionsSeen[t.id])
    .sort((a, b) => a.chronologicalIndex - b.chronologicalIndex);
}

/**
 * Returns a teaser fragment for the death/run-summary screen.
 * Picks the first unseen transmission and returns the first 60 chars
 * of its body with a "[SIGNAL LOST]" suffix.
 * If all transmissions are seen, returns a random archive fragment instead.
 */
export function getTeaser() {
  const unseen = TRANSMISSION_LOG.filter(t => !_transmissionsSeen[t.id]);
  const source = unseen.length > 0
    ? unseen[Math.floor(Math.random() * unseen.length)]
    : TRANSMISSION_LOG[Math.floor(Math.random() * TRANSMISSION_LOG.length)];

  const snippet = source.body.slice(0, 60).replace(/\n/g, ' ').trim();
  return `\u2588INTERCEPTED\u2588  "${snippet}..." [SIGNAL LOST]`;
}
