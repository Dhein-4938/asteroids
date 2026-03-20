// ── Feature flags ─────────────────────────────────────────────────────────
export const FEATURE_NEW_MAP = true; // 40-node procedural grid — Phase A active

// ── Multi-currency system ─────────────────────────────────────────────────
export const CURRENCIES = {
  navTokens: { label: 'Nav Tokens',  abbrev: 'NAV', icon: '\u25c7', color: '#67e8f9' },
  scrip:     { label: 'Scrip',        abbrev: 'SCR', icon: '\u25aa', color: '#fb923c' },
  fuelChips: { label: 'Fuel Chips',   abbrev: 'FC',  icon: '\u26c1', color: '#68d391' },
};
export const BLACK_HOLE_TOKEN_COST    = 3;
export const BEACON_NAV_TOKEN_REWARD  = 2;
export const BEACON_FOG_RADIUS        = 2;
export const SCRIP_BASE_REWARD        = 3;
export const SCRIP_PER_CREDITS_EARNED = 50;

// ── Open-world map constants ───────────────────────────────────────────────
export const GRID_COLS              = 10;
export const GRID_ROWS              = 5;
export const EDGE_DEGRADE_THRESHOLD = 5;   // passes before edge degrades
export const EDGE_DEGRADE_REPAIR_BONUS = 200; // credits awarded for clearing a corridor

// ── Canvas ────────────────────────────────────────────────────────────────
export const CANVAS_W = 900;
export const CANVAS_H = 650;

// ── Ship ──────────────────────────────────────────────────────────────────
export const SHIP_ACCEL        = 0.06;   // thrust per frame (normalized)
export const SHIP_FRICTION     = 0.982;  // velocity damping per frame
export const SHIP_ROTATE_SPEED = 1.2;    // degrees per frame
export const SHIP_MAX_SPEED    = 3;
export const SHIP_RADIUS       = 12;     // collision hitbox (smaller than visual)
export const SHIP_VISUAL_SIZE  = 18;     // half-length of ship triangle

export const SHIP_INVINCIBLE_FRAMES = 180; // frames after respawn
export const SHIP_BLINK_INTERVAL    = 8;   // frames between blink toggle

// ── Bullets ───────────────────────────────────────────────────────────────
export const BULLET_SPEED      = 12;
export const BULLET_RADIUS     = 3;
export const BULLET_LIFETIME   = 55;    // frames
export const BULLET_COOLDOWN   = 14;    // frames between shots

// ── Asteroids ─────────────────────────────────────────────────────────────
export const ASTEROID_SIZES = {
  large:  { radius: 42, speed: 0.6,  score: 20,  children: 2, childSize: 'medium' },
  medium: { radius: 22, speed: 0.85, score: 50,  children: 2, childSize: 'small'  },
  small:  { radius: 11, speed: 1.2,  score: 100, children: 0, childSize: null      },
};

export const ASTEROID_START_COUNT = 4;   // large asteroids on level 1
export const ASTEROID_PER_LEVEL   = 2;   // extra added each level
export const ASTEROID_JAGGEDNESS  = 0.4; // 0 = circle, 1 = very jagged
export const ASTEROID_VERTICES    = 10;  // number of polygon points

// Safe zone: asteroids won't spawn within this radius of the ship spawn
export const ASTEROID_SAFE_RADIUS_BASE      = 140;
export const ASTEROID_SAFE_RADIUS_PER_LEVEL = 8;
export const ASTEROID_SAFE_RADIUS_MAX       = 220;
export const ASTEROID_HP = { large: 3, medium: 1, small: 1 };

// ── Hulk entity ───────────────────────────────────────────────────────────
export const HULK_HP          = 3;
export const HULK_BURST_COUNT = 5;

// ── Particles ─────────────────────────────────────────────────────────────
export const PARTICLE_COUNT_LARGE  = 14;
export const PARTICLE_COUNT_MEDIUM = 9;
export const PARTICLE_COUNT_SMALL  = 5;
export const PARTICLE_LIFETIME_MIN = 25;
export const PARTICLE_LIFETIME_MAX = 55;
export const PARTICLE_SPEED_MIN    = 0.8;
export const PARTICLE_SPEED_MAX    = 3.5;

// ── Screen shake ──────────────────────────────────────────────────────────
export const SHAKE_FRAMES     = 20;
export const SHAKE_MAGNITUDE  = 5;

