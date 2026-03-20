/**
 * engine.js — pure game logic, zero DOM / canvas / audio dependencies.
 *
 * All stateful functions accept explicit `gs`, `audio`, and (optionally)
 * `storage` parameters so they can be called by:
 *   - main.js in the browser (passing real Audio + storage)
 *   - scripts/simulate.js in Node.js (passing NullAudio + makeMemoryStorage)
 *
 * Audio interface expected: { shoot, thrustSound, explodeLarge, explodeMedium,
 *   explodeSmall, shipDeath, levelUp, extraLife, ufoShoot, ufoHum,
 *   netFire, netCapture }
 */

import {
  CANVAS_W, CANVAS_H,
  ASTEROID_START_COUNT, ASTEROID_PER_LEVEL,
  ASTEROID_SAFE_RADIUS_BASE, ASTEROID_SAFE_RADIUS_PER_LEVEL, ASTEROID_SAFE_RADIUS_MAX,
  ASTEROID_SPEED_SCALE_PER_LEVEL, ASTEROID_SPEED_SCALE_MAX,
  ASTEROID_TYPE_CREDITS, ASTEROID_CREDIT_BASE,
  LASER_YIELD_RATE, NET_YIELD_RATE,
  BULLET_COOLDOWN, NET_BULLET_COOLDOWN, NET_MAX_AMMO,
  SHAKE_FRAMES,
  EXTRA_LIFE_SCORE,
  UFO_SPAWN_INTERVAL, UFO_THREAT_DECAY_INTERVAL,
  STREAK_THRESHOLDS, STREAK_MAX_MULT,
  DRIFTER_SPAWN_LEVEL, DRIFTER_WEIGHT, DRIFTER_SPEED_MULT, DRIFTER_HP_MULT,
  CONTRACTS,
  SHIP_MAX_SPEED, SHIP_ACCEL, SHIP_INVINCIBLE_FRAMES,
  ZONE_GRAPH,
} from './constants.js';
import { circleCollide } from './utils.js';
import { rng } from './rng.js';
import { Ship } from './ship.js';
import { spawnAsteroids } from './asteroid.js';
import { Bullet } from './bullet.js';
import { ResourceDrop } from './resource.js';
import { FloatingText, ComboText, spawnExplosion, spawnThrustParticles } from './particle.js';
import { UFO } from './ufo.js';
import { spawnHulks } from './hulk.js';
import { emit } from './events.js';

// Re-export for callers that previously imported directly from asteroid.js
export { spawnAsteroids };

// ── Node-type setup (extracted for simulator access) ──────────────────────

/**
 * Apply special combat rules for a given node type.
 * Call AFTER startLevel() so asteroids are already spawned.
 * Resets all special-node flags before applying the new type.
 *
 * @param {object} gs       - mutable game state
 * @param {string} nodeType - 'standard'|'quarantine'|'ghost_colony'|'derelict'|…
 */
export function applyNodeTypeSetup(gs, nodeType) {
  // Reset all special-node state to defaults
  gs.quarantineActive  = false;
  gs.quarantineTimer   = 0;
  gs._ghostColonyLevel = false;
  gs._ghostVisible     = true;
  gs._ghostTimer       = 0;

  if (nodeType === 'derelict') {
    gs.asteroids = spawnAsteroids(2, gs.ship.x, gs.ship.y, ASTEROID_SAFE_RADIUS_BASE);
    gs.hulks     = spawnHulks(2, gs.ship.x, gs.ship.y, ASTEROID_SAFE_RADIUS_BASE);
  }

  if (nodeType === 'quarantine') {
    const baseTime = Math.max(45, 90 - (gs.level - 1) * 5); // 90s → 45s min
    gs.quarantineTimer  = baseTime;
    gs.quarantineActive = true;
    gs.asteroids.forEach(a => { a.vx *= 1.5; a.vy *= 1.5; });
  }

  if (nodeType === 'ghost_colony') {
    gs._ghostColonyLevel = true;
    gs._ghostVisible     = true;
    gs._ghostTimer       = 180; // 3s visible to start
  }
}

// ── Factory ────────────────────────────────────────────────────────────────

/**
 * Returns a fresh game-state object for a new run.
 * No canvas, no Audio.init — pure data only.
 */
