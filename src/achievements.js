import { on } from './events.js';
import { storage } from './storage.js';

const STORAGE_KEY       = 'asteroids_achievements';
const UFO_KILLS_KEY     = 'asteroids_ufo_kills';

const ACHIEVEMENTS = [
  { id: 'first_rock',       label: 'Rock Puncher',      desc: 'Destroyed your first asteroid'                    },
  { id: 'exterminator',     label: 'Exterminator',      desc: 'Cleared a level without the net'                  },
  { id: 'collector',        label: 'Credit Baron',      desc: 'Earned \u20a11000+ credits in one run'             },
  { id: 'survivor',         label: 'Survivor',          desc: 'Reached level 5'                                  },
  { id: 'ufologist',        label: 'Ufologist',         desc: 'Destroyed 10 UFOs total'                          },
  { id: 'net_first',        label: 'Web Slinger',       desc: 'Captured your first asteroid with the net'        },
  { id: 'beacon_first',     label: 'Signal Found',      desc: 'Cleared a beacon node'                            },
  { id: 'waystation_first', label: 'Safe Harbor',       desc: 'Visited a waystation'                             },
  { id: 'hulk_first',       label: 'Hulk Buster',       desc: 'Destroyed a hulk'                                 },
  { id: 'ghost_first',      label: 'Ghost Buster',      desc: 'Cleared a ghost colony node'                      },
  { id: 'stp_jump',         label: 'Space Jumper',      desc: 'Used STP fast travel'                             },
  { id: 'prestige_first',   label: 'Contract Complete', desc: 'Completed a contract run'                         },
  { id: 'level_10',         label: 'Deep Space',        desc: 'Reached level 10'                                 },
  { id: 'no_hit_level',     label: 'Clean Run',         desc: 'Cleared a level without taking damage'            },
  { id: 'quarantine_clear', label: 'Hazmat',            desc: 'Cleared a quarantine node with >30s remaining'    },
];

// Persisted state
let _unlocked = {};     // { [id]: true }

// Per-run counters (reset on initAchievements)
let _rocksDestroyed    = 0;
let _netKillsThisLevel = 0;
let _runCredits        = 0;

// Per-level flags (reset on level:complete)
let _hitThisLevel = false;

// Toast queue
let _toastQueue   = [];
let _currentToast = null;
let _toastTimer   = 0;
const TOAST_DURATION = 180; // frames

function _load() {
  try {
    _unlocked = JSON.parse(storage.get(STORAGE_KEY) || '{}');
  } catch { _unlocked = {}; }
}

function _save() {
  storage.set(STORAGE_KEY, JSON.stringify(_unlocked));
}

function _unlock(id) {
  if (_unlocked[id]) return; // already have it
  const ach = ACHIEVEMENTS.find(a => a.id === id);
  if (!ach) return;
  _unlocked[id] = true;
  _save();
  _toastQueue.push({ label: ach.label, desc: ach.desc });
}

function _getUfoKills() {
  return parseInt(storage.get(UFO_KILLS_KEY) || '0', 10);
}

function _addUfoKill() {
  const n = _getUfoKills() + 1;
  storage.set(UFO_KILLS_KEY, String(n));
  return n;
}

/**
 * Register event listeners and load persisted state.
 * Call once on boot and once on startGame() to reset per-run counters.
 */
