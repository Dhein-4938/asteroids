/**
 * mapgen.js — procedural open-world map generator.
 *
 * Generates a ~40-node grid map on a GRID_COLS × GRID_ROWS logical grid.
 * Each cell is addressed by (col, row). Nodes exist at a sparse subset of cells.
 *
 * Uses a local mulberry32 PRNG seeded from the provided seed value, keeping
 * mapgen fully deterministic and independent of the global rng() state.
 *
 * Usage:
 *   const map = generateMap(seed);
 *   // map.nodes   — array of node objects
 *   // map.edges   — Map<edgeKey, EdgeObject>
 *   // map.startNodeId
 *   // map.seed
 *
 * No canvas or DOM dependencies — testable in browser console:
 *   import { generateMap } from './mapgen.js';
 *   console.log(generateMap(12345));
 */

import { GRID_COLS, GRID_ROWS, EDGE_DEGRADE_THRESHOLD } from './constants.js';

// ── Local PRNG (independent from game rng.js state) ───────────────────────

function _mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Node type distribution ────────────────────────────────────────────────

const NODE_TYPE_WEIGHTS = {
  standard:  30,
  salvage:   18,
  hostile:   18,
  contested: 10,
  waystation: 6,
  derelict:   6,
  beacon:     4,
  quarantine: 4,
  ghost_colony: 4,
};

const TYPE_MODIFIER_MAP = {
  standard:    'standard',
  salvage:     'rich_vein',
  hostile:     'hostile_zone',
  contested:   'dense_field',
  waystation:  'standard',
  derelict:    'debris_storm',
  beacon:      'beacon_wave',
  quarantine:  'hostile_zone',
  ghost_colony:'hostile_zone',
  black_hole:  'standard',
  hq:          'standard',
  hq_waypoint: 'standard',
  black_market:'hostile_zone',
};

// ── Helpers ───────────────────────────────────────────────────────────────

function _edgeKey(a, b) {
  return [a, b].sort().join(':');
}

function _makeEdge(a, b) {
  return { a, b, passCount: 0, degraded: false, lastCleared: null };
}

function _nodeId(col, row) {
  return `n_${col}_${row}`;
}

function _pickWeighted(r, weights) {
  const keys = Object.keys(weights);
  const total = keys.reduce((s, k) => s + weights[k], 0);
  let pick = r() * total;
  for (const k of keys) {
    pick -= weights[k];
    if (pick <= 0) return k;
  }
  return keys[keys.length - 1];
}

function _labelNode(node) {
  const labels = {
    standard:    'Debris Field',
    salvage:     'Salvage Zone',
    hostile:     'Hostile Sector',
    contested:   'Contested Wreck',
    waystation:  'Waystation',
    derelict:    'Derelict Site',
    beacon:      'Nav Beacon',
    quarantine:  'Quarantine Zone',
    ghost_colony:'Ghost Colony',
    black_hole:  'Spatial Threshold',
    hq:          'VoidSweep HQ',
    hq_waypoint: 'VoidSweep Waypoint',
    black_market:'Drift Bazaar',
  };
  return `${labels[node.type] ?? node.type} ${node.x}-${node.y}`;
}

// ── Main generator ────────────────────────────────────────────────────────

/**
 * Generate a new map deterministically from the given seed.
 * @param {number} seed
 * @returns {{ nodes: object[], edges: Map<string, object>, startNodeId: string, seed: number }}
 */
