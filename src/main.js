/**
 * main.js — game loop + state machine
 *
 * States: "title" | "playing" | "paused" | "dead" | "shop" | "gameover" |
 *         "debrief" | "contract" | "map" | "run_summary" | "transmission"
 *
 * Pure game logic lives in engine.js; this file owns canvas, audio, and the
 * screen state-machine only.
 */

import { CANVAS_W, CANVAS_H, SHAKE_MAGNITUDE, ZONE_GRAPH, CONTRACT_MODIFIER_POOL, CONTESTED_REWARDS, FEATURE_NEW_MAP, EDGE_DEGRADE_THRESHOLD, EDGE_DEGRADE_REPAIR_BONUS, ASTEROID_SAFE_RADIUS_BASE, SCRIP_BASE_REWARD, SCRIP_PER_CREDITS_EARNED, BEACON_NAV_TOKEN_REWARD, BEACON_FOG_RADIUS, BLACK_HOLE_TOKEN_COST } from './constants.js';
import { initRNG, dailySeed } from './rng.js';
import { recordDailyRun, getDailyStreak, getDailyBest } from './daily.js';
import { keys, wasPressed, clearFrameState, initTouchControls } from './input.js';
import * as Audio from './audio.js';
import { drawHUD } from './screens/hud.js';
import { updateAndDrawTitle, resetTitle } from './screens/title.js';
import { updateAndDrawPause, resetPause } from './screens/pause.js';
import { updateAndDrawGameOver, resetGameOver } from './screens/gameover.js';
import { updateAndDrawShop, resetShop } from './screens/shop.js';
import { updateAndDrawDebrief, resetDebrief } from './screens/debrief.js';
import { updateAndDrawContract, resetContract, getSelectedModifier } from './screens/contract.js';
import { resetMap, updateAndDrawMap } from './screens/map.js';
import { resetWaystation, updateAndDrawWaystation } from './screens/waystation.js';
import { resetDriftBazaar, updateAndDrawDriftBazaar } from './screens/driftBazaar.js';
import { resetBlackHole, updateAndDrawBlackHole } from './screens/blackHole.js';
import { resetRunSummary, updateAndDrawRunSummary } from './screens/runSummary.js';
import { resetHQFinale, updateAndDrawHQFinale } from './screens/hqFinale.js';
import { resetCareer, updateAndDrawCareer } from './screens/career.js';
import { recordRunToCareer } from './scores.js';
import { resetTransmission, updateAndDrawTransmission } from './screens/transmission.js';
import { initAchievements, updateRunCredits, enqueueToast } from './achievements.js';
import { initLore, incrementRunCount, updateLifetimeCredits, getTransmission, getDailyTransmission, markTransmissionSeen } from './lore.js';
import { generateMap } from './mapgen.js';
import { createGameState, stepGame, startLevel, updateEntities, spawnAsteroids, applyNodeTypeSetup, serializeGS, deserializeGS } from './engine.js';
import { storage } from './storage.js';
import { emit, on } from './events.js';
import { resetOnboarding, updateAndDrawOnboarding } from './screens/onboarding.js';

// ── Canvas setup ─────────────────────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');
canvas.width  = CANVAS_W;
canvas.height = CANVAS_H;

// ── Persistence keys ──────────────────────────────────────────────────────
const CAMPAIGN_SAVE_KEY = 'voidweep_campaign_save';
const ONBOARDED_KEY     = 'voidweep_onboarded';

// ── Game state ────────────────────────────────────────────────────────────
// Filled from createGameState() at the bottom; functions reference via closure.
const gs = {};

// Onboarding: whether to return to 'paused' after the how-to-play modal
let _onboardingReturnToPause = false;

// ── Game lifecycle ────────────────────────────────────────────────────────

