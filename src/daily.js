/**
 * daily.js — Daily Challenge streak management and personal-best tracking.
 *
 * localStorage key: 'asteroids_daily'
 * Schema: { lastDate: 'YYYYMMDD'|null, streak: N, bestStreak: N, scores: { 'YYYYMMDD': { score, level } } }
 */

import { storage } from './storage.js';

const STORAGE_KEY = 'asteroids_daily';

/** Returns today's UTC date as 'YYYYMMDD' string. */
export function todayStr() {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

/** Returns yesterday's UTC date as 'YYYYMMDD' string. */
export function yesterdayStr() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export function loadDailyState() {
  try {
    const raw = storage.get(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) { /* ignore */ }
  return { lastDate: null, streak: 0, bestStreak: 0, scores: {} };
}

export function saveDailyState(state) {
  try {
    storage.set(STORAGE_KEY, JSON.stringify(state));
  } catch (_) { /* ignore */ }
}

/** Returns { streak, bestStreak } for display. */
export function getDailyStreak() {
  const { streak, bestStreak } = loadDailyState();
  return { streak, bestStreak };
}

/** Returns { score, level } for today's personal best, or null if no run today. */
export function getDailyBest() {
  const state = loadDailyState();
  const today = todayStr();
  return state.scores[today] ?? null;
}

/**
 * Record a completed daily run.
 * - Same day: update score only if better, no streak change.
 * - Yesterday played: increment streak.
 * - Otherwise: reset streak to 1.
 */
export function recordDailyRun(score, level) {
  const state = loadDailyState();
  const today = todayStr();
  const yesterday = yesterdayStr();

  if (state.lastDate === today) {
    // Replay — only update if this run is better
    const existing = state.scores[today];
    if (!existing || score > existing.score) {
      state.scores[today] = { score, level };
    }
    // No streak change
  } else if (state.lastDate === yesterday) {
    // Consecutive day
    state.streak++;
    state.lastDate = today;
    state.scores[today] = { score, level };
  } else {
    // Missed a day or first run ever
    state.streak = 1;
    state.lastDate = today;
    state.scores[today] = { score, level };
  }

  state.bestStreak = Math.max(state.bestStreak, state.streak);
  saveDailyState(state);
}