export function generateMap(seed) {
  const r = _mulberry32(seed);
  const nodes = [];
  const edges = new Map();

  // ── Step 1: Place ~40 nodes on the grid ────────────────────────────────
  // Each column gets 3–5 nodes; column 0 always gets at least 1 for start
  const placed = new Set(); // 'col,row' strings

  for (let col = 0; col < GRID_COLS; col++) {
    const count = 3 + Math.floor(r() * 2); // 3 or 4 nodes per column
    const usedRows = new Set();

    for (let attempt = 0; attempt < count * 3 && usedRows.size < count; attempt++) {
      const row = Math.floor(r() * GRID_ROWS);
      if (!usedRows.has(row)) {
        usedRows.add(row);
        const key = `${col},${row}`;
        if (!placed.has(key)) {
          placed.add(key);
          nodes.push({
            id:         _nodeId(col, row),
            x:          col,
            y:          row,
            type:       'standard',
            modifierId: 'standard',
            label:      '',
            edges:      [],
            isTerminal: false,
            lore:       null,
          });
        }
      }
    }
  }

  // ── Step 2: Assign node types ───────────────────────────────────────────
  nodes.forEach(node => {
    node.type = _pickWeighted(r, NODE_TYPE_WEIGHTS);
  });

  // ── Step 3: Connect edges ───────────────────────────────────────────────
  const nodeMap = new Map(nodes.map(n => [`${n.x},${n.y}`, n]));

  const ORTHO_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAG_DIRS  = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

  nodes.forEach(node => {
    const dirsToTry = [
      ...ORTHO_DIRS,
      ...DIAG_DIRS.filter(() => r() < 0.3),
    ];

    dirsToTry.forEach(([dx, dy]) => {
      const nx = node.x + dx;
      const ny = node.y + dy;
      if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) return;

      const neighbor = nodeMap.get(`${nx},${ny}`);
      if (!neighbor) return;

      const key = _edgeKey(node.id, neighbor.id);
      if (!edges.has(key)) {
        edges.set(key, _makeEdge(node.id, neighbor.id));
      }
      if (!node.edges.includes(neighbor.id))     node.edges.push(neighbor.id);
      if (!neighbor.edges.includes(node.id)) neighbor.edges.push(node.id);
    });
  });

  // ── Step 4: Guarantee full connectivity via flood fill ─────────────────
  const visited = new Set();
  const queue   = [nodes[0].id];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (visited.has(cur)) continue;
    visited.add(cur);
    const node = nodes.find(n => n.id === cur);
    (node?.edges ?? []).forEach(eid => { if (!visited.has(eid)) queue.push(eid); });
  }

  // Connect any unreachable node to its nearest reachable neighbour
  nodes.forEach(node => {
    if (visited.has(node.id)) return;

    let nearest = null, minDist = Infinity;
    visited.forEach(vid => {
      const vn = nodes.find(n => n.id === vid);
      if (!vn) return;
      const d = Math.abs(vn.x - node.x) + Math.abs(vn.y - node.y);
      if (d < minDist) { minDist = d; nearest = vn; }
    });

    if (nearest) {
      const key = _edgeKey(node.id, nearest.id);
      if (!edges.has(key)) edges.set(key, _makeEdge(node.id, nearest.id));
      if (!node.edges.includes(nearest.id))     node.edges.push(nearest.id);
      if (!nearest.edges.includes(node.id)) nearest.edges.push(node.id);
      visited.add(node.id);
    }
  });

  // ── Step 5: Place special nodes ────────────────────────────────────────
  // Restrict special placement to mid-sector columns (avoid col 0 and last col)
  const midNodes = nodes.filter(n => n.x > 1 && n.x < GRID_COLS - 2);

  const _pickUnused = (pool, exclude) => {
    const candidates = pool.filter(n => !exclude.has(n.id));
    if (candidates.length === 0) return null;
    return candidates[Math.floor(r() * candidates.length)];
  };

  const specialUsed = new Set();
  const bh = _pickUnused(midNodes, specialUsed);
  if (bh) { bh.type = 'black_hole'; specialUsed.add(bh.id); }
  const hq = _pickUnused(midNodes, specialUsed);
  if (hq) { hq.type = 'hq_waypoint'; specialUsed.add(hq.id); }
  const bm = _pickUnused(midNodes, specialUsed);
  if (bm) { bm.type = 'black_market'; specialUsed.add(bm.id); }

  // ── Step 6: Start and terminal nodes ───────────────────────────────────
  const col0Nodes = nodes.filter(n => n.x === 0);
  const startNode = col0Nodes[Math.floor(r() * col0Nodes.length)] ?? nodes[0];
  startNode.type  = 'hq'; // Player starts at HQ

  const lastCol = GRID_COLS - 1;
  const terminalNodes = nodes.filter(n => n.x === lastCol);
  terminalNodes.slice(0, Math.min(3, terminalNodes.length)).forEach(n => {
    n.isTerminal = true;
  });

  // ── Step 7: Assign modifiers and labels ────────────────────────────────
  nodes.forEach(node => {
    node.modifierId = TYPE_MODIFIER_MAP[node.type] ?? 'standard';
    node.label      = _labelNode(node);
  });

  return { nodes, edges, startNodeId: startNode.id, seed };
}