function startGame(seed = null, isDaily = false) {
  const gameSeed = seed !== null ? seed : Date.now();
  initRNG(gameSeed);
  Audio.init();

  const wasDebug = gs._debugMode ?? false;
  Object.assign(gs, createGameState(), {
    isDailyMode: isDaily,
    activeSkin:  storage.get('asteroids_skin') ?? 'default',
    _runNumber:  parseInt(storage.get('voidsweep_run_number') ?? '0', 10),
  });
  gs._debugMode = wasDebug;

  // Load permanent rewards
  const savedRewards = JSON.parse(storage.get('asteroids_permanent_rewards') ?? '{}');
  Object.entries(savedRewards).forEach(([id, count]) => {
    gs.upgrades[id] = (gs.upgrades[id] ?? 0) + count;
  });

  initAchievements();
  initLore();
  incrementRunCount();

  // Generate open-world map if feature flag is on
  if (FEATURE_NEW_MAP) {
    gs.mapState = generateMap(gameSeed);
    gs.contractRun.currentNodeId = gs.mapState.startNodeId;

    // C3: Progressive map reveal — run 0 (first ever run) reveals start + column <=1 nodes
    if (gs._runNumber === 0) {
      const initialFog = new Set([gs.mapState.startNodeId]);
      gs.mapState.nodes.forEach(n => { if (n.x <= 1) initialFog.add(n.id); });
      gs._fogOfWar = initialFog;
    } else {
      gs._fogOfWar = new Set([gs.mapState.startNodeId]);
    }
  }

  // Show daily-start transmission on first frame of daily mode
  if (isDaily) {
    const dailyTx = getDailyTransmission();
    if (dailyTx) {
      markTransmissionSeen(dailyTx.id);
      gs._pendingTransmission = dailyTx;
    }
  }

  gs.ship.strokeColor = _skinColor(gs.activeSkin);
}

// ── Campaign save / resume ────────────────────────────────────────────────

/**
 * Persist current gs to localStorage. Wraps in try/catch so private-browsing
 * or full-storage failures degrade gracefully with a visible banner flag.
 */
function saveCampaign() {
  try {
    storage.set(CAMPAIGN_SAVE_KEY, JSON.stringify(serializeGS(gs)));
    gs._saveFailWarning = false;
  } catch {
    gs._saveFailWarning = true;
  }
}

function clearCampaignSave() {
  try { storage.set(CAMPAIGN_SAVE_KEY, ''); } catch {}
}

/**
 * Resume from a saved campaign. Falls back to a fresh startGame() if the
 * save is missing or corrupt.
 */
function resumeGame() {
  try {
    const raw      = JSON.parse(storage.get(CAMPAIGN_SAVE_KEY) || 'null');
    const restored = deserializeGS(raw);
    if (!restored) { startGame(); return; }

    const wasDebug = gs._debugMode ?? false;
    Object.assign(gs, restored);
    gs._debugMode = wasDebug;

    Audio.init();
    initAchievements();
    initLore();
    openMap();
  } catch {
    startGame();
  }
}

function openDebrief() {
  const _nodeType = gs.mapState?.nodes?.find(n => n.id === gs.contractRun.currentNodeId)?.type ?? 'standard';
  const _quarantineRemaining = (gs.quarantineActive && gs._pendingNodeType === 'quarantine') ? gs.quarantineTimer : null;
  emit('node:completed', { nodeId: gs.contractRun.currentNodeId, nodeType: _nodeType, quarantineTimeRemaining: _quarantineRemaining });

  // C3: Persist completed node to localStorage cleared-nodes list
  if (FEATURE_NEW_MAP) {
    const cleared = new Set((storage.get('voidsweep_cleared_nodes') ?? '').split(',').filter(Boolean));
    cleared.add(gs.contractRun.currentNodeId);
    storage.set('voidsweep_cleared_nodes', [...cleared].join(','));
  }

  // Push run-history snapshot before clearing levelCredits
  gs.runHistory.push({
    level:        gs.level,
    score:        gs.score,
    levelCredits: gs.levelCredits,
    nodeId:       gs.contractRun.currentNodeId,
    modifier:     gs.activeModifier?.id ?? 'none',
    upgrades:     { ...gs.upgrades },
    netCaptures:  gs._netCapturesThisLevel ?? 0,
  });

  resetDebrief({
    level:        gs.level,
    score:        gs.score,
    levelCredits: gs.levelCredits,
    credits:      gs.credits,
    contract:     gs.currentContract,
    upgrades:     gs.upgrades,
    isDailyMode:  gs.isDailyMode,
    contractRun:  { ...gs.contractRun },
    pendingPermanentReward: gs.pendingPermanentReward,
  });
  gs.levelCredits           = 0;
  gs.pendingPermanentReward = null;
  gs.phase                  = 'debrief';
  saveCampaign();
}

function openRunSummary(reason) {
  // Clear campaign save — run is over
  clearCampaignSave();

  // C3: Increment run number when a run ends so next run uses updated fog rules
  const rn = parseInt(storage.get('voidsweep_run_number') ?? '0', 10);
  storage.set('voidsweep_run_number', String(rn + 1));

  recordRunToCareer({
    score:              gs.score,
    credits:            gs.credits,
    asteroidsDestroyed: gs._asteroidsDestroyed ?? 0,
    netCaptures:        gs._netCaptures ?? 0,
    levelsCleared:      gs.level - 1,
    nodeTypes:          (gs.contractRun?.completedNodes ?? [])
                          .map(id => gs.mapState?.nodes?.find(n => n.id === id)?.type)
                          .filter(Boolean),
  });

  resetRunSummary({
    reason,
    runHistory:         [...gs.runHistory],
    totalScore:         gs.score,
    totalCredits:       gs.credits,
    maxSingleDrop:      gs._maxSingleDrop ?? 0,
    asteroidsDestroyed: gs._asteroidsDestroyed ?? 0,
    netCaptures:        gs._netCaptures ?? 0,
    path:               [...gs.contractRun.path, gs.contractRun.currentNodeId],
    upgrades:           { ...gs.upgrades },
    finalLevel:         gs.level,
  });
  gs.phase = 'run_summary';
}