// ── Scoring ───────────────────────────────────────────────────────────────
export const EXTRA_LIFE_SCORE = 10000;  // bonus life every N points

// ── UFO ───────────────────────────────────────────────────────────────────
export const UFO_SIZES = {
  large: { radius: 22, speed: 1.8, score: 200, accuracy: 0.3, hp: 3 },
  small: { radius: 11, speed: 2.4, score: 650, accuracy: 0.85, hp: 2 },
};
export const UFO_SPAWN_INTERVAL      = 800; // frames between UFO spawns
export const UFO_BULLET_SPEED        = 2;
export const UFO_SHOOT_INTERVAL      = 20;   // frames between UFO shots
export const UFO_SINE_AMPLITUDE      = 120;  // px of vertical sine wave
export const UFO_SINE_FREQUENCY      = 0.03; // radians per frame
export const UFO_THREAT_DECAY_INTERVAL = 600; // frames per threat level decay
export const UFO_CHARGE_FRAMES       = 18;   // charge telegraph duration at threat 5+

// ── Kill streak / combo multiplier ────────────────────────────────────────
export const STREAK_THRESHOLDS = [5, 10, 20, 40]; // kills to reach 2×/3×/4×/max
export const STREAK_MAX_MULT   = 4;

// ── Drifter asteroids (level 10+) ─────────────────────────────────────────
export const DRIFTER_SPEED_MULT  = 0.4;  // fraction of normal large speed
export const DRIFTER_HP_MULT     = 2;    // double HP vs normal large
export const DRIFTER_CHILD_COUNT = 3;    // spawn 3 smalls on death
export const DRIFTER_SPAWN_LEVEL = 10;   // first level drifters appear
export const DRIFTER_WEIGHT      = 0.2;  // fraction of large asteroid slots

// ── High scores ───────────────────────────────────────────────────────────
export const HIGH_SCORE_COUNT = 5;
export const HIGH_SCORE_KEY   = 'asteroids_highscores';

// ── Asteroid types (spectral classification) ──────────────────────────────
export const ASTEROID_TYPE_WEIGHTS = { C: 60, S: 30, M: 10 }; // relative weights
export const ASTEROID_TYPE_COLORS  = {
  C: '#6b7a6b',  // dark greenish-gray (carbonaceous)
  S: '#b8a090',  // warm tan (silicaceous)
  M: '#c8d4e0',  // pale blue-silver (metallic)
};

// ── Credits economy ───────────────────────────────────────────────────────
export const ASTEROID_TYPE_CREDITS = { C: 22, S: 65, M: 200 };
export const ASTEROID_CREDIT_BASE  = { large: 3, medium: 2, small: 1 }; // size multipliers
export const LASER_YIELD_RATE      = 0.4;  // fraction of credits when laser-destroyed
export const NET_YIELD_RATE        = 1.0;  // full credits when net-captured

// ── Net tool ──────────────────────────────────────────────────────────────
export const NET_BULLET_COOLDOWN = 35;  // frames between net shots
export const NET_BULLET_RADIUS   = 14; // wide hitbox
export const NET_MAX_AMMO        = 5;  // net charges per level

// ── Resource drops ────────────────────────────────────────────────────────
export const MAGNETISM_RADIUS          = 120; // px — drop attraction range
export const MAGNETISM_FORCE           = 0.5; // px/frame — drift toward ship
export const RESOURCE_BLINK_THRESHOLD  = 90;  // frames remaining when drop starts blinking

// ── Shop upgrades ─────────────────────────────────────────────────────────
export const SHOP_CATEGORIES = ['SYSTEMS', 'ARMAMENT', 'PROPULSION'];