export function createGameState() {
  return {
    phase:            'playing',
    isDailyMode:      false,
    score:            0,
    lives:            3,
    level:            1,
    credits:          0,
    levelCredits:     0,
    currentTool:      'laser',
    upgrades:         {},
    shieldActive:     false,
    shieldCharges:    0,
    shakeFrames:      0,
    thrustSoundTimer: 0,
    ufoTimer:         UFO_SPAWN_INTERVAL,
    frameCount:       0,
    nextExtraLifeAt:  EXTRA_LIFE_SCORE,
    bulletCooldown:   0,
    deadTimer:        0,
    netHintTimer:     0,
    netAmmo:          NET_MAX_AMMO,
    railgunBeam:      null,
    emergencySaveFlash: 0,
    pendingPermanentReward: null,
    activeModifier:        null,
    modAsteroidSpeedMult:  1,
    modAsteroidCreditMult: 1,
    modAsteroidTypeMult:   {},
    modUfoIntervalMult:    1,
    modUfoScoreMult:       1,
    modNetAmmoBonus:       0,
    modCompletionBonus:    0,
    modExtraAsteroids:     0,
    contractCalloutTimer:  0,
    contractRun: {
      currentNodeId:  ZONE_GRAPH.startNode,
      completedNodes: [],
      path:           [],
      runComplete:    false,
      edgeStates:     new Map(), // Map<edgeKey, { passCount, degraded }>
    },
    mapState:           null,  // populated by generateMap() when FEATURE_NEW_MAP is on
    pendingEdgeRepair:  null,  // { edgeKey, fromId, toId } when traversing a degraded edge
    currencies:       { navTokens: 0, scrip: 0, fuelChips: 0 },
    currentContract:  CONTRACTS[0],
    activeSkin:       'default',
    ship:             new Ship(CANVAS_W / 2, CANVAS_H / 2),
    asteroids:        spawnAsteroids(ASTEROID_START_COUNT, CANVAS_W / 2, CANVAS_H / 2, ASTEROID_SAFE_RADIUS_BASE),
    bullets:          [],
    ufoBullets:       [],
    particles:        [],
    floatingTexts:    [],
    resourceDrops:    [],
    ufos:             [],
    hulks:            [],
    // Kill streak / combo multiplier
    killStreak:       0,
    comboMult:        1,
    // UFO threat level (0–5)
    threatLevel:      0,
    threatDecayTimer: 0,
    // Run-level tracking (for run summary and career stats)
    runHistory:            [],
    _netCapturesThisLevel: 0,
    _maxSingleDrop:        0,
    _asteroidsDestroyed:   0,
    _netCaptures:          0,
    _runNumber:            0,
    quarantineTimer:   0,
    quarantineActive:  false,
    _ghostColonyLevel: false,
    _ghostVisible:     true,
    _ghostTimer:       0,
  };
}

// ── Level setup ────────────────────────────────────────────────────────────

/**
 * Advance gs to the next level. Mutates gs in place.
 * @param {object} gs
 * @param {object} audio
 */
export function startLevel(gs, audio) {
  gs.level++;
  gs.currentContract = CONTRACTS[(gs.level - 1) % CONTRACTS.length];

  const boosts = gs.upgrades.engine_boost ?? 0;
  gs.ship.maxSpeed = SHIP_MAX_SPEED + boosts * 1;
  gs.ship.accel    = SHIP_ACCEL    + boosts * 0.03;

  gs.shieldActive  = (gs.upgrades.shield ?? 0) > 0;
  gs.shieldCharges = gs.upgrades.reactive_armor ?? 0;

  if ((gs.upgrades.emergency_repair ?? 0) >= 1) {
    gs.upgrades.emergency_repair_active = true;
  }
  gs.emergencySaveFlash = 0;

  // Reset modifier overrides
  gs.modAsteroidSpeedMult  = 1;
  gs.modAsteroidCreditMult = 1;
  gs.modAsteroidTypeMult   = {};
  gs.modUfoIntervalMult    = 1;
  gs.modUfoScoreMult       = 1;
  gs.modNetAmmoBonus       = 0;
  gs.modCompletionBonus    = 0;
  gs.modExtraAsteroids     = 0;
  gs.contractCalloutTimer  = 0;
  gs._netCapturesThisLevel = 0;

  if (gs.activeModifier) {
    _applyModifier(gs, gs.activeModifier);
    gs.contractCalloutTimer = 120;
  }

  gs.netAmmo = NET_MAX_AMMO + gs.modNetAmmoBonus;

  // Halt ship and grant brief invincibility at level start
  gs.ship.vx = 0;
  gs.ship.vy = 0;
  gs.ship.invincibleFrames = SHIP_INVINCIBLE_FRAMES;

  const levelSpeedMult = 1 + Math.min(
    ASTEROID_SPEED_SCALE_MAX,
    (gs.level - 1) * ASTEROID_SPEED_SCALE_PER_LEVEL
  );
  const count = Math.max(2, ASTEROID_START_COUNT + (gs.level - 1) * ASTEROID_PER_LEVEL + gs.modExtraAsteroids);
  const safeR = Math.min(ASTEROID_SAFE_RADIUS_MAX,
    ASTEROID_SAFE_RADIUS_BASE + (gs.level - 1) * ASTEROID_SAFE_RADIUS_PER_LEVEL);

  const newAsteroids = spawnAsteroids(count, gs.ship.x, gs.ship.y, safeR, gs.modAsteroidSpeedMult * levelSpeedMult);

  // Apply drifter behavior to 20% of large asteroids at level 10+
  if (gs.level >= DRIFTER_SPAWN_LEVEL) {
    newAsteroids.forEach(a => {
      if (a.size === 'large' && rng() < DRIFTER_WEIGHT) {
        a.behavior = 'drifter';
        // Re-apply speed and HP modifiers (asteroid was created as 'normal' by spawnAsteroids)
        a.vx *= DRIFTER_SPEED_MULT;
        a.vy *= DRIFTER_SPEED_MULT;
        a.hp  = a.hp * DRIFTER_HP_MULT;
      }
    });
  }

  Object.assign(gs, {
    asteroids:     newAsteroids,
    bullets:       [],
    ufoBullets:    [],
    floatingTexts: [],
    resourceDrops: [],
    ufos:          [],
    ufoTimer:      UFO_SPAWN_INTERVAL,
    hulks:         [],
    // Reset streak on new level (new node, fresh start)
    killStreak:    0,
    comboMult:     1,
  });

  audio.levelUp();
}

