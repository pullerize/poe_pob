import { readFileSync, writeFileSync } from 'fs';

const tree = JSON.parse(readFileSync('./packages/client/src/data/pob-tree.json', 'utf-8'));

const ORBIT_RADII = tree.constants.orbitRadii;
const ORBIT_ANGLES = tree.constants.orbitAnglesByOrbit;

function getNodePosition(node) {
  // node.group is 1-based (from Lua), but groups array is 0-based with null at [0]
  const group = tree.groups[node.group - 1];
  if (!group) return null;

  const orbit = node.orbit;
  const orbitIndex = node.orbitIndex;
  const radius = ORBIT_RADII[orbit] || 0;

  if (radius === 0 || orbit === 0) {
    return { x: group.x, y: group.y };
  }

  const angles = ORBIT_ANGLES[orbit];
  if (!angles || orbitIndex >= angles.length) {
    return { x: group.x, y: group.y };
  }

  const angle = angles[orbitIndex];
  return {
    x: group.x + radius * Math.sin(angle),
    y: group.y - radius * Math.cos(angle),
  };
}

// Calculate bounds
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
const positions = {};

for (const [id, node] of Object.entries(tree.nodes)) {
  if (node.isMastery || node.isOnlyImage) continue;
  const pos = getNodePosition(node);
  if (!pos) continue;
  positions[id] = pos;
  if (pos.x < minX) minX = pos.x;
  if (pos.x > maxX) maxX = pos.x;
  if (pos.y < minY) minY = pos.y;
  if (pos.y > maxY) maxY = pos.y;
}

const width = maxX - minX;
const height = maxY - minY;
const padding = 500;
const svgWidth = 2000;
const svgHeight = 2000;
const scale = Math.min((svgWidth - padding * 2) / width, (svgHeight - padding * 2) / height);

function toSvgCoord(x, y) {
  return {
    x: (x - minX) * scale + padding,
    y: (y - minY) * scale + padding
  };
}

let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" style="background:#0a0c10">
`;

// Draw connections first (thin gray lines)
svg += `<g stroke="#3a3c44" stroke-width="1" fill="none">
`;
for (const [id, node] of Object.entries(tree.nodes)) {
  if (node.isMastery || node.isOnlyImage || !positions[id]) continue;
  const pos1 = toSvgCoord(positions[id].x, positions[id].y);

  for (const conn of (node.connections || [])) {
    const connId = String(conn.id);
    const connNode = tree.nodes[connId];
    if (!connNode || !positions[connId]) continue;
    if (node.ascendancyName !== connNode.ascendancyName) continue;
    if (connNode.isOnlyImage || connNode.isMastery) continue;

    const pos2 = toSvgCoord(positions[connId].x, positions[connId].y);
    svg += `  <line x1="${pos1.x.toFixed(1)}" y1="${pos1.y.toFixed(1)}" x2="${pos2.x.toFixed(1)}" y2="${pos2.y.toFixed(1)}"/>
`;
  }
}
svg += `</g>
`;

// Draw main tree nodes (small circles)
svg += `<g fill="#1a1c22" stroke="#3a3c44" stroke-width="0.5">
`;
for (const [id, node] of Object.entries(tree.nodes)) {
  if (node.isMastery || node.isOnlyImage || node.ascendancyName || node.classesStart || !positions[id]) continue;
  const pos = toSvgCoord(positions[id].x, positions[id].y);
  const r = node.isKeystone ? 4 : node.isNotable ? 3 : node.isJewelSocket ? 3 : 1.5;
  const fill = node.isKeystone ? '#5c4a2a' : node.isNotable ? '#4a4030' : '#1a1c22';
  svg += `  <circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="${r}" fill="${fill}"/>
`;
}
svg += `</g>
`;

// Draw class start nodes (red)
svg += `<g fill="#ff0000" stroke="#ffffff" stroke-width="1">
`;
for (const [id, node] of Object.entries(tree.nodes)) {
  if (!node.classesStart || !positions[id]) continue;
  const pos = toSvgCoord(positions[id].x, positions[id].y);
  svg += `  <circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="6"/>
`;
}
svg += `</g>
`;

// Draw ascendancy nodes (purple)
svg += `<g fill="#6a5acd" stroke="#9370db" stroke-width="0.5">
`;
for (const [id, node] of Object.entries(tree.nodes)) {
  if (!node.ascendancyName || node.isMastery || node.isOnlyImage || !positions[id]) continue;
  const pos = toSvgCoord(positions[id].x, positions[id].y);
  const r = node.isNotable ? 2.5 : 1.5;
  svg += `  <circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="${r}"/>
`;
}
svg += `</g>
`;

svg += `</svg>`;

writeFileSync('./packages/client/public/tree-debug.svg', svg);
console.log('Generated tree-debug.svg');
console.log('Bounds:', { minX: minX.toFixed(0), maxX: maxX.toFixed(0), minY: minY.toFixed(0), maxY: maxY.toFixed(0) });
console.log('Size:', { width: width.toFixed(0), height: height.toFixed(0) });