export const SHOP_ITEMS = [
  {
    category: 'SYSTEMS', id: 'hull_repair', label: 'Hull Repair', cost: 120, maxOwned: Infinity,
    requiredClearance: 'C0',
    flavor: 'Patch kit from salvage. One use.',
    mechanical: 'Gain 1 extra life. Max 5 lives total.',
  },
  {
    category: 'SYSTEMS', id: 'shield', label: 'Reinforced Hull', cost: 300, maxOwned: Infinity,
    requiredClearance: 'C0',
    flavor: 'Ablative plating, one impact rated.',
    mechanical: 'Absorbs 1 asteroid hit this level. Resets each level. Blue ring shows it\'s active.',
  },
  {
    category: 'ARMAMENT', id: 'capture_net', label: 'Capture Net', cost: 200, maxOwned: 1,
    requiredClearance: 'C0',
    flavor: 'Wide-bore capture mesh. Tears at speed.',
    mechanical: 'Fire a net (TAB to equip) to capture small asteroids whole \u2014 2.5\u00d7 the credits of shooting them.',
  },
  {
    category: 'ARMAMENT', id: 'targeting_chip', label: 'Targeting Chip', cost: 100, costs: [100, 175, 280, 420], maxOwned: 4,
    requiredClearance: 'C0',
    flavor: 'Recalibrated fire-control sequencer.',
    mechanical: 'Fire 14% faster per chip. Stack up to 4\u00d7. At max stacks: fire rate is 3\u00d7 base speed.',
  },
  {
    category: 'ARMAMENT', id: 'triple_fire', label: 'Triple Fire', cost: 750, maxOwned: 1,
    requiredClearance: 'C4',
    flavor: 'Spread manifold, salvage-grade.',
    mechanical: 'Each shot fires 3 bolts in a spread. Clears asteroid clusters fast. Cannot equip with Railgun.',
  },
  {
    category: 'PROPULSION', id: 'engine_boost', label: 'Engine Boost', cost: 150, costs: [150, 250, 400], maxOwned: 3,
    requiredClearance: 'C0',
    flavor: 'Injector from a decommissioned hauler.',
    mechanical: 'Top speed and acceleration increase. Stack up to 3\u00d7. At max: noticeably faster than default.',
  },
  {
    category: 'ARMAMENT', id: 'railgun', label: 'Railgun', cost: 900, maxOwned: 1,
    requiredClearance: 'C3',
    flavor: 'Declassified rail accelerator. Authorized: ARCHIVIST.',
    mechanical: 'Shots pierce through every asteroid in a line \u2014 no size limit. Cannot equip with Triple Fire.',
  },
  {
    category: 'ARMAMENT', id: 'heavy_net', label: 'Heavy Net', cost: 350, maxOwned: 1,
    requiredClearance: 'C0',
    flavor: 'Reinforced mesh rated for medium-class rock.',
    mechanical: 'Your net now captures Medium asteroids too. Requires Capture Net. Stacks with the credit bonus.',
  },
  {
    category: 'SYSTEMS', id: 'emergency_repair', label: 'Emergency Repair', cost: 250, maxOwned: 1,
    requiredClearance: 'C0',
    flavor: 'Crash-kit. One use per mission.',
    mechanical: 'Auto-triggers once if you would die. Consumed instantly. Recharges at level start.',
  },
  {
    category: 'ARMAMENT', id: 'overcharge_core', label: 'Overcharge Core',
    cost: 600, maxOwned: 1,
    requiredClearance: 'C0',
    flavor: 'Illegal power tap. Voids your salvage license.',
    mechanical: 'Bullets deal 2 damage per hit. Large asteroids fall in 2 shots instead of 3.',
  },
  {
    category: 'SYSTEMS', id: 'reactive_armor', label: 'Reactive Armor',
    cost: 500, maxOwned: 3,
    requiredClearance: 'C0',
    flavor: 'Composite weave. Absorbs impacts, not regrets.',
    mechanical: 'Gain +1 shield charge each level. Stack up to 3\u00d7 \u2014 survive that many hits before hull damage.',
  },
  {
    category: 'ARMAMENT', id: 'neural_interface', label: 'Neural Interface',
    cost: 800, maxOwned: 1,
    requiredClearance: 'C4',
    flavor: 'Cortex link to capture systems. Banned in three sectors.',
    mechanical: 'Net captures Large asteroids at full credit yield. Requires Capture Net.',
  },
];

// ── Asteroid speed scaling ─────────────────────────────────────────────────
export const ASTEROID_SPEED_SCALE_PER_LEVEL = 0.04; // +4% per level
export const ASTEROID_SPEED_SCALE_MAX       = 0.50; // cap at +50% (level 13+)