export function initAchievements() {
  _load();

  // Reset per-run counters
  _rocksDestroyed    = 0;
  _netKillsThisLevel = 0;
  _runCredits        = 0;
  _hitThisLevel      = false;

  // Register listeners (safe to re-register — events.js uses push, so
  // we must avoid double-registering; store handlers and guard with a flag)
  if (initAchievements._registered) return;
  initAchievements._registered = true;

  on('asteroid:destroyed', ({ tool, score }) => {
    _rocksDestroyed++;
    if (tool === 'net') {
      _netKillsThisLevel++;
      _unlock('net_first');
    }

    // Credits proxy: accumulate score as credit proxy for collector
    // (actual credits handled via level:complete snapshot below)

    if (_rocksDestroyed === 1) _unlock('first_rock');
  });

  on('ufo:destroyed', () => {
    const total = _addUfoKill();
    if (total >= 10) _unlock('ufologist');
  });

  on('level:complete', ({ level, score }) => {
    // Exterminator: cleared level with no net kills
    if (_netKillsThisLevel === 0) _unlock('exterminator');
    _netKillsThisLevel = 0; // reset for next level

    // Survivor: reached level 5
    if (level >= 5) _unlock('survivor');

    // Deep Space: reached level 10
    if (level >= 10) _unlock('level_10');

    // Clean Run: cleared level without taking damage
    if (!_hitThisLevel) _unlock('no_hit_level');
    _hitThisLevel = false; // reset for next level
  });

  on('ship:killed', () => {
    _hitThisLevel = true;
  });

  on('hulk:destroyed', () => {
    _unlock('hulk_first');
  });

  on('stp:jump', () => {
    _unlock('stp_jump');
  });

  on('run:complete', () => {
    _unlock('prestige_first');
  });

  on('node:completed', ({ nodeType, quarantineTimeRemaining }) => {
    if (nodeType === 'beacon')       _unlock('beacon_first');
    if (nodeType === 'waystation')   _unlock('waystation_first');
    if (nodeType === 'ghost_colony') _unlock('ghost_first');
    if (nodeType === 'quarantine' && quarantineTimeRemaining !== null && quarantineTimeRemaining > 30) {
      _unlock('quarantine_clear');
    }
  });
}
initAchievements._registered = false;

/**
 * Call from the run to update credit total (call from main.js or let
 * the credits accumulate — we track via asteroid:destroyed score proxy).
 * Actually expose a separate setter so main.js can feed gs.credits in.
 */
export function updateRunCredits(credits) {
  _runCredits = credits;
  if (_runCredits >= 1000) _unlock('collector');
}

/**
 * Returns a string describing the closest not-yet-unlocked achievement
 * based on the current run data. Returns null if nothing interesting to show.
 * @param {{ credits: number, level: number, runHistory: Array }} runData
 */
export function getNearestMiss({ credits, level, runHistory }) {
  const misses = [];

  if (!_unlocked['collector']) {
    misses.push({ text: `Credit Baron: \u20a1${credits}/1000`, progress: Math.min(credits / 1000, 0.99) });
  }
  if (!_unlocked['survivor']) {
    misses.push({ text: `Survivor: Level ${level}/5`, progress: Math.min(level / 5, 0.99) });
  }
  if (!_unlocked['ufologist']) {
    const kills = _getUfoKills();
    misses.push({ text: `Ufologist: ${kills}/10 UFOs`, progress: Math.min(kills / 10, 0.99) });
  }
  if (!_unlocked['exterminator']) {
    const cleanLevels = (runHistory ?? []).filter(h => (h.netCaptures ?? 0) === 0).length;
    misses.push({ text: 'Exterminator: clear a level without the net', progress: cleanLevels > 0 ? 0.7 : 0.1 });
  }

  if (misses.length === 0) return null;
  misses.sort((a, b) => b.progress - a.progress);
  return misses[0].text;
}

/**
 * Returns a copy of all unlocked achievement IDs.
 * Used by shop.js to gate cosmetic items behind achievements.
 */
export function getUnlocked() {
  return { ..._unlocked };
}

/**
 * Enqueue an arbitrary toast (e.g., clearance promotion).
 * Called from main.js on 'clearance:promoted' event.
 */
export function enqueueToast(label, desc) {
  _toastQueue.push({ label, desc });
}

/**
 * Returns the current toast to display, or null.
 * Manages its own 180-frame display timer.
 * Call once per frame from drawHUD.
 */
export function getToast(dt = 1) {
  if (_currentToast) {
    _toastTimer -= dt;
    if (_toastTimer > 0) return _currentToast;
    _currentToast = null;
  }

  if (_toastQueue.length > 0) {
    _currentToast = _toastQueue.shift();
    _toastTimer   = TOAST_DURATION;
    return _currentToast;
  }

  return null;
}