function openContract() {
  resetContract();
  gs.phase = 'contract';
}

function openMap() {
  // C3: Load persistent cleared nodes from localStorage
  const _clearedNodes = FEATURE_NEW_MAP
    ? new Set((storage.get('voidsweep_cleared_nodes') ?? '').split(',').filter(Boolean))
    : new Set();

  resetMap({
    currentNodeId:  gs.contractRun.currentNodeId,
    completedNodes: gs.contractRun.completedNodes,
    mapState:       gs.mapState ?? null,
    edgeStates:     gs.contractRun.edgeStates,
    fogOfWar:       gs._fogOfWar ?? new Set([gs.contractRun.currentNodeId]),
    clearedNodes:   _clearedNodes,
  });
  gs.phase = 'map';
  saveCampaign();
}

function openShop() {
  resetShop(gs.level, 0);
  gs.phase = 'shop';
}

function openWaystation() {
  resetWaystation();
  gs.phase = 'waystation';
  saveCampaign();
}

function openBlackHole() {
  resetBlackHole(gs);
  gs.phase = 'black_hole';
}

function openDriftBazaar() {
  resetDriftBazaar();
  gs.phase = 'drift_bazaar';
}

function openHQFinale() {
  emit('run:complete');
  resetHQFinale(gs);
  gs.phase = 'hq_finale';
}

function openCareer() {
  resetCareer();
  gs.phase = 'career';
}

// ── Main loop ─────────────────────────────────────────────────────────────
let lastTimestamp = null;

function loop(timestamp) {
  if (!lastTimestamp) lastTimestamp = timestamp;
  const rawDt = (timestamp - lastTimestamp) / 16.67;
  const dt    = Math.min(rawDt, 4);
  lastTimestamp = timestamp;

  // Clear
  ctx.fillStyle = '#050810';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Screen shake
  let shakeX = 0, shakeY = 0;
  if (gs.shakeFrames > 0) {
    gs.shakeFrames--;
    shakeX = (Math.random() * 2 - 1) * SHAKE_MAGNITUDE;
    shakeY = (Math.random() * 2 - 1) * SHAKE_MAGNITUDE;
    ctx.save();
    ctx.translate(shakeX, shakeY);
  }

  switch (gs.phase) {
    case 'title':        updateTitle(dt);        break;
    case 'onboarding':   updateOnboarding(dt);   break;
    case 'playing':      updatePlaying(dt);      break;
    case 'paused':       updatePaused(dt);       break;
    case 'dead':         updateDead(dt);         break;
    case 'debrief':      updateDebrief(dt);      break;
    case 'contract':     updateContract(dt);     break;
    case 'map':          updateMap(dt);          break;
    case 'shop':         updateShop(dt);         break;
    case 'gameover':     updateGameOver(dt);     break;
    case 'run_summary':  updateRunSummary(dt);   break;
    case 'transmission': updateTransmission(dt); break;
    case 'waystation':   updateWaystation(dt);   break;
    case 'black_hole':   updateBlackHole(dt);    break;
    case 'drift_bazaar': updateDriftBazaar(dt);  break;
    case 'hq_finale':   updateHQFinale(dt);     break;
    case 'career':       updateCareer(dt);       break;
  }

  if (gs.shakeFrames > 0 || shakeX !== 0) ctx.restore();

  // Debug overlay (ENG-01)
  if (gs._debugMode) _drawDebugOverlay();

  clearFrameState();
  requestAnimationFrame(loop);
}

// ── State handlers ────────────────────────────────────────────────────────

function updateTitle(dt) {
  if (wasPressed('c') || wasPressed('C')) { openCareer(); return; }
  const hasSave = !!storage.get(CAMPAIGN_SAVE_KEY);
  const next = updateAndDrawTitle(ctx, CANVAS_W, CANVAS_H, dt, hasSave);
  if (next === 'continue') { resumeGame(); return; }
  if (next === 'playing')  { clearCampaignSave(); startGame(); return; }
  if (next === 'daily')    startGame(dailySeed(), true);
}