// ── Main update step ───────────────────────────────────────────────────────

/**
 * Run one frame of game logic for the 'playing' state.
 *
 * @param {object} gs          - mutable game state
 * @param {number} dt          - normalized delta time (~1.0 at 60 fps)
 * @param {object} inputState  - { left, right, up, fire, tab } (all boolean)
 * @param {object} audio       - audio interface (or NullAudio for headless)
 * @param {object} [_storage]  - storage interface (reserved for future use)
 * @returns {'level_clear'|null}
 */
export function stepGame(gs, dt, inputState, audio, _storage = null) {
  gs.frameCount++;
  // Quarantine countdown — ticks regardless of ship state
  if (gs.quarantineActive) {
    gs.quarantineTimer -= dt / 60;
    if (gs.quarantineTimer <= 0) {
      gs.quarantineActive = false;
      return 'quarantine_fail';
    }
  }
  if (gs.contractCalloutTimer > 0) gs.contractCalloutTimer = Math.max(0, gs.contractCalloutTimer - dt);

  // Ghost colony — flicker visibility timer (3–5s visible, 1.5s invisible)
  if (gs._ghostColonyLevel) {
    gs._ghostTimer -= dt;
    if (gs._ghostTimer <= 0) {
      gs._ghostVisible = !gs._ghostVisible;
      gs._ghostTimer   = gs._ghostVisible ? rng() * 120 + 180 : 90;
    }
  }

  // Tool toggle (one-shot from caller)
  const netUnlocked = (gs.upgrades.capture_net ?? 0) >= 1;
  if (netUnlocked && inputState.tab) {
    gs.currentTool = gs.currentTool === 'laser' ? 'net' : 'laser';
  }

  // Shooting
  const cooldownFrames = gs.currentTool === 'net'
    ? NET_BULLET_COOLDOWN
    : _effectiveLaserCooldown(gs);

  gs.bulletCooldown = Math.max(0, gs.bulletCooldown - dt);

  if (inputState.fire && gs.bulletCooldown <= 0 && !gs.ship.dead) {
    const rad   = (gs.ship.angle * Math.PI) / 180;
    const noseX = gs.ship.x + Math.cos(rad) * 18;
    const noseY = gs.ship.y + Math.sin(rad) * 18;

    if (gs.currentTool === 'net' && gs.netAmmo > 0) {
      gs.netAmmo--;
      gs.bullets.push(new Bullet(noseX, noseY, gs.ship.angle, gs.ship.vx, gs.ship.vy, 'net'));
      audio.netFire();
    } else if ((gs.upgrades.railgun ?? 0) >= 1) {
      const b = new Bullet(noseX, noseY, gs.ship.angle, gs.ship.vx, gs.ship.vy, 'laser');
      b.piercing = true;
      gs.bullets.push(b);
      gs.railgunBeam = { x: noseX, y: noseY, angle: gs.ship.angle, life: 4 };
      audio.shoot();
    } else if ((gs.upgrades.triple_fire ?? 0) >= 1) {
      [-15, 0, 15].forEach(offset => {
        gs.bullets.push(new Bullet(noseX, noseY, gs.ship.angle + offset, gs.ship.vx, gs.ship.vy, 'laser'));
      });
      audio.shoot();
    } else {
      gs.bullets.push(new Bullet(noseX, noseY, gs.ship.angle, gs.ship.vx, gs.ship.vy, 'laser'));
      audio.shoot();
    }

    gs.bulletCooldown = cooldownFrames;
  }

  // Threat level decay
  gs.threatDecayTimer = (gs.threatDecayTimer ?? 0) + dt;
  if (gs.threatDecayTimer >= UFO_THREAT_DECAY_INTERVAL) {
    gs.threatDecayTimer = 0;
    if ((gs.threatLevel ?? 0) > 0) gs.threatLevel--;
  }

  // UFO spawning — only when no UFOs are active; threat 3+ spawns two simultaneously
  if ((gs.ufos?.length ?? 0) === 0) {
    gs.ufoTimer -= dt;
    if (gs.ufoTimer <= 0) {
      gs.ufoTimer = UFO_SPAWN_INTERVAL * gs.modUfoIntervalMult;
      const forceSmall = (gs.threatLevel ?? 0) >= 5;
      const ufoSize    = forceSmall ? 'small' : (gs.level >= 4 && rng() < 0.4 ? 'small' : 'large');
      if (!gs.ufos) gs.ufos = [];
      gs.ufos.push(new UFO(ufoSize));
      if ((gs.threatLevel ?? 0) >= 3) {
        const size2 = forceSmall ? 'small' : (rng() < 0.4 ? 'small' : 'large');
        gs.ufos.push(new UFO(size2));
      }
    }
  }

  // Thrust particles — reads gs.ship.thrusting from the previous frame
  // (ship.update hasn't run yet this frame, so thrusting reflects last frame)
  if (gs.ship.thrusting && !gs.ship.dead) {
    gs.thrustSoundTimer--;
    if (gs.thrustSoundTimer <= 0) {
      audio.thrustSound(true);
      gs.thrustSoundTimer = 3;
    }
    const rad     = (gs.ship.angle * Math.PI) / 180;
    const nozzleX = gs.ship.x - Math.cos(rad) * 10;
    const nozzleY = gs.ship.y - Math.sin(rad) * 10;
    gs.particles.push(...spawnThrustParticles(nozzleX, nozzleY, gs.ship.angle, gs.ship.vx, gs.ship.vy));
  }

  updateEntities(gs, dt, false, audio, inputState);
  _checkCollisions(gs, audio);

  // If the ship died this frame, skip the level-clear check
  if (gs.phase !== 'playing') return null;

  if (_checkLevelClear(gs)) return 'level_clear';
  return null;
}