// ── Lore / flavor contracts (deprecated — replaced by ZONE_GRAPH in B2/B3) ─
// export const CONTRACTS = [
//   { client: 'AstroFreight Corp.',    job: 'Clear shipping lane B-7'        },
//   { client: 'Orbital Resorts Ltd.',  job: 'Debris removal, tourist zone'   },
//   { client: 'Helios Mining Co.',     job: 'Prep site for drill platform'    },
//   { client: 'NavSat Authority',      job: 'Protect relay satellite #41'     },
//   { client: 'Kuiper Homesteaders',   job: 'Farmland approach corridor'      },
// ];
export const CONTRACTS = [
  { client: 'AstroFreight Corp.',    job: 'Clear shipping lane B-7'        },
  { client: 'Orbital Resorts Ltd.',  job: 'Debris removal, tourist zone'   },
  { client: 'Helios Mining Co.',     job: 'Prep site for drill platform'    },
  { client: 'NavSat Authority',      job: 'Protect relay satellite #41'     },
  { client: 'Kuiper Homesteaders',   job: 'Farmland approach corridor'      },
];

// ── Ship skins ────────────────────────────────────────────────────────────
export const SHIP_SKINS = [
  { id: 'default', label: 'Hull White',  color: '#e8eaf0',                cost: 0   },
  { id: 'crimson', label: 'Crimson',     color: '#f56565',                cost: 300 },
  { id: 'cyan',    label: 'Cyan Pulse',  color: '#63b3ed',                cost: 300 },
  { id: 'ghost',   label: 'Ghost',       color: 'rgba(255,255,255,0.35)', cost: 400 },
  { id: 'gold',    label: 'Gilded',      color: '#f6c90e',                cost: 500 },
];

export const CONTRACT_REROLLS = 1;

// ── Phase names ────────────────────────────────────────────────────────────
export const PHASES = {
  TITLE:        'title',
  PLAYING:      'playing',
  PAUSED:       'paused',
  DEAD:         'dead',
  DEBRIEF:      'debrief',
  CONTRACT:     'contract',
  MAP:          'map',
  SHOP:         'shop',
  GAMEOVER:     'gameover',
  WAYSTATION:   'waystation',
  BLACK_HOLE:   'black_hole',
  DRIFT_BAZAAR: 'drift_bazaar',
};

// ── Design tokens ─────────────────────────────────────────────────────────
export const UI = {
  TEXT_PRIMARY:    '#e8eaf0',
  TEXT_SECONDARY:  '#a0aec0',
  TEXT_MUTED:      '#4a5568',
  TEXT_DISABLED:   '#2d3748',
  ACCENT_BLUE:     '#7eb8f7',
  ACCENT_GREEN:    '#68d391',
  ACCENT_GOLD:     '#f6c90e',
  ACCENT_RED:      '#f56565',
  ACCENT_AMBER:    '#f6a623',
  BORDER_DEFAULT:  '#2d3748',
  BORDER_ACTIVE:   '#7eb8f7',
  OVERLAY_DARK:    'rgba(5,8,16,0.88)',
  OVERLAY_HEAVIER: 'rgba(5,8,16,0.96)',
  FONT_XL: '16px', FONT_LG: '13px', FONT_MD: '9px', FONT_SM: '7px', FONT_XS: '6px',
};

export const CONTRACT_MODIFIER_POOL = [
  { id: 'standard',        name: 'Standard Contract',   client: 'VoidSweep HQ',        desc: '+50 completion bonus',                          icon: '\u2713', color: '#7eb8f7' },
  { id: 'rich_vein',       name: 'Rich Vein',            client: 'Helios Mining Co.',    desc: 'Silicate asteroids earn \u00d72 credits',        icon: '\u25c6', color: '#68d391' },
  { id: 'dense_field',     name: 'Dense Field',          client: 'AstroFreight Corp.',   desc: '+3 asteroids this level, all credits \u00d71.3', icon: '\u25a6', color: '#68d391' },
  { id: 'net_bonus',       name: 'Net Bonus',            client: 'Orbital Resorts Ltd.', desc: 'Net ammo starts at 10 instead of 5',            icon: '\u29d7', color: '#63b3ed' },
  { id: 'hostile_zone',    name: 'Hostile Zone',         client: 'NavSat Authority',     desc: 'UFOs spawn 2\u00d7 faster, score \u00d71.5',    icon: '\u26a0', color: '#f56565' },
  { id: 'debris_storm',    name: 'Debris Storm',         client: 'Kuiper Homesteaders',  desc: 'Asteroids 40% faster, credits \u00d71.3',       icon: '\u26a1', color: '#f6c90e' },
  { id: 'corridor_repair', name: 'Corridor Repair',      client: 'VoidSweep Logistics',  desc: 'Clear debris blocking this transit corridor',   icon: '\u26d4', color: '#f6a623' },
  { id: 'beacon_wave',     name: 'Nav Beacon',            client: 'NavSat Authority',     desc: 'Light field \u2014 +5 net ammo, half asteroids', icon: '\u25c7', color: '#67e8f9' },
];

