/**
 * map.js — Contract zone navigation map screen.
 *
 * Legacy (FEATURE_NEW_MAP=false): Shows the fixed 17-node ZONE_GRAPH as an
 * interactive node map. Left/Right to cycle destinations, Enter to confirm.
 *
 * New (FEATURE_NEW_MAP=true): Full open-world 40-node grid with viewport
 * scrolling, fog of war, and bidirectional edge degradation display.
 *
 * Returns { selectedNodeId, selectedNode } on Enter, else null.
 */

import { ZONE_GRAPH, CONTRACT_MODIFIER_POOL, UI, NODE_LORE, FEATURE_NEW_MAP, GRID_COLS, GRID_ROWS, EDGE_DEGRADE_THRESHOLD } from '../constants.js';
import { wasPressed } from '../input.js';
import { overlay } from '../draw.js';

// ── Module state (legacy) ─────────────────────────────────────────────────
let _currentNodeId   = ZONE_GRAPH.startNode;
let _selectedEdgeIdx = 0;
let _completedNodes  = new Set();

// ── Module state (new map) ────────────────────────────────────────────────
let _viewport      = { colOffset: 0, rowOffset: 0 }; // logical grid origin for viewport
let _mapState      = null;   // { nodes, edges, startNodeId } from generateMap()
let _edgeStates    = null;   // Map<edgeKey, { passCount, degraded }>
let _fogOfWar      = null;   // Set<nodeId> — revealed nodes
let _clearedNodes  = null;   // Set<nodeId> — persistently cleared nodes (from localStorage)
let _newSelectedId = null;   // currently highlighted node in new-map mode

// Node type → mechanic description shown in the detail panel
const NODE_TYPE_MECHANICS = {
  quarantine:   'Timed. Clear before the clock expires or lose a life.',
  ghost_colony: 'Anomalous. Asteroids phase in and out of visibility.',
  derelict:     'Salvage site. Contains hulk structures — no splitting on destroy.',
  beacon:       'Signal node. Clear for Nav Tokens and expanded sensor range.',
  black_hole:   'STP jump point. Costs 3 Nav Tokens to activate.',
  black_market: 'Drift bazaar. Transactions in scrip, not credits.',
};

// Node type → display color
const TYPE_COLORS = {
  standard:    UI.ACCENT_BLUE,
  salvage:     UI.ACCENT_GREEN,
  hostile:     UI.ACCENT_RED,
  contested:   UI.ACCENT_GOLD,
  waystation:  '#a78bfa',
  derelict:    '#94a3b8',
  beacon:      '#67e8f9',
  quarantine:  '#86efac',
  ghost_colony:'#c4b5fd',
  black_hole:  '#f472b6',
  hq:          UI.ACCENT_BLUE,
  black_market:'#fb923c',
};

// ── Public API ────────────────────────────────────────────────────────────

/**
 * Initialize map state before showing the screen.
 * @param {{ currentNodeId: string, completedNodes: string[], mapState?: object, edgeStates?: Map, fogOfWar?: Set, clearedNodes?: Set }} opts
 */
export function resetMap({ currentNodeId, completedNodes, mapState, edgeStates, fogOfWar, clearedNodes }) {
  _currentNodeId   = currentNodeId;
  _selectedEdgeIdx = 0;
  _completedNodes  = new Set(completedNodes);

  // New-map state
  _mapState      = mapState      ?? null;
  _edgeStates    = edgeStates    ?? new Map();
  _fogOfWar      = fogOfWar      ?? new Set([currentNodeId]);
  _clearedNodes  = clearedNodes  ?? new Set();

  // Auto-centre viewport on current node in new-map mode
  if (FEATURE_NEW_MAP && _mapState) {
    const cur = _mapState.nodes.find(n => n.id === currentNodeId);
    if (cur) {
      _viewport.colOffset = Math.max(0, cur.x - 4);
      _viewport.rowOffset = Math.max(0, cur.y - 2);
    }
    _newSelectedId = null;
  }
}

/**
 * Update + draw the map screen.
 * @returns {{ selectedNodeId: string, selectedNode: object }|null}
 */
export function updateAndDrawMap(ctx, W, H, dt) {
  if (FEATURE_NEW_MAP && _mapState) {
    return _updateDrawNewMap(ctx, W, H, dt);
  }
  return _updateDrawLegacyMap(ctx, W, H, dt);
}