function updateOnboarding(dt) {
  if (_onboardingReturnToPause) {
    drawWorld();
    drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);
  }
  const next = updateAndDrawOnboarding(ctx, CANVAS_W, CANVAS_H, dt);
  if (next === 'done') {
    try { storage.set(ONBOARDED_KEY, 'true'); } catch {}
    if (_onboardingReturnToPause) {
      _onboardingReturnToPause = false;
      resetPause();
      gs.phase = 'paused';
    } else {
      gs.phase = 'title';
    }
  }
}

function updatePaused(dt) {
  drawWorld();
  drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);

  const next = updateAndDrawPause(ctx, CANVAS_W, CANVAS_H, dt);
  if (next === 'playing')      gs.phase = 'playing';
  if (next === 'restart')      startGame();
  if (next === 'title')        { resetTitle(); gs.phase = 'title'; }
  if (next === 'how_to_play')  { resetOnboarding(); _onboardingReturnToPause = true; gs.phase = 'onboarding'; }
}

function updateDead(dt) {
  updateEntities(gs, dt, true, Audio);
  drawWorld();
  drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);

  // A1: Quarantine timer continues ticking during respawn
  if (gs.quarantineActive) {
    gs.quarantineTimer -= dt / 60;
    if (gs.quarantineTimer <= 0) {
      gs.quarantineActive = false;
      gs.lives--;
      gs.deadTimer = 0; // interrupt respawn
    }
  }

  gs.deadTimer -= dt;
  if (gs.deadTimer <= 0) {
    if (gs.lives > 0) {
      gs.ship.respawn(CANVAS_W / 2, CANVAS_H / 2);
      gs.phase = 'playing';
    } else {
      openRunSummary('death');
    }
  }
}

function updateGameOver(dt) {
  const next = updateAndDrawGameOver(ctx, CANVAS_W, CANVAS_H, dt);
  if (next === 'title') { resetTitle(); gs.phase = 'title'; }
}

function updateRunSummary(dt) {
  drawWorld();
  const next = updateAndDrawRunSummary(ctx, CANVAS_W, CANVAS_H, dt);
  if (next === 'gameover') {
    let dailyInfo = null;
    if (gs.isDailyMode) {
      recordDailyRun(gs.score, gs.level);
      dailyInfo = { ...getDailyStreak(), best: getDailyBest() };
    }
    resetGameOver(gs.score, gs.level, gs.credits, dailyInfo);
    gs.phase = 'gameover';
  } else if (next === 'new_contract') {
    startGame();
  }
}

function updateDebrief(dt) {
  drawWorld();
  drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);
  const next = updateAndDrawDebrief(ctx, CANVAS_W, CANVAS_H, dt);
  if (next === 'new_contract') { openRunSummary('contract_complete'); return; }
  if (next === 'shop') {
    const pendingDest = gs._pendingAfterDebrief ?? null;
    gs._pendingAfterDebrief = null;

    // Check for pending transmission triggered by completing the current node
    const tx = getTransmission(gs.contractRun.currentNodeId);
    if (tx) {
      markTransmissionSeen(tx.id);
      resetTransmission(tx);
      gs._pendingAfterTransmission = pendingDest ?? (gs.isDailyMode ? 'shop' : 'map');
      gs.phase = 'transmission';
    } else if (pendingDest) {
      if (pendingDest === 'drift_bazaar') openDriftBazaar();
      else openMap();
    } else if (gs.isDailyMode) {
      openShop();
    } else {
      openMap();
    }
  }
}

function updateContract(dt) {
  drawWorld();
  drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);
  const next = updateAndDrawContract(ctx, CANVAS_W, CANVAS_H, dt);
  if (next === 'shop') {
    gs.activeModifier = getSelectedModifier();
    openShop();
  }
}