// ── Entity updates ─────────────────────────────────────────────────────────

/**
 * Update all game entities.
 * Called from stepGame (skipShip=false) and from main.js updateDead (skipShip=true).
 *
 * @param {object} gs
 * @param {number} dt
 * @param {boolean} skipShip
 * @param {object} audio
 * @param {object} [inputState]
 */
export function updateEntities(gs, dt, skipShip, audio, inputState = {}) {
  if (!skipShip) gs.ship.update(dt, inputState);

  gs.asteroids.forEach(a => a.update(dt));
  gs.bullets.forEach(b => b.update(dt));
  gs.ufoBullets.forEach(b => b.update(dt));
  gs.particles.forEach(p => p.update(dt));
  gs.floatingTexts.forEach(f => f.update(dt));
  gs.resourceDrops.forEach(r => r.update(dt, gs.ship));

  if ((gs.ufos?.length ?? 0) > 0) {
    gs.ufos.forEach(u => {
      const newBullet = u.update(dt, gs.ship.x, gs.ship.y, gs.threatLevel ?? 0);
      if (newBullet) gs.ufoBullets.push(newBullet);
    });
    gs.ufos = gs.ufos.filter(u => !u.dead && !u.exited);
    audio.ufoHum(gs.frameCount, gs.ufos.length);
  }

  gs.hulks?.forEach(h => h.update(dt));
  gs.hulks = gs.hulks?.filter(h => !h.dead) ?? [];

  gs.bullets       = gs.bullets.filter(b => !b.dead);
  gs.ufoBullets    = gs.ufoBullets.filter(b => !b.dead);
  gs.particles     = gs.particles.filter(p => !p.dead);
  gs.floatingTexts = gs.floatingTexts.filter(f => !f.dead);
  gs.resourceDrops = gs.resourceDrops.filter(r => !r.dead);
}

// ── Collision detection ────────────────────────────────────────────────────