// ── Legacy map (17-node ZONE_GRAPH) ──────────────────────────────────────

function _updateDrawLegacyMap(ctx, W, H, dt) {
  const currentNode = ZONE_GRAPH.nodes.find(n => n.id === _currentNodeId);
  const edges = currentNode?.edges ?? [];

  // ── Input ──────────────────────────────────────────────────────────────
  if (edges.length > 0) {
    if (wasPressed('ArrowLeft')) {
      _selectedEdgeIdx = (_selectedEdgeIdx - 1 + edges.length) % edges.length;
    }
    if (wasPressed('ArrowRight')) {
      _selectedEdgeIdx = (_selectedEdgeIdx + 1) % edges.length;
    }
    if (wasPressed('Enter') || wasPressed(' ')) {
      const selectedId   = edges[_selectedEdgeIdx];
      const selectedNode = ZONE_GRAPH.nodes.find(n => n.id === selectedId);
      return { selectedNodeId: selectedId, selectedNode };
    }
  }

  // ── Draw ───────────────────────────────────────────────────────────────
  ctx.save();
  overlay(ctx, W, H, 0.92);

  // Header
  ctx.font         = `${UI.FONT_LG} "Press Start 2P", monospace`;
  ctx.fillStyle    = UI.ACCENT_BLUE;
  ctx.shadowColor  = UI.ACCENT_BLUE;
  ctx.shadowBlur   = 12;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NAVIGATE CONTRACT ZONE', W / 2, 36);
  ctx.shadowBlur   = 0;

  // ── Map canvas region ─────────────────────────────────────────────────
  const mapPad = 60;
  const mapX   = mapPad;
  const mapY   = 70;
  const mapW   = W - mapPad * 2;
  const mapH   = H - 210;
  const scaleX = mapW / 860;
  const scaleY = mapH / 540;

  function nodePos(node) {
    return {
      x: mapX + node.x * scaleX,
      y: mapY + node.y * scaleY,
    };
  }

  const NODE_R = 14;
  const selectedDestId = edges[_selectedEdgeIdx] ?? null;

  // Draw edges
  ZONE_GRAPH.nodes.forEach(node => {
    const from = nodePos(node);
    node.edges.forEach(toId => {
      const toNode = ZONE_GRAPH.nodes.find(n => n.id === toId);
      if (!toNode) return;
      const to = nodePos(toNode);

      const isSelectedEdge = node.id === _currentNodeId && toId === selectedDestId;
      const destColor = TYPE_COLORS[toNode.type] ?? UI.TEXT_MUTED;

      ctx.save();
      ctx.strokeStyle = isSelectedEdge ? destColor : UI.TEXT_DISABLED;
      ctx.lineWidth   = isSelectedEdge ? 2 : 1;
      ctx.globalAlpha = isSelectedEdge ? 0.9 : 0.3;
      ctx.setLineDash(isSelectedEdge ? [] : [3, 5]);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrowhead
      const angle    = Math.atan2(to.y - from.y, to.x - from.x);
      const arrowLen = 8;
      const ax = to.x - Math.cos(angle) * (NODE_R + 2);
      const ay = to.y - Math.sin(angle) * (NODE_R + 2);
      ctx.strokeStyle = isSelectedEdge ? destColor : UI.TEXT_DISABLED;
      ctx.globalAlpha = isSelectedEdge ? 0.9 : 0.3;
      ctx.lineWidth   = isSelectedEdge ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(ax - Math.cos(angle - 0.4) * arrowLen, ay - Math.sin(angle - 0.4) * arrowLen);
      ctx.lineTo(ax, ay);
      ctx.lineTo(ax - Math.cos(angle + 0.4) * arrowLen, ay - Math.sin(angle + 0.4) * arrowLen);
      ctx.stroke();
      ctx.restore();
    });
  });

  // Draw nodes
  ZONE_GRAPH.nodes.forEach(node => {
    const pos          = nodePos(node);
    const isCompleted  = _completedNodes.has(node.id);
    const isCurrent    = node.id === _currentNodeId;
    const isSelectedDest = node.id === selectedDestId;
    const isReachable  = edges.includes(node.id);
    const typeColor    = TYPE_COLORS[node.type] ?? UI.TEXT_MUTED;

    ctx.save();
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, NODE_R, 0, Math.PI * 2);

    if (isCompleted) {
      ctx.fillStyle   = 'rgba(104,211,145,0.2)';
      ctx.strokeStyle = UI.ACCENT_GREEN;
      ctx.globalAlpha = 0.6;
    } else if (isCurrent) {
      ctx.fillStyle   = 'rgba(126,184,247,0.15)';
      ctx.strokeStyle = UI.ACCENT_BLUE;
      ctx.shadowColor = UI.ACCENT_BLUE;
      ctx.shadowBlur  = 10;
    } else if (isSelectedDest) {
      ctx.fillStyle   = `rgba(${_hexToRgb(typeColor)},0.2)`;
      ctx.strokeStyle = typeColor;
      ctx.shadowColor = typeColor;
      ctx.shadowBlur  = 8;
    } else if (isReachable) {
      ctx.fillStyle   = 'rgba(10,15,30,0.6)';
      ctx.strokeStyle = typeColor;
    } else {
      ctx.fillStyle   = 'rgba(10,15,30,0.8)';
      ctx.strokeStyle = UI.TEXT_DISABLED;
      ctx.globalAlpha = 0.5;
    }

    ctx.lineWidth = isCurrent || isSelectedDest ? 2 : 1;
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Glyph
    ctx.font         = '10px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    if (isCompleted) {
      ctx.fillStyle = UI.ACCENT_GREEN;
      ctx.fillText('\u2713', pos.x, pos.y);
    } else if (isCurrent) {
      ctx.fillStyle = UI.ACCENT_BLUE;
      ctx.fillText('\u25b2', pos.x, pos.y);
    } else {
      ctx.fillStyle = isReachable ? typeColor : UI.TEXT_DISABLED;
      ctx.font      = '7px monospace';
      ctx.fillText(node.type[0].toUpperCase(), pos.x, pos.y);
    }

    // Label
    ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
    ctx.fillStyle = isCurrent ? UI.ACCENT_BLUE : (isCompleted ? UI.ACCENT_GREEN : (isReachable ? UI.TEXT_SECONDARY : UI.TEXT_DISABLED));
    ctx.globalAlpha = isCompleted || isCurrent || isReachable ? 1 : 0.4;
    ctx.fillText(node.label, pos.x, pos.y + NODE_R + 9);

    ctx.restore();
  });

  // ── Detail panel ──────────────────────────────────────────────────────
  const destNode = selectedDestId ? ZONE_GRAPH.nodes.find(n => n.id === selectedDestId) : null;
  if (destNode) {
    _drawDetailPanel(ctx, W, H, destNode);
  }

  // Footer
  ctx.font         = `${UI.FONT_SM} "Press Start 2P", monospace`;
  ctx.fillStyle    = UI.TEXT_DISABLED;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('\u2190 \u2192  SELECT NODE    ENTER CONFIRM', W / 2, H - 12);

  ctx.restore();
  return null;
}