function updateMap(dt) {
  drawWorld();
  drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);
  const result = updateAndDrawMap(ctx, CANVAS_W, CANVAS_H, dt);
  if (result) {
    const fromId = gs.contractRun.currentNodeId;
    const toId   = result.selectedNodeId;

    // ── ENG-05: Edge degradation ────────────────────────────────────────
    const edgeKey = [fromId, toId].sort().join(':');
    const edgeStates = gs.contractRun.edgeStates;

    if (!edgeStates.has(edgeKey)) {
      edgeStates.set(edgeKey, { passCount: 0, degraded: false, lastCleared: null });
    }
    const edge = edgeStates.get(edgeKey);

    if (edge.degraded) {
      // Traversing a degraded edge — trigger corridor repair level
      gs.pendingEdgeRepair = { edgeKey, fromId, toId };
      const repairMod = CONTRACT_MODIFIER_POOL.find(m => m.id === 'corridor_repair');
      gs.activeModifier = repairMod ?? null;
      // Advance node tracking for corridor repair level
      gs.contractRun.completedNodes.push(fromId);
      gs.contractRun.path.push(fromId);
      gs.contractRun.currentNodeId = toId;
      openShop();
      return;
    }

    // Normal traversal — track pass count
    edge.passCount++;
    if (edge.passCount >= EDGE_DEGRADE_THRESHOLD) {
      edge.degraded = true;
    }

    // Reveal destination in fog of war
    if (gs._fogOfWar) gs._fogOfWar.add(toId);

    // ── Node modifier ───────────────────────────────────────────────────
    const nodeGraph = gs.mapState?.nodes ?? ZONE_GRAPH.nodes;
    const node = nodeGraph.find(n => n.id === toId);
    gs.activeModifier = CONTRACT_MODIFIER_POOL.find(m => m.id === node?.modifierId) ?? null;

    gs.contractRun.completedNodes.push(fromId);
    gs.contractRun.path.push(fromId);
    gs.contractRun.currentNodeId = toId;
    gs.contractRun.nextNodeId    = toId;

    // Track pending node type for combat setup and beacon fog
    gs._pendingNodeType = node?.type ?? 'standard';

    // Terminal node — HQ finale (contract complete)
    if (node?.isTerminal) { openHQFinale(); return; }

    // Non-combat routing
    if (node?.type === 'waystation') { openWaystation(); return; }
    if (node?.type === 'black_hole') { openBlackHole();  return; }
    if (node?.type === 'black_market') {
      gs._pendingMarketPhase = 'drift_bazaar';
      openShop();
      return;
    }

    // Contested rewards (legacy map only)
    const reward = CONTESTED_REWARDS[toId];
    if (reward) {
      gs.upgrades[reward.upgradeId] = (gs.upgrades[reward.upgradeId] ?? 0) + reward.count;
      const savedRewards = JSON.parse(storage.get('asteroids_permanent_rewards') ?? '{}');
      savedRewards[reward.upgradeId] = (savedRewards[reward.upgradeId] ?? 0) + reward.count;
      storage.set('asteroids_permanent_rewards', JSON.stringify(savedRewards));
      gs.pendingPermanentReward = reward;
    }

    openShop();
  }
}

function updateTransmission(dt) {
  const next = updateAndDrawTransmission(ctx, CANVAS_W, CANVAS_H, dt);
  if (next === 'continue') {
    const dest = gs._pendingAfterTransmission ?? 'map';
    gs._pendingAfterTransmission = null;
    if (dest === 'shop')         openShop();
    else if (dest === 'drift_bazaar') openDriftBazaar();
    else openMap();
  }
}

function updateWaystation(dt) {
  drawWorld();
  drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);
  const next = updateAndDrawWaystation(ctx, CANVAS_W, CANVAS_H, dt, gs);
  if (next === 'continue') openMap();
}

function updateBlackHole(dt) {
  drawWorld();
  drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);
  const result = updateAndDrawBlackHole(ctx, CANVAS_W, CANVAS_H, dt, gs);
  if (result === 'cancel') {
    openMap();
  } else if (result && result.jumpToNodeId) {
    emit('stp:jump');
    // STP jump: deduct tokens, update path, no edge degradation increment
    gs.currencies.navTokens -= BLACK_HOLE_TOKEN_COST;
    gs.contractRun.completedNodes.push(gs.contractRun.currentNodeId);
    gs.contractRun.path.push(gs.contractRun.currentNodeId);
    gs.contractRun.currentNodeId = result.jumpToNodeId;
    gs._fogOfWar?.add(result.jumpToNodeId);
    openMap();
  }
}

function updateDriftBazaar(dt) {
  drawWorld();
  drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);
  const next = updateAndDrawDriftBazaar(ctx, CANVAS_W, CANVAS_H, dt, gs);
  if (next === 'continue') openMap();
}

function updateHQFinale(dt) {
  const next = updateAndDrawHQFinale(ctx, CANVAS_W, CANVAS_H, dt);
  if (next === 'continue') { resetTitle(); gs.phase = 'title'; }
}

function updateCareer(dt) {
  const next = updateAndDrawCareer(ctx, CANVAS_W, CANVAS_H, dt, gs);
  if (next === 'back') { gs.phase = 'title'; }
}

