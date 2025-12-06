import { readFileSync } from 'fs';

const tree = JSON.parse(readFileSync('./packages/client/src/data/pob-tree.json', 'utf-8'));

const ORBIT_RADII = tree.constants.orbitRadii;
const ORBIT_ANGLES = tree.constants.orbitAnglesByOrbit;

function getNodePosition(node) {
  const group = tree.groups[node.group];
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

// Check some nodes
console.log('Checking positions for some sample nodes:');
let count = 0;
for (const [id, node] of Object.entries(tree.nodes)) {
  if (node.ascendancyName || node.isMastery || count >= 10) continue;

  const pos = getNodePosition(node);
  if (!pos) continue;

  const group = tree.groups[node.group];
  console.log(`Node ${id} (${node.name}):`);
  console.log(`  group: ${node.group}, orbit: ${node.orbit}, orbitIndex: ${node.orbitIndex}`);
  console.log(`  group pos: x=${group.x}, y=${group.y}`);
  console.log(`  calculated: x=${pos.x.toFixed(2)}, y=${pos.y.toFixed(2)}`);

  count++;
}

// Check bounds
console.log('\nBounds check:');
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
for (const [id, node] of Object.entries(tree.nodes)) {
  if (node.ascendancyName || node.isMastery || node.isOnlyImage) continue;

  const pos = getNodePosition(node);
  if (!pos) continue;

  if (pos.x < minX) minX = pos.x;
  if (pos.x > maxX) maxX = pos.x;
  if (pos.y < minY) minY = pos.y;
  if (pos.y > maxY) maxY = pos.y;
}
console.log(`X range: ${minX.toFixed(0)} to ${maxX.toFixed(0)} (width: ${(maxX - minX).toFixed(0)})`);
console.log(`Y range: ${minY.toFixed(0)} to ${maxY.toFixed(0)} (height: ${(maxY - minY).toFixed(0)})`);

// Check class start node positions
console.log('\nClass start positions:');
for (const [id, node] of Object.entries(tree.nodes)) {
  if (!node.classesStart) continue;
  const pos = getNodePosition(node);
  console.log(`${node.classesStart.join('/')}: x=${pos?.x.toFixed(0)}, y=${pos?.y.toFixed(0)}`);
}