function _checkCollisions(gs, audio) {
  // Player bullets ↔ asteroids
  for (let bi = gs.bullets.length - 1; bi >= 0; bi--) {
    const b = gs.bullets[bi];
    for (let ai = gs.asteroids.length - 1; ai >= 0; ai--) {
      if (circleCollide(b, gs.asteroids[ai])) {
        if (!b.piercing) b.dead = true;
        _hitAsteroid(gs, ai, b.tool, audio);
        if (!b.piercing) break;
      }
    }
  }

  // Player bullets ↔ hulks
  if (gs.hulks?.length) {
    for (let bi = gs.bullets.length - 1; bi >= 0; bi--) {
      const b = gs.bullets[bi];
      for (let hi = gs.hulks.length - 1; hi >= 0; hi--) {
        if (circleCollide(b, gs.hulks[hi])) {
          if (!b.piercing) b.dead = true;
          _hitHulk(gs, hi, audio);
          if (!b.piercing) break;
        }
      }
    }
  }

  // Player bullets ↔ UFOs
  for (let ui = (gs.ufos?.length ?? 0) - 1; ui >= 0; ui--) {
    for (let bi = gs.bullets.length - 1; bi >= 0; bi--) {
      if (circleCollide(gs.bullets[bi], gs.ufos[ui])) {
        if (!gs.bullets[bi].piercing) gs.bullets[bi].dead = true;
        _hitUFO(gs, ui, audio);
        break;
      }
    }
  }

  // Ship ↔ resource drops
  if (!gs.ship.isInvincible && !gs.ship.dead) {
    for (let ri = gs.resourceDrops.length - 1; ri >= 0; ri--) {
      if (circleCollide(gs.ship, gs.resourceDrops[ri])) {
        const drop = gs.resourceDrops[ri];
        gs.credits      += drop.credits;
        gs.levelCredits += drop.credits;
        gs.floatingTexts.push(new FloatingText(drop.x, drop.y, drop.credits, drop.color, drop.radius === 10));
        drop.dead = true;
        audio.netCapture();
      }
    }
  }

  // Ship ↔ asteroids (only if not invincible)
  if (!gs.ship.isInvincible && !gs.ship.dead) {
    for (let ai = gs.asteroids.length - 1; ai >= 0; ai--) {
      if (circleCollide(gs.ship, gs.asteroids[ai])) {
        if (gs.shieldActive) {
          gs.shieldActive = false;
          _destroyAsteroid(gs, ai, 'laser', audio);
          gs.shakeFrames = Math.floor(SHAKE_FRAMES / 2);
        } else if (gs.shieldCharges > 0) {
          gs.shieldCharges--;
          gs.shakeFrames = Math.floor(SHAKE_FRAMES / 2);
        } else {
          _killShip(gs, audio);
        }
        return;
      }
    }
  }

  // Ship ↔ hulks
  if (gs.hulks?.length && !gs.ship.isInvincible && !gs.ship.dead) {
    for (let hi = gs.hulks.length - 1; hi >= 0; hi--) {
      if (circleCollide(gs.ship, gs.hulks[hi])) {
        if (gs.shieldActive) {
          gs.shieldActive = false;
          _destroyHulk(gs, hi, audio);
          gs.shakeFrames = Math.floor(SHAKE_FRAMES / 2);
        } else if (gs.shieldCharges > 0) {
          gs.shieldCharges--;
          gs.shakeFrames = Math.floor(SHAKE_FRAMES / 2);
        } else {
          _killShip(gs, audio);
        }
        return;
      }
    }
  }

  // Ship ↔ UFOs
  if ((gs.ufos?.length ?? 0) > 0 && !gs.ship.isInvincible && !gs.ship.dead) {
    for (let ui = gs.ufos.length - 1; ui >= 0; ui--) {
      if (circleCollide(gs.ship, gs.ufos[ui])) {
        if (gs.shieldActive) {
          gs.shieldActive = false;
          _destroyUFO(gs, ui, audio);
          gs.shakeFrames = Math.floor(SHAKE_FRAMES / 2);
        } else if (gs.shieldCharges > 0) {
          gs.shieldCharges--;
          gs.shakeFrames = Math.floor(SHAKE_FRAMES / 2);
        } else {
          _killShip(gs, audio);
        }
        return;
      }
    }
  }

  // UFO bullets ↔ ship
  if (!gs.ship.isInvincible && !gs.ship.dead) {
    for (let bi = gs.ufoBullets.length - 1; bi >= 0; bi--) {
      if (circleCollide(gs.ufoBullets[bi], gs.ship)) {
        gs.ufoBullets[bi].dead = true;
        if (gs.shieldActive) {
          gs.shieldActive = false;
          gs.shakeFrames  = Math.floor(SHAKE_FRAMES / 2);
        } else if (gs.shieldCharges > 0) {
          gs.shieldCharges--;
          gs.shakeFrames = Math.floor(SHAKE_FRAMES / 2);
        } else {
          _killShip(gs, audio);
        }
        return;
      }
    }
  }

  // UFO bullets ↔ asteroids (damage but no score / credits / events)
  for (let bi = gs.ufoBullets.length - 1; bi >= 0; bi--) {
    for (let ai = gs.asteroids.length - 1; ai >= 0; ai--) {
      if (circleCollide(gs.ufoBullets[bi], gs.asteroids[ai])) {
        gs.ufoBullets[bi].dead = true;
        const hit = gs.asteroids[ai];
        hit.hp--;
        hit.hitFlash = 8;
        if (hit.hp <= 0) {
          const children = hit.split();
          gs.asteroids.splice(ai, 1);
          gs.asteroids.push(...children);
          gs.particles.push(...spawnExplosion(hit.x, hit.y, hit.size));
        }
        break;
      }
    }
  }
}

// ── Level clear ────────────────────────────────────────────────────────────

function _checkLevelClear(gs) {
  if (gs.asteroids.length === 0 && (gs.ufos?.length ?? 0) === 0 && (gs.hulks?.length ?? 0) === 0) {
    // Increment threat level on each wave clear, cap at 5
    gs.threatLevel = Math.min(5, (gs.threatLevel ?? 0) + 1);
    if (gs.modCompletionBonus > 0) {
      gs.credits      += gs.modCompletionBonus;
      gs.levelCredits += gs.modCompletionBonus;
    }
    if (gs.contractRun.currentNodeId === ZONE_GRAPH.endNode) {
      gs.contractRun.runComplete = true;
    }
    emit('level:complete', { level: gs.level, score: gs.score });
    return true;
  }
  return false;
}

// ── Asteroid hit / destroy ─────────────────────────────────────────────────

export function _hitAsteroid(gs, index, tool, audio) {
  const a = gs.asteroids[index];

  // Net capture: small always; medium with Heavy Net; large with Neural Interface
  const hasHeavyNet        = (gs.upgrades.heavy_net ?? 0) >= 1;
  const hasNeuralInterface = (gs.upgrades.neural_interface ?? 0) >= 1;
  if (tool === 'net' && (
    a.size === 'small' ||
    (a.size === 'medium' && hasHeavyNet) ||
    (a.size === 'large'  && hasNeuralInterface)
  )) {
    _destroyAsteroid(gs, index, 'net', audio);
    return;
  }

  const dmg = (gs.upgrades.overcharge_core ?? 0) >= 1 ? 2 : 1;
  a.hp -= dmg;
  a.hitFlash = 8;

  if (a.hp > 0) {
    gs.particles.push(...spawnExplosion(a.x, a.y, 'small', a.vx * 0.3, a.vy * 0.3, '#c0c0c0'));
    // Ghost colony: reveal outline briefly on hit during invisible phase
    if (gs._ghostColonyLevel && !gs._ghostVisible) a.revealTimer = 30;
    return;
  }

  // HP reached 0 — fully destroy with laser-style split
  _destroyAsteroid(gs, index, 'laser', audio);
}