// ── Zone graph (B1) ───────────────────────────────────────────────────────
export const ZONE_GRAPH = {
  startNode: 'n01',
  endNode:   'n17',
  nodes: [
    { id:'n01', label:'Staging Area',     type:'standard',  modifierId:'standard',     edges:['n02','n03'],    x:60,  y:270 },
    { id:'n02', label:'Silicate Belt',    type:'salvage',   modifierId:'rich_vein',    edges:['n04','n05'],    x:180, y:160 },
    { id:'n03', label:'Dense Approach',   type:'hostile',   modifierId:'dense_field',  edges:['n05','n06'],    x:180, y:380 },
    { id:'n04', label:'Debris Cloud',     type:'hostile',   modifierId:'debris_storm', edges:['n07'],          x:310, y:90  },
    { id:'n05', label:'Mid-Belt Relay',   type:'standard',  modifierId:'standard',     edges:['n07','n08'],    x:310, y:270 },
    { id:'n06', label:'Hostile Corridor', type:'hostile',   modifierId:'hostile_zone', edges:['n08','n09'],    x:310, y:450 },
    { id:'n07', label:'Net Surplus Zone', type:'salvage',   modifierId:'net_bonus',    edges:['n09','n10'],    x:440, y:160 },
    { id:'n08', label:'Contested Wreck',  type:'contested', modifierId:'rich_vein',    edges:['n09'],          x:440, y:380 },
    { id:'n09', label:'Mid-Sector Hub',   type:'standard',  modifierId:'standard',     edges:['n10','n11'],    x:560, y:270 },
    { id:'n10', label:'Storm Front',      type:'hostile',   modifierId:'debris_storm', edges:['n12','n13'],    x:690, y:160 },
    { id:'n11', label:'Salvage Field',    type:'salvage',   modifierId:'dense_field',  edges:['n13','n14'],    x:690, y:380 },
    { id:'n12', label:'Warp Artifact',    type:'contested', modifierId:'hostile_zone', edges:['n15'],          x:730, y:70  },
    { id:'n13', label:'Relay Station',    type:'standard',  modifierId:'net_bonus',    edges:['n15','n16'],    x:730, y:270 },
    { id:'n14', label:'Deep Hostile',     type:'hostile',   modifierId:'hostile_zone', edges:['n16'],          x:730, y:450 },
    { id:'n15', label:'Approach Vector',  type:'salvage',   modifierId:'rich_vein',    edges:['n17'],          x:820, y:160 },
    { id:'n16', label:'Final Debris',     type:'hostile',   modifierId:'debris_storm', edges:['n17'],          x:820, y:380 },
    { id:'n17', label:'Core Contract',    type:'standard',  modifierId:'standard',     edges:[],               x:860, y:270 },
  ],
};

// ── Contested node permanent rewards (B4) ─────────────────────────────────
export const CONTESTED_REWARDS = {
  'n08': { upgradeId: 'capture_net',  count: 1, label: 'Capture Net'  },
  'n12': { upgradeId: 'engine_boost', count: 1, label: 'Engine Boost' },
};

