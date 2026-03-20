/**
 * simulator.js — headless game simulation for balance testing.
 *
 * Runs a full game in Node.js without canvas or audio dependencies.
 * Import this from scripts/simulate.js or other test runners.
 *
 * @example
 *   import { runSimulation } from './simulator.js';
 *   const result = runSimulation(20260315, gs => ({ up: true, fire: true, left: false, right: false, tab: false }));
 */

import { initRNG } from './rng.js';
import { createGameState, stepGame, startLevel, applyNodeTypeSetup } from './engine.js';
import { NullAudio } from './audio.js';
import { makeMemoryStorage } from './storage.js';
import { CANVAS_W, CANVAS_H, CONTRACT_MODIFIER_POOL } from './constants.js';
import { generateMap } from './mapgen.js';
import { on, off } from './events.js';

// ── Type-aware traversal helper ───────────────────────────────────────────────

const _NODE_TYPE_PREFERENCE = [
  'beacon',
  'waystation',
  'salvage',
  'standard',
  'contested',
  'derelict',
  'hostile',
  'ghost_colony',
  'quarantine',
  'black_market',
  'black_hole',
  'hq',
];

/**
 * Pick the next node from a list of unvisited candidate IDs using a
 * type-preference order (favours safe/resource nodes over hostile ones).
 *
 * @param {object[]} mapNodes     - full array of map node objects
 * @param {string[]} unvisitedIds - candidate next-node IDs
 * @returns {string} chosen node ID
 */
export function _pickNextNode(mapNodes, unvisitedIds) {
  const candidates = mapNodes.filter(n => unvisitedIds.includes(n.id));

  for (const preferredType of _NODE_TYPE_PREFERENCE) {
    const match = candidates.find(n => n.type === preferredType);
    if (match) return match.id;
  }

  // Fallback: first in the provided list
  return unvisitedIds[0];
}

// ── Main export ───────────────────────────────────────────────────────────────

/**
 * Run a single seeded game to completion (death or contract fulfillment).
 *
 * @param {number}   seed       - integer seed for the PRNG (also seeds the map)
 * @param {function} botFn      - (gs) => { left, right, up, fire, tab } — called every frame
 * @param {number}   maxFrames  - safety cap; default 36000 (~10 min at 60 fps)
 * @param {function|null} mapBotFn - optional map traversal strategy:
 *                                   (mapNodes, unvisitedIds, currentNode) => nextNodeId
 *                                   Falls back to _pickNextNode when null.
 * @param {number}   levelCap   - stop simulation when reaching this level (0 = no cap)
 * @returns {{
 *   finalLevel:             number,
 *   finalScore:             number,
 *   finalCredits:           number,
 *   currencies:             object,
 *   upgrades:               object,
 *   nodesTaken:             string[],
 *   frameCount:             number,
 *   deathCause:             string,
 *   runHistory:             Array,
 *   perLevelCredits:        number[],
 *   ufoKillRate:            number,
 *   quarantineFailRate:     number,
 *   ghostColonyCompleteRate:number,
 *   asteroidCountOverflow:  boolean,
 * }}
 */