export function _destroyAsteroid(gs, index, tool = 'laser', audio) {
  const a = gs.asteroids[index];

  const typeMultiplier = gs.modAsteroidTypeMult[a.type] ?? 1;
  const baseCredits    = ASTEROID_TYPE_CREDITS[a.type] * ASTEROID_CREDIT_BASE[a.size] * typeMultiplier;
  const yieldRate      = tool === 'net' ? NET_YIELD_RATE : LASER_YIELD_RATE;
  const comboMult      = gs.comboMult ?? 1;
  const earned         = Math.round(baseCredits * yieldRate * gs.modAsteroidCreditMult * comboMult);

  if (tool === 'net') {
    gs._netCapturesThisLevel = (gs._netCapturesThisLevel ?? 0) + 1;
    gs._netCaptures          = (gs._netCaptures ?? 0) + 1;
    gs.asteroids.splice(index, 1);
    gs.particles.push(...spawnExplosion(a.x, a.y, a.size, a.vx, a.vy, '#68d391'));
    audio.netCapture();
  } else {
    // Laser kill: recharge 1 net ammo
    gs.netAmmo = Math.min(gs.netAmmo + 1, NET_MAX_AMMO);
    const children = a.split();
    gs.asteroids.splice(index, 1);
    gs.asteroids.push(...children);
    const color = a.behavior === 'drifter' ? '#8898b0' : { large: '#a0aec0', medium: '#718096', small: '#e2e8f0' }[a.size];
    gs.particles.push(...spawnExplosion(a.x, a.y, a.size, a.vx, a.vy, color));
    const sfxKey = { large: 'explodeLarge', medium: 'explodeMedium', small: 'explodeSmall' }[a.size];
    audio[sfxKey]?.();
  }

  if (earned > 0) {
    gs.resourceDrops.push(new ResourceDrop(a.x, a.y, earned, a.strokeColor, tool));
    gs._maxSingleDrop = Math.max(gs._maxSingleDrop ?? 0, earned);
  }

  gs._asteroidsDestroyed = (gs._asteroidsDestroyed ?? 0) + 1;
  gs.score += Math.round(a.score * comboMult);
  _updateStreak(gs, audio);
  _checkExtraLife(gs, audio);
  emit('asteroid:destroyed', { size: a.size, type: a.type, tool, score: a.score });
}

// ── UFO hit / destroy ──────────────────────────────────────────────────────

function _hitUFO(gs, index, audio) {
  const ufo = gs.ufos?.[index];
  if (!ufo) return;
  ufo.hp--;
  ufo.hitFlash = 8;
  if (ufo.hp > 0) return;
  _destroyUFO(gs, index, audio);
}

function _destroyUFO(gs, index, audio) {
  const ufo = gs.ufos?.[index];
  if (!ufo) return;
  const comboMult = gs.comboMult ?? 1;
  gs.score += Math.round(ufo.score * gs.modUfoScoreMult * comboMult);
  _updateStreak(gs, audio);
  _checkExtraLife(gs, audio);
  gs.particles.push(...spawnExplosion(ufo.x, ufo.y, ufo.size === 'small' ? 'medium' : 'large', 0, 0, '#68d391'));
  audio.explodeMedium();
  ufo.dead = true;
  gs.ufos.splice(index, 1);
  emit('ufo:destroyed');
}

// ── Ship kill ──────────────────────────────────────────────────────────────

export function _killShip(gs, audio) {
  // Emergency Repair: survive one lethal hit per level
  if (gs.upgrades.emergency_repair_active) {
    gs.upgrades.emergency_repair_active = false;
    gs.emergencySaveFlash = 60;
    gs.shakeFrames = Math.floor(SHAKE_FRAMES / 2);
    return;
  }

  // Hull damage resets kill streak (shield absorption does NOT reset it)
  gs.killStreak = 0;
  gs.comboMult  = 1;

  gs.ship.dead   = true;
  gs.lives--;
  gs.shakeFrames = SHAKE_FRAMES;
  gs.deadTimer   = 120;
  gs.phase       = 'dead';
  gs.particles.push(...spawnExplosion(gs.ship.x, gs.ship.y, 'ship', gs.ship.vx, gs.ship.vy, '#7eb8f7'));
  audio.shipDeath();
  emit('ship:killed', { livesRemaining: gs.lives });
}

// ── Streak / combo helper ──────────────────────────────────────────────────