// ── New open-world map (FEATURE_NEW_MAP) ─────────────────────────────────

const VIEWPORT_COLS = 8;
const VIEWPORT_ROWS = 4;

function _updateDrawNewMap(ctx, W, H, dt) {
  const nodes    = _mapState.nodes;
  const edgeMap  = _mapState.edges;

  const mapAreaX = 40;
  const mapAreaY = 60;
  const mapAreaW = W - 80;
  const mapAreaH = H - 200;
  const cellW    = mapAreaW / VIEWPORT_COLS;
  const cellH    = mapAreaH / VIEWPORT_ROWS;

  // ── Input ──────────────────────────────────────────────────────────────
  // WASD pans viewport
  if (wasPressed('w') || wasPressed('W')) _viewport.rowOffset = Math.max(0, _viewport.rowOffset - 1);
  if (wasPressed('s') || wasPressed('S')) _viewport.rowOffset = Math.min(GRID_ROWS - VIEWPORT_ROWS, _viewport.rowOffset + 1);
  if (wasPressed('a') || wasPressed('A')) _viewport.colOffset = Math.max(0, _viewport.colOffset - 1);
  if (wasPressed('d') || wasPressed('D')) _viewport.colOffset = Math.min(GRID_COLS - VIEWPORT_COLS, _viewport.colOffset + 1);

  // Arrow keys cycle through reachable nodes from current position
  const curNode   = nodes.find(n => n.id === _currentNodeId);
  const reachable = (curNode?.edges ?? []).filter(eid => !_isEdgeBlocked(eid));

  if (reachable.length > 0) {
    const selIdx = _newSelectedId ? reachable.indexOf(_newSelectedId) : 0;
    const curIdx = selIdx < 0 ? 0 : selIdx;

    if (wasPressed('ArrowRight') || wasPressed('ArrowDown')) {
      _newSelectedId = reachable[(curIdx + 1) % reachable.length];
    }
    if (wasPressed('ArrowLeft') || wasPressed('ArrowUp')) {
      _newSelectedId = reachable[(curIdx - 1 + reachable.length) % reachable.length];
    }
    if (!_newSelectedId) _newSelectedId = reachable[0];

    if (wasPressed('Enter') || wasPressed(' ')) {
      const selectedNode = nodes.find(n => n.id === _newSelectedId);
      return { selectedNodeId: _newSelectedId, selectedNode };
    }
  }

  // ── Draw ───────────────────────────────────────────────────────────────
  ctx.save();
  overlay(ctx, W, H, 0.92);

  // Header
  ctx.font         = `${UI.FONT_LG} "Press Start 2P", monospace`;
  ctx.fillStyle    = UI.ACCENT_BLUE;
  ctx.shadowColor  = UI.ACCENT_BLUE;
  ctx.shadowBlur   = 12;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SECTOR MAP', W / 2, 36);
  ctx.shadowBlur   = 0;

  const nodePixel = (node) => ({
    x: mapAreaX + (node.x - _viewport.colOffset) * cellW + cellW / 2,
    y: mapAreaY + (node.y - _viewport.rowOffset) * cellH + cellH / 2,
  });

  const inViewport = (node) =>
    node.x >= _viewport.colOffset && node.x < _viewport.colOffset + VIEWPORT_COLS &&
    node.y >= _viewport.rowOffset && node.y < _viewport.rowOffset + VIEWPORT_ROWS;

  // Draw edges
  edgeMap.forEach((edge, key) => {
    const na = nodes.find(n => n.id === edge.a);
    const nb = nodes.find(n => n.id === edge.b);
    if (!na || !nb) return;
    if (!inViewport(na) && !inViewport(nb)) return;
    // C3: Don't draw edges to/from fogged nodes
    if (!_fogOfWar.has(na.id) || !_fogOfWar.has(nb.id)) return;

    const pa = nodePixel(na);
    const pb = nodePixel(nb);
    const isDegraded  = edge.degraded;
    const edgeState   = _edgeStates?.get(key);
    const passCount   = edgeState?.passCount ?? 0;
    const nearWarning = !isDegraded && passCount >= EDGE_DEGRADE_THRESHOLD - 1 && EDGE_DEGRADE_THRESHOLD > 1;

    ctx.save();
    if (isDegraded) {
      ctx.strokeStyle = UI.ACCENT_AMBER;
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha = 0.7;
      ctx.lineWidth   = 1.5;
    } else if (nearWarning) {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 300);
      ctx.strokeStyle = UI.ACCENT_AMBER;
      ctx.globalAlpha = 0.25 + 0.45 * pulse;
      ctx.lineWidth   = 1.5;
    } else {
      const degradeProgress = EDGE_DEGRADE_THRESHOLD > 0 ? passCount / EDGE_DEGRADE_THRESHOLD : 0;
      ctx.strokeStyle = UI.TEXT_DISABLED;
      ctx.globalAlpha = 0.4 - 0.2 * degradeProgress;
      ctx.lineWidth   = 1;
    }
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Blocked (degraded) marker
    if (isDegraded) {
      const mx = (pa.x + pb.x) / 2;
      const my = (pa.y + pb.y) / 2;
      ctx.font         = '10px monospace';
      ctx.fillStyle    = UI.ACCENT_RED;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha  = 1;
      ctx.fillText('\u26d4', mx, my);
    }
    ctx.restore();
  });

  // Draw nodes
  const NODE_R = 13;
  nodes.forEach(node => {
    if (!inViewport(node)) return;

    const pos          = nodePixel(node);
    const isRevealed   = _fogOfWar.has(node.id);
    const isCompleted  = _completedNodes.has(node.id);
    const isCurrent    = node.id === _currentNodeId;
    const isSelected   = node.id === _newSelectedId;
    const isReachable  = (curNode?.edges ?? []).includes(node.id);
    const typeColor    = TYPE_COLORS[node.type] ?? UI.TEXT_MUTED;

    ctx.save();

    if (!isRevealed) {
      // C3: Fog-covered node — dim square with ? label
      const sqHalf = NODE_R;
      ctx.globalAlpha  = 0.25;
      ctx.fillStyle    = 'rgba(5,8,16,0.9)';
      ctx.strokeStyle  = UI.TEXT_DISABLED;
      ctx.lineWidth    = 1;
      ctx.fillRect(pos.x - sqHalf, pos.y - sqHalf, sqHalf * 2, sqHalf * 2);
      ctx.strokeRect(pos.x - sqHalf, pos.y - sqHalf, sqHalf * 2, sqHalf * 2);
      ctx.font         = '9px monospace';
      ctx.fillStyle    = UI.TEXT_DISABLED;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha  = 0.4;
      ctx.fillText('?', pos.x, pos.y);
      ctx.restore();
      return; // skip the rest of normal node drawing
    }

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, NODE_R, 0, Math.PI * 2);

    if (isCompleted) {
      ctx.fillStyle   = 'rgba(104,211,145,0.15)';
      ctx.strokeStyle = UI.ACCENT_GREEN;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth   = 1;
    } else if (isCurrent) {
      ctx.fillStyle   = 'rgba(126,184,247,0.2)';
      ctx.strokeStyle = UI.ACCENT_BLUE;
      ctx.shadowColor = UI.ACCENT_BLUE;
      ctx.shadowBlur  = 12;
      ctx.lineWidth   = 2;
    } else if (isSelected) {
      ctx.fillStyle   = `rgba(${_hexToRgb(typeColor)},0.2)`;
      ctx.strokeStyle = typeColor;
      ctx.shadowColor = typeColor;
      ctx.shadowBlur  = 8;
      ctx.lineWidth   = 2;
    } else if (isReachable) {
      ctx.fillStyle   = 'rgba(10,15,30,0.7)';
      ctx.strokeStyle = typeColor;
      ctx.lineWidth   = 1;
    } else {
      ctx.fillStyle   = 'rgba(5,8,16,0.8)';
      ctx.strokeStyle = UI.TEXT_DISABLED;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth   = 1;
    }

    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Glyph (node is revealed — fogged nodes are handled above with early return)
    ctx.font         = '9px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    if (isCompleted) {
      ctx.fillStyle = UI.ACCENT_GREEN;
      ctx.fillText('\u2713', pos.x, pos.y);
    } else if (isCurrent) {
      ctx.fillStyle = UI.ACCENT_BLUE;
      ctx.fillText('\u25b2', pos.x, pos.y);
    } else {
      ctx.fillStyle = isReachable ? typeColor : UI.TEXT_DISABLED;
      ctx.fillText(node.type[0].toUpperCase(), pos.x, pos.y);
    }

    // C3: Persistent cleared-node dot — small filled circle in top-right corner
    if (_clearedNodes && _clearedNodes.has(node.id) && !isCompleted) {
      ctx.beginPath();
      ctx.arc(pos.x + NODE_R - 4, pos.y - NODE_R + 4, 3, 0, Math.PI * 2);
      ctx.fillStyle    = UI.ACCENT_GREEN;
      ctx.globalAlpha  = 0.85;
      ctx.shadowColor  = UI.ACCENT_GREEN;
      ctx.shadowBlur   = 4;
      ctx.fill();
      ctx.shadowBlur   = 0;
    }

    // Label (only for visible, notable nodes)
    if (isCurrent || isSelected || isReachable || isCompleted) {
      ctx.font         = `${UI.FONT_XS} "Press Start 2P", monospace`;
      ctx.fillStyle    = isCurrent ? UI.ACCENT_BLUE : (isCompleted ? UI.ACCENT_GREEN : UI.TEXT_MUTED);
      ctx.globalAlpha  = 0.9;
      ctx.fillText(node.label, pos.x, pos.y + NODE_R + 8);
    }

    ctx.restore();
  });

  // Detail panel for selected destination
  const selNode = _newSelectedId ? nodes.find(n => n.id === _newSelectedId) : null;
  if (selNode && _fogOfWar.has(selNode.id)) {
    _drawDetailPanel(ctx, W, H, selNode);
  }

  // Viewport + footer controls
  ctx.font         = `${UI.FONT_SM} "Press Start 2P", monospace`;
  ctx.fillStyle    = UI.TEXT_DISABLED;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('WASD PAN   \u2190\u2192 SELECT   ENTER CONFIRM', W / 2, H - 12);

  ctx.restore();
  return null;
}