export function runSimulation(seed, botFn, maxFrames = 36000, mapBotFn = null, levelCap = 0) {
  initRNG(seed >>> 0);

  const memStorage = makeMemoryStorage();
  const gs         = createGameState();

  // ── Initialise procedural map ─────────────────────────────────────────────
  const map = generateMap(seed >>> 0);
  gs.mapState = map;
  gs.contractRun.currentNodeId = map.startNodeId;
  gs._fogOfWar = new Set([map.startNodeId]);

  // Set the start node's modifier
  const startNode = map.nodes.find(n => n.id === map.startNodeId);
  gs.activeModifier = CONTRACT_MODIFIER_POOL.find(m => m.id === startNode?.modifierId) ?? null;

  // Expand fog to include start node's immediate neighbours
  (startNode?.edges ?? []).forEach(eid => gs._fogOfWar.add(eid));

  const nodesTaken = [gs.contractRun.currentNodeId];

  // ── Extended metrics ──────────────────────────────────────────────────────
  const perLevelCredits         = [];
  let   ufoSpawned              = 0;
  let   ufoKilled               = 0;
  let   quarantineNodes         = 0;
  let   quarantineFails         = 0;
  let   ghostColonyNodes        = 0;
  let   ghostColonyCompletes    = 0;
  let   asteroidCountOverflow   = false;
  const ASTEROID_OVERFLOW_LIMIT = 40; // flag if any level 10+ has >40 asteroids at start

  // Track UFO kills via events (attached once per simulation)
  const _onUfoDestroyed = () => { ufoKilled++; };
  on('ufo:destroyed', _onUfoDestroyed);

  let currentNodeType = startNode?.type ?? 'standard';
  let frameCount = 0;
  let deathCause = 'max_frames';

  while (frameCount < maxFrames) {
    frameCount++;

    // ── Level-cap check ────────────────────────────────────────────────────
    if (levelCap > 0 && gs.level >= levelCap) {
      deathCause = 'level_cap';
      break;
    }

    // ── Handle 'dead' state ─────────────────────────────────────────────────
    if (gs.phase === 'dead') {
      gs.deadTimer -= 1;
      if (gs.deadTimer <= 0) {
        if (gs.lives > 0) {
          gs.ship.respawn(CANVAS_W / 2, CANVAS_H / 2);
          gs.phase = 'playing';
        } else {
          deathCause = 'no_lives';
          break;
        }
      }
      continue;
    }

    if (gs.phase !== 'playing') {
      deathCause = `unexpected_phase:${gs.phase}`;
      break;
    }

    // ── Track UFO spawns ────────────────────────────────────────────────────
    const prevUfoCount = gs.ufos?.length ?? 0;

    // ── Run one frame ────────────────────────────────────────────────────────
    const inputState = botFn(gs);
    const event      = stepGame(gs, 1, inputState, NullAudio, memStorage);

    // Count newly spawned UFOs this frame
    const newUfoCount = gs.ufos?.length ?? 0;
    if (newUfoCount > prevUfoCount) ufoSpawned += (newUfoCount - prevUfoCount);

    if (event === 'quarantine_fail') {
      quarantineFails++;
      if (gs.lives > 0) {
        gs.ship.respawn(CANVAS_W / 2, CANVAS_H / 2);
        gs.phase = 'playing';
      } else {
        deathCause = 'no_lives';
        break;
      }
      continue;
    }

    if (event === 'level_clear') {
      // Track ghost colony completion
      if (currentNodeType === 'ghost_colony') ghostColonyCompletes++;

      // Record history entry (mirrors openDebrief in main.js)
      perLevelCredits.push(gs.levelCredits);
      gs.runHistory.push({
        level:        gs.level,
        score:        gs.score,
        levelCredits: gs.levelCredits,
        nodeId:       gs.contractRun.currentNodeId,
        modifier:     gs.activeModifier?.id ?? 'none',
        upgrades:     { ...gs.upgrades },
        netCaptures:  gs._netCapturesThisLevel ?? 0,
      });
      gs.levelCredits = 0;

      if (gs.contractRun.runComplete) {
        deathCause = 'contract_complete';
        break;
      }

      // ── Map traversal ───────────────────────────────────────────────────
      const currentNode = gs.mapState.nodes.find(n => n.id === gs.contractRun.currentNodeId);

      // Terminal node reached — contract complete
      if (currentNode?.isTerminal) {
        deathCause = 'contract_complete';
        break;
      }

      // Exclude already-visited nodes from candidates
      const unvisited = (currentNode?.edges ?? []).filter(
        id => !gs.contractRun.completedNodes.includes(id),
      );

      if (unvisited.length === 0) {
        deathCause = 'no_edges';
        break;
      }

      // Choose next node via provided strategy or type-aware default
      const nextId = mapBotFn
        ? mapBotFn(gs.mapState.nodes, unvisited, currentNode)
        : _pickNextNode(gs.mapState.nodes, unvisited);

      gs.contractRun.completedNodes.push(gs.contractRun.currentNodeId);
      gs.contractRun.path.push(gs.contractRun.currentNodeId);
      gs.contractRun.currentNodeId = nextId;
      nodesTaken.push(nextId);

      // Expand fog of war: reveal next node and its neighbours
      gs._fogOfWar.add(nextId);
      const nextNode = gs.mapState.nodes.find(n => n.id === nextId);
      (nextNode?.edges ?? []).forEach(eid => gs._fogOfWar.add(eid));

      // Set modifier for next level
      gs.activeModifier = CONTRACT_MODIFIER_POOL.find(m => m.id === nextNode?.modifierId) ?? null;

      // Apply node-type setup (quarantine, ghost colony, derelict)
      currentNodeType = nextNode?.type ?? 'standard';
      if (currentNodeType === 'quarantine')   quarantineNodes++;
      if (currentNodeType === 'ghost_colony') ghostColonyNodes++;

      // No shop in simulator — start next level immediately
      gs.phase = 'playing';
      startLevel(gs, NullAudio);
      applyNodeTypeSetup(gs, currentNodeType);

      // Check asteroid count overflow at level 10+
      if (gs.level >= 10 && gs.asteroids.length > ASTEROID_OVERFLOW_LIMIT) {
        asteroidCountOverflow = true;
      }
    }
  }

  // Detach event listener
  off('ufo:destroyed', _onUfoDestroyed);

  return {
    finalLevel:              gs.level,
    finalScore:              gs.score,
    finalCredits:            gs.credits,
    currencies:              { ...(gs.currencies ?? {}) },
    upgrades:                { ...gs.upgrades },
    nodesTaken,
    frameCount,
    deathCause,
    runHistory:              gs.runHistory,
    perLevelCredits,
    ufoKillRate:             ufoSpawned > 0 ? ufoKilled / ufoSpawned : 0,
    quarantineFailRate:      quarantineNodes > 0 ? quarantineFails / quarantineNodes : 0,
    ghostColonyCompleteRate: ghostColonyNodes > 0 ? ghostColonyCompletes / ghostColonyNodes : 0,
    asteroidCountOverflow,
  };
}