// ── Node lore (ENG-08) ────────────────────────────────────────────────────
// brief: corporate flavor text shown in contract/map UI
// hint:  subtextual text shown in muted color; null if no subtext
export const NODE_LORE = [
  { nodeId: 'n01', brief: 'Standard entry contract. Debris concentration nominal. VoidSweep Protocol 12-A in effect. Clear the field and report in.', hint: null },
  { nodeId: 'n02', brief: 'High-yield S-type formation. AstroFreight hold on this lane pending clearance. M-type traces logged — above your pay grade.', hint: null },
  { nodeId: 'n03', brief: 'Abnormal debris concentration for a sector this age. Three prior contractors declined contract renewal. Standard hazard pay applied.', hint: 'Three prior contractors declined renewal.' },
  { nodeId: 'n04', brief: 'Active debris storm. Helios flagged priority after relay disruption. Velocity elevated. Equipment damage not covered by base contract.', hint: null },
  { nodeId: 'n05', brief: 'NavSat relay maintenance perimeter. Routine clearance. Prior contractor flagged this zone PENDING RECLASSIFICATION.', hint: 'Prior contractor flag: PENDING RECLASSIFICATION.' },
  { nodeId: 'n06', brief: 'Unauthorized vessel activity confirmed. NavSat recommends immediate clearance. Someone is protecting this sector.', hint: null },
  { nodeId: 'n07', brief: 'Dense capture opportunity per Helios survey. High organic sample concentration. Net protocols fully authorized.', hint: null },
  { nodeId: 'n08', brief: 'Competing salvage claims active — VoidSweep contract supersedes. Industrial M-type concentration is irregular for this belt formation.', hint: 'Industrial M-type concentration irregular. Someone manufactured here.' },
  { nodeId: 'n09', brief: 'Standard clearance. NavSat routing hub. File all incident reports through internal channels only. External routing is suspended for this zone.', hint: 'External report routing suspended for this zone.' },
  { nodeId: 'n10', brief: 'High-velocity debris event in progress. Helios Mining reports significant equipment loss here. Document non-natural formations.', hint: 'Document non-natural formations.' },
  { nodeId: 'n11', brief: 'Rich mineral concentration. Kuiper Homesteaders previously held extraction rights on adjacent sectors. Zone reclassified after administrative review.', hint: 'Zone reclassified. Adjacent sectors were Kuiper-held.' },
  { nodeId: 'n12', brief: 'NavSat anomalous reading flagged — no geological explanation on file. Standard hostile clearance contract. Do not remove any artifacts.', hint: 'NavSat anomalous reading. No geological explanation on file.' },
  { nodeId: 'n13', brief: 'NavSat relay station clearance. Routine. Station uplink showing minor data corruption — IT ticket submitted.', hint: 'Relay station uplink: minor data corruption logged.' },
  { nodeId: 'n14', brief: 'High-threat sector. No prior contractor data — sealed under Directive 7-C. Administrative access granted. No external communication during operations.', hint: 'Sector sealed. Access granted under Directive 7-C.' },
  { nodeId: 'n15', brief: 'Final approach to primary contract zone. AstroFreight priority clearance. Sector survey data classified for operational security.', hint: 'Survey data classified.' },
  { nodeId: 'n16', brief: 'High-density storm approach. Debris velocity significantly above sector baseline. Origin inconsistent with modeled formation patterns.', hint: 'Debris origin inconsistent with natural formation.' },
  { nodeId: 'n17', brief: 'Primary contract zone. VoidSweep executive oversight active. Full clearance required. This is what you were hired for, CONTRACTOR-8.', hint: 'CONTRACTOR-8. They know your designation.' },
];

