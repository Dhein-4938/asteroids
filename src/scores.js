import { HIGH_SCORE_COUNT, HIGH_SCORE_KEY } from './constants.js';
import { storage } from './storage.js';

const CAREER_KEY = 'voidsweep_career';

export function getCareerStats() {
  try {
    return JSON.parse(storage.get(CAREER_KEY) || '{}');
  } catch { return {}; }
}

export function recordRunToCareer({ score, credits, asteroidsDestroyed, netCaptures, levelsCleared, nodeTypes }) {
  const s = getCareerStats();
  s.totalRuns         = (s.totalRuns ?? 0) + 1;
  s.totalScore        = (s.totalScore ?? 0) + score;
  s.totalCredits      = (s.totalCredits ?? 0) + credits;
  s.totalAsteroids    = (s.totalAsteroids ?? 0) + asteroidsDestroyed;
  s.totalNetCaptures  = (s.totalNetCaptures ?? 0) + netCaptures;
  s.totalLevels       = (s.totalLevels ?? 0) + levelsCleared;
  s.bestScore         = Math.max(s.bestScore ?? 0, score);
  s.bestCredits       = Math.max(s.bestCredits ?? 0, credits);
  // node type tallies
  s.nodeClearCounts = s.nodeClearCounts ?? {};
  if (Array.isArray(nodeTypes)) {
    for (const t of nodeTypes) {
      s.nodeClearCounts[t] = (s.nodeClearCounts[t] ?? 0) + 1;
    }
  }
  storage.set(CAREER_KEY, JSON.stringify(s));
}

/**
 * @typedef {{ name: string, score: number, level: number }} ScoreEntry
 */

/** Load the top scores from storage. Returns array of ScoreEntry. */
export function loadScores() {
  try {
    const raw = storage.get(HIGH_SCORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, HIGH_SCORE_COUNT);
  } catch {
    return [];
  }
}

/** Save scores array to storage (sorted, capped). */
function saveScores(scores) {
  const sorted = [...scores]
    .sort((a, b) => b.score - a.score)
    .slice(0, HIGH_SCORE_COUNT);
  storage.set(HIGH_SCORE_KEY, JSON.stringify(sorted));
  return sorted;
}

/**
 * Submit a new score. Returns the updated leaderboard.
 * @param {string} name
 * @param {number} score
 * @param {number} level
 */
export function submitScore(name, score, level) {
  const current = loadScores();
  current.push({ name: name.toUpperCase().slice(0, 3) || 'AAA', score, level });
  return saveScores(current);
}

/**
 * Returns true if the score qualifies for the leaderboard
 * (i.e. top-N or table not yet full).
 */
export function isHighScore(score) {
  const scores = loadScores();
  if (scores.length < HIGH_SCORE_COUNT) return true;
  return score > (scores[scores.length - 1]?.score ?? 0);
}

/** Return the highest recorded score (0 if none). */
export function getTopScore() {
  const scores = loadScores();
  return scores.length ? scores[0].score : 0;
}