function updateShop(dt) {
  if (gs.isDailyMode) {
    gs.ship.strokeColor = _skinColor(gs.activeSkin);
    // Show pending daily-start transmission before first level
    if (gs._pendingTransmission) {
      resetTransmission(gs._pendingTransmission);
      gs._pendingTransmission = null;
      gs._pendingAfterTransmission = 'shop'; // loop back for actual level start
      gs.phase = 'transmission';
      return;
    }
    startLevel(gs, Audio);
    gs.phase = 'playing';
    return;
  }
  const prevNetOwned = gs.upgrades.capture_net ?? 0;
  const next = updateAndDrawShop(ctx, CANVAS_W, CANVAS_H, dt, gs);
  if (prevNetOwned === 0 && (gs.upgrades.capture_net ?? 0) >= 1) {
    gs.netHintTimer = 240;
  }
  if (next === 'continue') {
    gs.ship.strokeColor = _skinColor(gs.activeSkin);
    startLevel(gs, Audio);

    // Apply node-type setup (quarantine timer, ghost colony flicker, derelict hulks)
    if (FEATURE_NEW_MAP) {
      applyNodeTypeSetup(gs, gs._pendingNodeType ?? 'standard');
    } else {
      // Daily mode / legacy: reset special node state
      gs.quarantineActive  = false;
      gs.quarantineTimer   = 0;
      gs._ghostColonyLevel = false;
      gs._ghostVisible     = true;
      gs._ghostTimer       = 0;
    }

    gs.phase = 'playing';
  }
}