// ── Transmission log (ENG-07) ─────────────────────────────────────────────
// triggeredBy: { type: 'node_complete', nodeId } | { type: 'daily_start' }
// chronologicalIndex: order in the fabula (true story timeline)
export const TRANSMISSION_LOG = [
  {
    id: 'welcome_onboarding',
    sender: 'VoidSweep Inc. \u2014 Automated Systems',
    subject: 'CONTRACTOR-8 ONBOARDING COMPLETE',
    body: 'Welcome to VoidSweep Inc.\n\nYour contractor profile is active. Assigned sector: 7-Kappa debris remediation corridor.\n\nYour clearance level is C0. Performance review after first contract completion.\n\nAll field discoveries are property of VoidSweep Inc. per Clause 14-B.\n\nYour mess. Our laser. Their problem.\n\n\u2014 VoidSweep HQ',
    triggeredBy: { type: 'node_complete', nodeId: 'n01' },
    chronologicalIndex: 0,
  },
  {
    id: 'daily_compliance_sim',
    sender: 'VoidSweep Inc. \u2014 Compliance Division',
    subject: 'Daily Performance Simulation Notice',
    body: 'CONTRACTOR-8,\n\nToday\'s assignment has been designated a COMPLIANCE SIMULATION.\n\nPerformance metrics are being recorded for quality assurance purposes.\n\nAll anomalies are to be routed through internal channels only. External reporting is a breach of contract.\n\nVoidSweep values transparency, excellence, and appropriate handling of non-standard discoveries.\n\n\u2014 Compliance Division',
    triggeredBy: { type: 'daily_start' },
    chronologicalIndex: 1,
  },
  {
    id: 'helios_reclassification',
    sender: 'Helios Mining Co.',
    subject: 'Spectral Reclassification Notice \u2014 Directive 7-C',
    body: 'Per Directive 7-C, asteroid spectral classification in Sectors 4 through 7 has been updated.\n\nPrevious C-type designations in zones 4-7K are now reclassified as S-type, pending ongoing geological review.\n\nCredit yield rates adjusted accordingly. No contractor action required.\n\nThank you for your continued service.',
    triggeredBy: { type: 'node_complete', nodeId: 'n05' },
    chronologicalIndex: 2,
  },
  {
    id: 'navsat_relay_anomaly',
    sender: 'NavSat Authority \u2014 Technical Division',
    subject: 'Relay Node Status Update',
    body: 'Relay Node 41-C: OPERATIONAL.\n\nContractor clearance logged for maintenance perimeter.\n\n[INTERNAL NOTICE: This node has been flagged under Directive 7-C. NavSat Technical acknowledges the field discrepancy. Internal investigation ticket: OPEN \u2014 RESTRICTED]\n\nStandard operations continue.',
    triggeredBy: { type: 'node_complete', nodeId: 'n09' },
    chronologicalIndex: 3,
  },
  {
    id: 'voidsweep_exec_notice',
    sender: 'VoidSweep Inc. \u2014 Executive Division',
    subject: 'Contractor Performance Highlight',
    body: 'CONTRACTOR-8 \u2014 Your performance metrics are above baseline.\n\nSector 7-Kappa clearance is progressing on schedule.\n\nReminder: all discoveries made in the course of contracted work are property of VoidSweep Inc. per Clause 14-B.\n\nRoute all anomalous findings through internal channels. External reporting is a breach of contract.\n\nKeep up the good work.\n\n\u2014 Executive Division',
    triggeredBy: { type: 'node_complete', nodeId: 'n13' },
    chronologicalIndex: 4,
  },
  {
    id: 'kuiper_station_notice',
    sender: 'Kuiper Homesteaders Association',
    subject: 'Historical Notice: Sector 7-Kappa',
    body: 'For contractor records:\n\nVoss Station operated in the 7-Kappa corridor until seven years ago.\n\nRegistered population: 847 Kuiper homesteaders. Agricultural community with light manufacturing.\n\nStation was decommissioned following a debris impact event.\n\nKuiper Association has no further comment at this time.',
    triggeredBy: { type: 'node_complete', nodeId: 'n11' },
    chronologicalIndex: 5,
  },
  {
    id: 'c7_log_01',
    sender: 'RECOVERED SIGNAL \u2014 CONTRACTOR-7',
    subject: '[FRAGMENT] Sector Log \u2014 Day 1',
    body: 'Started the job today. Fields are dense but manageable.\n\nThe M-type concentration in this belt is unusual. Someone surveyed this area recently \u2014 the distribution is too deliberate to be natural.\n\nHQ says don\'t worry about it.\n\nI will not worry about it.',
    triggeredBy: { type: 'node_complete', nodeId: 'n02' },
    chronologicalIndex: 10,
  },
  {
    id: 'c7_log_02',
    sender: 'RECOVERED SIGNAL \u2014 CONTRACTOR-7',
    subject: '[FRAGMENT] Sector Log \u2014 Day 4',
    body: 'Three sectors cleared. The debris composition doesn\'t match any natural formation I\'ve documented.\n\nCrystal lattice structures in the C-type material. Someone was manufacturing here \u2014 or something was.\n\nI filed a query with Helios. They closed the ticket without response.\n\nHR said this is normal.',
    triggeredBy: { type: 'node_complete', nodeId: 'n03' },
    chronologicalIndex: 11,
  },
  {
    id: 'c7_log_03_corrupted',
    sender: '\u2588\u2588\u2588\u2588\u2588\u2588 SIGNAL \u2014 CONTRACTOR-7',
    subject: '[CORRUPTED] Sector Log \u2014 Day \u2588\u2588',
    body: 'THE CONTESTED WRECK IS NOT A WRECK.\n\n\u2588\u2588\u2588\u2588 found registration markings. VS-0\u2588\u2588 \u2014 VoidSweep serial number.\n\nThe debris field mass distribution is wrong. Too even. Too consistent for impact fragmentation.\n\nThis was a STATION.\n\nSomeone\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588',
    triggeredBy: { type: 'node_complete', nodeId: 'n08' },
    chronologicalIndex: 12,
  },
  {
    id: 'c7_log_04_technical',
    sender: 'RECOVERED SIGNAL \u2014 CONTRACTOR-7',
    subject: '[FRAGMENT] Technical Report Draft',
    body: 'Cross-referenced debris composition with VoidSweep equipment manifests (obtained via NavSat relay archive, restricted access).\n\nWarp drive energy signature detected in crystalline matrix. Mass consistent with a Sigma-class drive unit.\n\n"Threshold Event" notation found in NavSat archives, dated seven years prior. Sector: 7-Kappa.\n\nThis was not a debris impact.\n\nThis was a test.',
    triggeredBy: { type: 'node_complete', nodeId: 'n10' },
    chronologicalIndex: 13,
  },
  {
    id: 'archivist_contact_01',
    sender: '\u2588RCHIVIST',
    subject: 'YOU ARE NOT ALONE',
    body: 'CONTRACTOR-8.\n\nYou are not the first contractor assigned to Sector 7-Kappa.\n\nThe anomalous readings you have encountered are not equipment error.\n\nDo not file incident reports through VoidSweep channels. They are monitored and suppressed.\n\nI will contact you again when you reach the artifact.\n\n\u2014 \u2588',
    triggeredBy: { type: 'node_complete', nodeId: 'n12' },
    chronologicalIndex: 20,
  },
  {
    id: 'c7_final_log',
    sender: 'RECOVERED SIGNAL \u2014 CONTRACTOR-7',
    subject: '[FINAL] A Message for CONTRACTOR-8',
    body: 'If you are reading this, you are CONTRACTOR-8.\n\nI was CONTRACTOR-7.\n\nI found what happened to Voss Station. The Cascade Event.\n\nVoidSweep ran an unauthorized warp drive test in a populated sector. Sigma-class drive, experimental threshold. The field shattered.\n\n847 people.\n\nI filed the report. VoidSweep closed my file.\n\nYou are clearing the evidence.\n\nI don\'t know what you\'ll do with this. I couldn\'t decide either.\n\nBut I wanted someone to know.\n\n\u2014 CONTRACTOR-7',
    triggeredBy: { type: 'node_complete', nodeId: 'n17' },
    chronologicalIndex: 15,
  },
];

