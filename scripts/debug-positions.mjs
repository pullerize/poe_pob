import { readFileSync } from 'fs';

const tree = JSON.parse(readFileSync('./packages/client/src/data/pob-tree.json', 'utf-8'));

const ORBIT_RADII = tree.constants.orbitRadii;
const ORBIT_ANGLES = tree.constants.orbitAnglesByOrbit;

// Count node types
let mainTreeNodes = 0;
let ascendancyNodes = 0;
let masteryNodes = 0;
let onlyImageNodes = 0;
let classStartNodes = 0;
let noGroupNodes = 0;

for (const [id, node] of Object.entries(tree.nodes)) {
  if (!tree.groups[node.group]) {
    noGroupNodes++;
    continue;
  }
  if (node.isMastery) masteryNodes++;
  else if (node.isOnlyImage) onlyImageNodes++;
  else if (node.classesStart) classStartNodes++;
  else if (node.ascendancyName) ascendancyNodes++;
  else mainTreeNodes++;
}

console.log('Node counts:');
console.log('  Main tree nodes:', mainTreeNodes);
console.log('  Ascendancy nodes:', ascendancyNodes);
console.log('  Class start nodes:', classStartNodes);
console.log('  Mastery nodes:', masteryNodes);
console.log('  OnlyImage nodes:', onlyImageNodes);
console.log('  No group:', noGroupNodes);
console.log('  TOTAL:', mainTreeNodes + ascendancyNodes + classStartNodes + masteryNodes + onlyImageNodes + noGroupNodes);

// Verify bounds with correct positioning
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
let validPositions = 0;

for (const [id, node] of Object.entries(tree.nodes)) {
  const group = tree.groups[node.group];
  if (!group) continue;
  if (node.isMastery || node.isOnlyImage) continue;

  const orbit = node.orbit;
  const orbitIndex = node.orbitIndex;
  const radius = ORBIT_RADII[orbit] || 0;

  let x, y;
  if (radius === 0 || orbit === 0) {
    x = group.x;
    y = group.y;
  } else {
    const angles = ORBIT_ANGLES[orbit];
    if (!angles || orbitIndex >= angles.length) {
      x = group.x;
      y = group.y;
    } else {
      const angle = angles[orbitIndex];
      x = group.x + radius * Math.sin(angle);
      y = group.y - radius * Math.cos(angle);
    }
  }

  if (x < minX) minX = x;
  if (x > maxX) maxX = x;
  if (y < minY) minY = y;
  if (y > maxY) maxY = y;
  validPositions++;
}

console.log('\nBounds (valid positioned nodes:', validPositions, '):');
console.log('  X:', minX.toFixed(0), 'to', maxX.toFixed(0), '(width:', (maxX - minX).toFixed(0), ')');
console.log('  Y:', minY.toFixed(0), 'to', maxY.toFixed(0), '(height:', (maxY - minY).toFixed(0), ')');
console.log('  Center approx:', ((minX + maxX) / 2).toFixed(0), ',', ((minY + maxY) / 2).toFixed(0));

// Print some sample positions to verify
console.log('\n--- Sample positions ---');
const sampleIds = ['44683', '47175', '50459', '50986']; // Class starts
for (const id of sampleIds) {
  const node = tree.nodes[id];
  if (!node) continue;
  const group = tree.groups[node.group];
  if (!group) continue;

  const radius = ORBIT_RADII[node.orbit] || 0;
  let x = group.x, y = group.y;
  if (radius > 0 && node.orbit > 0) {
    const angle = ORBIT_ANGLES[node.orbit][node.orbitIndex];
    x = group.x + radius * Math.sin(angle);
    y = group.y - radius * Math.cos(angle);
  }
  console.log(node.classesStart?.join('/') || node.name, ':', x.toFixed(0), ',', y.toFixed(0));
}