function _isEdgeBlocked(destNodeId) {
  if (!_edgeStates) return false;
  for (const [key, edge] of _edgeStates) {
    if ((edge.a === _currentNodeId && edge.b === destNodeId) ||
        (edge.b === _currentNodeId && edge.a === destNodeId)) {
      return edge.degraded;
    }
  }
  return false;
}

// ── Shared detail panel ───────────────────────────────────────────────────

function _drawDetailPanel(ctx, W, H, destNode) {
  const nodeLore  = NODE_LORE.find(l => l.nodeId === destNode.id);
  const modifier  = CONTRACT_MODIFIER_POOL.find(m => m.id === destNode.modifierId);
  const typeColor = TYPE_COLORS[destNode.type] ?? UI.TEXT_MUTED;

  // Dynamic panel height based on content
  const hasLore     = !!(nodeLore?.brief);
  const hasHint     = !!(nodeLore?.hint);
  const hasMechanic = !!(NODE_TYPE_MECHANICS[destNode.type]);
  const panelH      = 80 + (hasMechanic ? 20 : 0) + (hasLore ? 24 : 0) + (hasHint ? 16 : 0);
  const panelW   = 440;
  const panelX   = (W - panelW) / 2;
  const panelY   = H - panelH - 38;

  ctx.save();
  ctx.fillStyle   = 'rgba(10,15,30,0.94)';
  ctx.strokeStyle = typeColor;
  ctx.lineWidth   = 1.5;
  ctx.beginPath();
  ctx.rect(panelX, panelY, panelW, panelH);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  let py = panelY + 14;

  // Type badge
  ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
  ctx.fillStyle = typeColor;
  ctx.fillText(destNode.type.toUpperCase(), panelX + panelW / 2, py);
  py += 16;

  // Node name
  ctx.font      = `${UI.FONT_SM} "Press Start 2P", monospace`;
  ctx.fillStyle = UI.TEXT_PRIMARY;
  ctx.fillText(destNode.label, panelX + panelW / 2, py);
  py += 14;

  // Node mechanic description (for special node types)
  if (hasMechanic) {
    const mechanic = NODE_TYPE_MECHANICS[destNode.type];
    ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
    ctx.fillStyle = typeColor;
    ctx.fillText(
      mechanic.length > 68 ? mechanic.slice(0, 66) + '\u2026' : mechanic,
      panelX + panelW / 2, py
    );
    py += 18;
  }

  // Modifier desc
  if (modifier) {
    ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
    ctx.fillStyle = modifier.color;
    ctx.fillText(`${modifier.icon}  ${modifier.desc}`, panelX + panelW / 2, py);
    py += 14;
  }

  // Node lore brief
  if (hasLore) {
    ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
    ctx.fillStyle = UI.TEXT_MUTED;
    // Truncate to fit panel width
    const brief = nodeLore.brief.length > 70
      ? nodeLore.brief.slice(0, 68) + '\u2026'
      : nodeLore.brief;
    ctx.fillText(brief, panelX + panelW / 2, py);
    py += 14;
  }

  // Narrative hint (subtle)
  if (hasHint) {
    ctx.font      = `${UI.FONT_XS} "Press Start 2P", monospace`;
    ctx.fillStyle = UI.TEXT_DISABLED;
    ctx.globalAlpha = 0.7;
    ctx.fillText(`\u25b8 ${nodeLore.hint}`, panelX + panelW / 2, py);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

// ── Helpers ───────────────────────────────────────────────────────────────

function _hexToRgb(hex) {
  if (!hex || !hex.startsWith('#')) return '126,184,247';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}