function updatePlaying(dt) {
  // Pause toggle
  if (wasPressed('p') || wasPressed('P') || wasPressed('Escape')) {
    resetPause();
    gs.phase = 'paused';
    return;
  }

  // Debug keybinds (ENG-01) — only active when overlay is visible
  if (gs._debugMode) {
    if (wasPressed(']')) gs.credits += 500;
    if (wasPressed('[')) gs.asteroids = [];
    if (wasPressed('\\')) { startLevel(gs, Audio); return; }
    if (wasPressed('n') || wasPressed('N')) { if (gs.currencies) gs.currencies.navTokens += 5; }
    if (wasPressed('b') || wasPressed('B')) { if (gs.currencies) gs.currencies.scrip += 10; }
  }

  // Build inputState from live key map
  const inputState = {
    left:  !!(keys['ArrowLeft']  || keys['a'] || keys['A']),
    right: !!(keys['ArrowRight'] || keys['d'] || keys['D']),
    up:    !!(keys['ArrowUp']    || keys['w'] || keys['W']),
    fire:  !!(keys[' ']         || keys['z'] || keys['Z']),
    tab:   wasPressed('Tab'),
  };

  updateRunCredits(gs.credits);
  updateLifetimeCredits(gs.credits);
  const event = stepGame(gs, dt, inputState, Audio, storage);

  if (event === 'quarantine_fail') {
    // A1: Time expired — deduct 1 life, no ship explosion, go to debrief or game over
    gs.lives--;
    if (gs.lives <= 0) {
      openRunSummary('death');
    } else {
      gs.ship.respawn(CANVAS_W / 2, CANVAS_H / 2);
      openDebrief();
    }
    return;
  }

  if (event === 'level_clear') {
    // ENG-05: Corridor repair — reset degraded edge on successful clear
    if (gs.pendingEdgeRepair) {
      const { edgeKey } = gs.pendingEdgeRepair;
      const edge = gs.contractRun.edgeStates.get(edgeKey);
      if (edge) {
        edge.degraded    = false;
        edge.passCount   = 0;
        edge.lastCleared = gs.frameCount;
      }
      gs.credits      += EDGE_DEGRADE_REPAIR_BONUS;
      gs.levelCredits += EDGE_DEGRADE_REPAIR_BONUS;
      gs.pendingEdgeRepair = null;
    }

    // ENG-13: Beacon node — expand fog and award Nav Tokens
    if (FEATURE_NEW_MAP && gs._pendingNodeType === 'beacon' && gs.currencies) {
      gs.currencies.navTokens += BEACON_NAV_TOKEN_REWARD;
      _expandBeaconFog();
      gs._beaconPingTimer = 90;
    }

    // ENG-15: Black market — award scrip before levelCredits is cleared
    if (gs._pendingMarketPhase && gs.currencies) {
      const scrip = Math.floor(gs.levelCredits / SCRIP_PER_CREDITS_EARNED) + SCRIP_BASE_REWARD;
      gs.currencies.scrip += scrip;
      gs._pendingAfterDebrief = gs._pendingMarketPhase;
      gs._pendingMarketPhase  = null;
    }

    openDebrief();
    return;
  }

  drawWorld();
  drawHUD(ctx, _hudState(), CANVAS_W, CANVAS_H);

  // Net first-use hint
  if (gs.netHintTimer > 0) {
    gs.netHintTimer -= dt;
    const alpha = gs.netHintTimer < 60 ? gs.netHintTimer / 60 : 0.45;
    ctx.save();
    ctx.globalAlpha  = alpha;
    ctx.font         = '7px "Press Start 2P", monospace';
    ctx.fillStyle    = '#a0aec0';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAB \u2014 SWITCH TO CAPTURE NET', CANVAS_W / 2, CANVAS_H - 60);
    ctx.restore();
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────

function _hudState() {
  return {
    score:          gs.score,
    lives:          gs.lives,
    level:          gs.level,
    credits:        gs.credits,
    currencies:     gs.currencies,
    currentTool:    gs.currentTool,
    netUnlocked:          (gs.upgrades?.capture_net ?? 0) >= 1,
    netAmmo:              gs.netAmmo,
    emergencyActive:      !!gs.upgrades?.emergency_repair_active,
    contractClient:       gs.currentContract?.client ?? '',
    isDailyMode:          gs.isDailyMode,
    activeModifier:       gs.activeModifier,
    contractCalloutTimer: gs.contractCalloutTimer,
    contractRun:          gs.contractRun,
    quarantineTimer:      gs.quarantineTimer,
    quarantineActive:     gs.quarantineActive,
    threatLevel:          gs.threatLevel ?? 0,
    saveFailWarning:      gs._saveFailWarning ?? false,
  };
}

function _skinColor(skinId) {
  const skins = { default: '#e8eaf0', crimson: '#f56565', cyan: '#63b3ed', gold: '#f6c90e', ghost: 'rgba(255,255,255,0.35)' };
  return skins[skinId] ?? '#e8eaf0';
}

// ── Draw world ────────────────────────────────────────────────────────────

function drawWorld() {
  gs.particles.forEach(p     => p.draw(ctx));
  gs.floatingTexts.forEach(f => f.draw(ctx));
  gs.resourceDrops.forEach(r => r.draw(ctx));
  const _ghostInvis = gs._ghostColonyLevel && !gs._ghostVisible;
  gs.asteroids.forEach(a => a.draw(ctx, _ghostInvis));
  gs.hulks?.forEach(h        => h.draw(ctx));
  gs.bullets.forEach(b       => b.draw(ctx));
  gs.ufoBullets.forEach(b    => b.draw(ctx));
  gs.ufos?.forEach(u         => u.draw(ctx));
  gs.ship.draw(ctx);

  // Combo multiplier indicator — drawn above ship when streak is active
  if ((gs.comboMult ?? 1) > 1 && !gs.ship.dead) {
    ctx.save();
    ctx.font         = '9px "Press Start 2P", monospace';
    ctx.fillStyle    = gs.ship.strokeColor ?? '#e8eaf0';
    ctx.shadowColor  = gs.ship.strokeColor ?? '#e8eaf0';
    ctx.shadowBlur   = 8;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha  = 0.9;
    ctx.fillText(`${gs.comboMult}\u00d7`, gs.ship.x, gs.ship.y - 30);
    ctx.restore();
  }

  // Beacon ping ring (plays after beacon level_clear)
  if (gs._beaconPingTimer > 0) {
    gs._beaconPingTimer--;
    const progress = 1 - gs._beaconPingTimer / 90;
    const alpha    = gs._beaconPingTimer / 90;
    ctx.save();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth   = 2;
    ctx.globalAlpha = alpha;
    ctx.shadowColor = '#67e8f9';
    ctx.shadowBlur  = 8;
    ctx.beginPath();
    ctx.arc(CANVAS_W / 2, CANVAS_H / 2, progress * 200, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Railgun beam flash
  if (gs.railgunBeam && gs.railgunBeam.life > 0) {
    gs.railgunBeam.life--;
    const rad = (gs.railgunBeam.angle * Math.PI) / 180;
    const ex  = gs.railgunBeam.x + Math.cos(rad) * 1200;
    const ey  = gs.railgunBeam.y + Math.sin(rad) * 1200;
    ctx.save();
    ctx.strokeStyle = '#7eb8f7';
    ctx.lineWidth   = 3;
    ctx.shadowColor = '#7eb8f7';
    ctx.shadowBlur  = 12;
    ctx.globalAlpha = gs.railgunBeam.life / 4;
    ctx.beginPath();
    ctx.moveTo(gs.railgunBeam.x, gs.railgunBeam.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.restore();
  }

  // Emergency save flash
  if (gs.emergencySaveFlash > 0) {
    gs.emergencySaveFlash--;
    const alpha = gs.emergencySaveFlash / 60;
    ctx.save();
    ctx.strokeStyle = '#68d391';
    ctx.lineWidth   = 3;
    ctx.shadowColor = '#68d391';
    ctx.shadowBlur  = 20;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(gs.ship.x, gs.ship.y, 30 + (60 - gs.emergencySaveFlash) * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Shield indicator
  if (gs.shieldActive && !gs.ship.dead) {
    const blink = Math.floor(gs.frameCount / 8) % 2 === 0;
    if (blink) {
      ctx.save();
      ctx.strokeStyle = '#7eb8f7';
      ctx.lineWidth   = 2;
      ctx.shadowColor = '#7eb8f7';
      ctx.shadowBlur  = 10;
      ctx.beginPath();
      ctx.arc(gs.ship.x, gs.ship.y, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// ── Beacon fog expansion helper ───────────────────────────────────────────

function _expandBeaconFog() {
  if (!gs._fogOfWar || !gs.mapState) return;
  const nodes       = gs.mapState.nodes;
  const currentNode = nodes.find(n => n.id === gs.contractRun.currentNodeId);
  if (!currentNode) return;

  for (const n of nodes) {
    const dist = Math.abs(n.x - currentNode.x) + Math.abs(n.y - currentNode.y);
    if (dist <= BEACON_FOG_RADIUS) gs._fogOfWar.add(n.id);
  }
}

// ── Debug overlay (ENG-01) ────────────────────────────────────────────────

function _drawDebugOverlay() {
  const panelW = 310;
  const panelH = 178;
  const px     = CANVAS_W - panelW - 8;
  const py     = 8;

  ctx.save();
  ctx.fillStyle   = 'rgba(0,0,0,0.82)';
  ctx.strokeStyle = '#f6c90e';
  ctx.lineWidth   = 1;
  ctx.fillRect(px, py, panelW, panelH);
  ctx.strokeRect(px, py, panelW, panelH);

  ctx.font         = '7px monospace';
  ctx.fillStyle    = '#f6c90e';
  ctx.textAlign    = 'left';
  ctx.textBaseline = 'top';

  let y = py + 8;
  const lx = px + 8;
  const line = (txt) => { ctx.fillText(txt, lx, y); y += 11; };

  line('[F1] DEBUG  ]] +500cr  [[ clear  [\\ next lvl  [N] +5NAV  [B] +10SCR');
  ctx.fillStyle = '#e8eaf0';
  line(`phase:${gs.phase}  level:${gs.level}  lives:${gs.lives}`);
  line(`score:${gs.score}`);
  line(`credits:${gs.credits}  levelCredits:${gs.levelCredits}`);
  const cur = gs.currencies;
  line(`currencies: NAV:${cur?.navTokens ?? 0}  SCR:${cur?.scrip ?? 0}  FC:${cur?.fuelChips ?? 0}`);
  line(`shield:${gs.shieldActive}  charges:${gs.shieldCharges}`);
  line(`node:${gs.contractRun?.currentNodeId}  nodeType:${gs._pendingNodeType ?? 'n/a'}`);
  line(`netAmmo:${gs.netAmmo}  tool:${gs.currentTool}`);
  const ug = JSON.stringify(gs.upgrades);
  line(`upgrades: ${ug.length > 45 ? ug.slice(0, 45) + '…' : ug}`);
  line(`asteroids:${gs.asteroids?.length}  hulks:${gs.hulks?.length ?? 0}  ufos:${gs.ufos?.length ?? 0}  threat:${gs.threatLevel ?? 0}`);

  ctx.restore();
}

// ── F1 debug toggle ───────────────────────────────────────────────────────
window.addEventListener('keydown', e => {
  if (e.key === 'F1') {
    e.preventDefault();
    if (gs._debugMode !== undefined) gs._debugMode = !gs._debugMode;
  }
});

// ── Bootstrap ─────────────────────────────────────────────────────────────
initTouchControls();
resetTitle();

// Register clearance-promotion toast — fires once per run:complete via lore.js
on('clearance:promoted', ({ from, to }) => {
  enqueueToast(`CLEARANCE C${to}`, 'Security tier upgraded. New contracts unlocked.');
});

// Initial state for title screen — use createGameState() for a valid Ship,
// then override to title-screen specifics.
const _firstPhase = storage.get(ONBOARDED_KEY) ? 'title' : 'onboarding';
Object.assign(gs, createGameState(), {
  phase:      _firstPhase,
  asteroids:  [],
  ufoTimer:   0,
  frameCount: 0,
  activeSkin: storage.get('asteroids_skin') ?? 'default',
  _debugMode: false,
});

if (_firstPhase === 'onboarding') resetOnboarding();

initAchievements();
requestAnimationFrame(loop);