function _updateStreak(gs, audio) {
  gs.killStreak = (gs.killStreak ?? 0) + 1;
  let newMult = 1;
  for (let i = 0; i < STREAK_THRESHOLDS.length; i++) {
    if (gs.killStreak >= STREAK_THRESHOLDS[i]) newMult = i + 2;
  }
  newMult = Math.min(newMult, STREAK_MAX_MULT);
  if (newMult > (gs.comboMult ?? 1)) {
    gs.comboMult = newMult;
    audio?.streakIncrement?.(newMult);
    // Spawn a combo pop text above ship
    if (gs.floatingTexts && !gs.ship.dead) {
      gs.floatingTexts.push(new ComboText(gs.ship.x, gs.ship.y - 28, newMult, gs.ship.strokeColor ?? '#e8eaf0'));
    }
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────

function _checkExtraLife(gs, audio) {
  while (gs.score >= gs.nextExtraLifeAt) {
    gs.lives++;
    gs.nextExtraLifeAt += EXTRA_LIFE_SCORE;
    audio.extraLife();
  }
}

function _effectiveLaserCooldown(gs) {
  const chips = gs.upgrades.targeting_chip ?? 0;
  return Math.max(3, BULLET_COOLDOWN - chips * 2);
}

export function _applyModifier(gs, mod) {
  if (!mod) return;
  if (mod.id === 'standard')     { gs.modCompletionBonus    = 50; }
  if (mod.id === 'rich_vein')    { gs.modAsteroidTypeMult   = { M: 2 }; }
  if (mod.id === 'dense_field')  { gs.modExtraAsteroids = 3; gs.modAsteroidCreditMult = 1.3; }
  if (mod.id === 'net_bonus')    { gs.modNetAmmoBonus        = 5; }
  if (mod.id === 'hostile_zone') { gs.modUfoIntervalMult    = 0.5; gs.modUfoScoreMult = 1.5; }
  if (mod.id === 'debris_storm') { gs.modAsteroidSpeedMult  = 1.4; gs.modAsteroidCreditMult = 1.3; }
  if (mod.id === 'beacon_wave')  { gs.modNetAmmoBonus = 5; gs.modExtraAsteroids = -Math.floor(ASTEROID_START_COUNT / 2); }
}

// ── Hulk hit / destroy ─────────────────────────────────────────────────────

function _hitHulk(gs, index, audio) {
  const h   = gs.hulks[index];
  const dmg = (gs.upgrades.overcharge_core ?? 0) >= 1 ? 2 : 1;
  h.hp -= dmg;
  h.hitFlash = 8;

  if (h.hp <= 0) {
    _destroyHulk(gs, index, audio);
  } else {
    gs.particles.push(...spawnExplosion(h.x, h.y, 'small', 0, 0, '#94a3b8'));
  }
}

function _destroyHulk(gs, index, audio) {
  const h = gs.hulks[index];
  h.dead  = true;
  gs.score += h.score;
  _checkExtraLife(gs, audio);
  gs.particles.push(...spawnExplosion(h.x, h.y, 'large', 0, 0, '#94a3b8'));
  audio.explodeLarge?.();
  gs.asteroids.push(...h.split());
  emit('hulk:destroyed');
}

// ── Campaign save / restore ────────────────────────────────────────────────

/**
 * Serialize gs to a plain JSON-compatible object for localStorage persistence.
 * Converts Maps → [key,value][] arrays and Sets → arrays.
 * Transient combat state (asteroids, bullets, particles) is omitted — it is
 * regenerated by startLevel() on resume.
 * @param {object} gs
 * @returns {object} JSON-safe object with schema_version: 1
 */
export function serializeGS(gs) {
  return {
    schema_version: 1,
    score:          gs.score,
    lives:          gs.lives,
    level:          gs.level,
    credits:        gs.credits,
    levelCredits:   gs.levelCredits,
    currencies:     { ...gs.currencies },
    upgrades:       { ...gs.upgrades },
    currentTool:    gs.currentTool,
    netAmmo:        gs.netAmmo,
    shieldActive:   gs.shieldActive,
    shieldCharges:  gs.shieldCharges,
    isDailyMode:    gs.isDailyMode,
    activeSkin:     gs.activeSkin,
    activeModifier: gs.activeModifier ? { ...gs.activeModifier } : null,
    modAsteroidSpeedMult:  gs.modAsteroidSpeedMult,
    modAsteroidCreditMult: gs.modAsteroidCreditMult,
    modAsteroidTypeMult:   { ...(gs.modAsteroidTypeMult ?? {}) },
    modUfoIntervalMult:    gs.modUfoIntervalMult,
    modUfoScoreMult:       gs.modUfoScoreMult,
    modNetAmmoBonus:       gs.modNetAmmoBonus,
    modCompletionBonus:    gs.modCompletionBonus,
    modExtraAsteroids:     gs.modExtraAsteroids,
    nextExtraLifeAt:       gs.nextExtraLifeAt,
    killStreak:            gs.killStreak,
    comboMult:             gs.comboMult,
    threatLevel:           gs.threatLevel ?? 0,
    contractRun: {
      currentNodeId:  gs.contractRun.currentNodeId,
      completedNodes: [...gs.contractRun.completedNodes],
      path:           [...gs.contractRun.path],
      runComplete:    gs.contractRun.runComplete,
      edgeStates:     [...gs.contractRun.edgeStates.entries()],
    },
    mapState: gs.mapState ? {
      startNodeId: gs.mapState.startNodeId,
      nodes: gs.mapState.nodes.map(n => ({ ...n, edges: [...n.edges] })),
      edges: [...gs.mapState.edges.entries()],
    } : null,
    fogOfWar:           gs._fogOfWar ? [...gs._fogOfWar] : null,
    pendingNodeType:    gs._pendingNodeType ?? null,
    runNumber:          gs._runNumber ?? 0,
    runHistory:         [...(gs.runHistory ?? [])],
    asteroidsDestroyed: gs._asteroidsDestroyed ?? 0,
    netCaptures:        gs._netCaptures ?? 0,
    maxSingleDrop:      gs._maxSingleDrop ?? 0,
    shipX:              gs.ship.x,
    shipY:              gs.ship.y,
    shipAngle:          gs.ship.angle,
    shipStrokeColor:    gs.ship.strokeColor ?? '#e8eaf0',
  };
}

/**
 * Deserialize a plain object (from JSON.parse) back to a working gs.
 * Reconstructs Maps and Sets from their serialized arrays.
 * Returns null if schema version is missing or reconstruction fails.
 * @param {object} raw
 * @returns {object|null}
 */
export function deserializeGS(raw) {
  if (!raw || raw.schema_version !== 1) return null;
  try {
    const gs = createGameState();
    gs.score          = raw.score;
    gs.lives          = raw.lives;
    gs.level          = raw.level;
    gs.credits        = raw.credits;
    gs.levelCredits   = raw.levelCredits;
    gs.currencies     = { ...raw.currencies };
    gs.upgrades       = { ...raw.upgrades };
    gs.currentTool    = raw.currentTool;
    gs.netAmmo        = raw.netAmmo;
    gs.shieldActive   = raw.shieldActive;
    gs.shieldCharges  = raw.shieldCharges;
    gs.isDailyMode    = raw.isDailyMode;
    gs.activeSkin     = raw.activeSkin;
    gs.activeModifier = raw.activeModifier ? { ...raw.activeModifier } : null;
    gs.modAsteroidSpeedMult  = raw.modAsteroidSpeedMult;
    gs.modAsteroidCreditMult = raw.modAsteroidCreditMult;
    gs.modAsteroidTypeMult   = { ...(raw.modAsteroidTypeMult ?? {}) };
    gs.modUfoIntervalMult    = raw.modUfoIntervalMult;
    gs.modUfoScoreMult       = raw.modUfoScoreMult;
    gs.modNetAmmoBonus       = raw.modNetAmmoBonus;
    gs.modCompletionBonus    = raw.modCompletionBonus;
    gs.modExtraAsteroids     = raw.modExtraAsteroids;
    gs.nextExtraLifeAt       = raw.nextExtraLifeAt;
    gs.killStreak            = raw.killStreak;
    gs.comboMult             = raw.comboMult;
    gs.threatLevel           = raw.threatLevel ?? 0;
    gs.contractRun = {
      currentNodeId:  raw.contractRun.currentNodeId,
      completedNodes: [...raw.contractRun.completedNodes],
      path:           [...raw.contractRun.path],
      runComplete:    raw.contractRun.runComplete,
      edgeStates:     new Map(raw.contractRun.edgeStates),
    };
    gs.mapState = raw.mapState ? {
      startNodeId: raw.mapState.startNodeId,
      nodes: raw.mapState.nodes.map(n => ({ ...n, edges: [...n.edges] })),
      edges: new Map(raw.mapState.edges),
    } : null;
    gs._fogOfWar        = raw.fogOfWar ? new Set(raw.fogOfWar) : null;
    gs._pendingNodeType = raw.pendingNodeType;
    gs._runNumber       = raw.runNumber;
    gs.runHistory       = [...(raw.runHistory ?? [])];
    gs._asteroidsDestroyed = raw.asteroidsDestroyed ?? 0;
    gs._netCaptures        = raw.netCaptures ?? 0;
    gs._maxSingleDrop      = raw.maxSingleDrop ?? 0;
    gs.ship.x           = raw.shipX;
    gs.ship.y           = raw.shipY;
    gs.ship.angle       = raw.shipAngle;
    gs.ship.strokeColor = raw.shipStrokeColor ?? '#e8eaf0';
    // Transient combat state — cleared; regenerated by startLevel() on first play
    gs.asteroids     = [];
    gs.bullets       = [];
    gs.ufoBullets    = [];
    gs.particles     = [];
    gs.floatingTexts = [];
    gs.resourceDrops = [];
    gs.ufos          = [];
    gs.hulks         = [];
    return gs;
  } catch {
    return null;
  }
}

// ── Deep clone ─────────────────────────────────────────────────────────────

/**
 * Deep-clone a game state for snapshotting or simulator rewind.
 * Clears transient visual state (bullets, particles, etc.) for a clean restart.
 */
export function deepCloneGS(gs) {
  return {
    ...gs,
    contractRun: {
      ...gs.contractRun,
      completedNodes: [...gs.contractRun.completedNodes],
      path:           [...gs.contractRun.path],
      edgeStates:     new Map(gs.contractRun.edgeStates),
    },
    mapState:      gs.mapState ? {
      ...gs.mapState,
      nodes: gs.mapState.nodes.map(n => ({ ...n, edges: [...n.edges] })),
      edges: new Map(gs.mapState.edges),
    } : null,
    upgrades:      { ...gs.upgrades },
    currencies:    { ...(gs.currencies ?? { navTokens: 0, scrip: 0, fuelChips: 0 }) },
    asteroids:     gs.asteroids.map(a => a.clone()),
    hulks:         (gs.hulks ?? []).map(h => h.clone()),
    ufos:          [],
    bullets:       [],
    ufoBullets:    [],
    particles:     [],
    floatingTexts: [],
    resourceDrops: [],
  };
}