// ── Waystation items ───────────────────────────────────────────────────────
export const WAYSTATION_ITEMS = [
  { id: 'hull_repair',  label: 'Hull Repair',    cost: 80,  mechanical: 'Gain 1 extra life. Max 5.' },
  { id: 'nav_token',    label: 'Nav Token',       cost: 150, mechanical: '+1 Navigation Token for STP jumps.' },
  { id: 'fuel_chip',    label: 'Fuel Chip',       cost: 100, mechanical: '+1 Fuel Chip. Reserved for future use.' },
  { id: 'shield',       label: 'Shield Recharge', cost: 200, mechanical: 'Reinstates hull shield for next level.' },
  { id: 'net_ammo_kit', label: 'Net Resupply',    cost: 60,  mechanical: '+3 net ammo carried into next level.' },
];

// ── Drift Bazaar items (priced in Scrip) ───────────────────────────────────
export const DRIFT_BAZAAR_ITEMS = [
  { id: 'targeting_chip',  label: 'Targeting Chip',    cost: 4, mechanical: 'Fire 14% faster. Stack up to 4\u00d7.' },
  { id: 'hull_repair',     label: 'Black Market Patch', cost: 3, mechanical: 'Gain 1 extra life.' },
  { id: 'overcharge_core', label: 'Overcharge Core',    cost: 8, mechanical: 'Bullets deal 2 damage.' },
  { id: 'nav_token',       label: 'Nav Token',          cost: 5, mechanical: '+1 Navigation Token.' },
  { id: 'engine_boost',    label: 'Engine Boost',       cost: 6, mechanical: 'Increase top speed and acceleration.' },
];
