const tree = require('./packages/client/src/data/pob-tree.json');
const nodes = tree.nodes;
const groups = tree.groups;
const constants = tree.constants;

function getPos(node) {
  const group = groups[node.group];
  if (!group) return null;
  const radius = constants.orbitRadii[node.orbit] || 0;
  if (radius === 0) return { x: group.x, y: group.y };
  const angles = constants.orbitAnglesByOrbit[node.orbit];
  const angle = angles ? angles[node.orbitIndex] : 0;
  return {
    x: group.x + radius * Math.sin(angle),
    y: group.y - radius * Math.cos(angle)
  };
}

const distances = [];
Object.entries(nodes).forEach(([id, node]) => {
  if (node.ascendancyName || node.isOnlyImage || !node.connections) return;
  const pos = getPos(node);
  if (!pos) return;
  node.connections.forEach(conn => {
    const target = nodes[conn.id];
    if (!target || target.ascendancyName || target.isOnlyImage) return;
    const targetPos = getPos(target);
    if (!targetPos) return;
    const dist = Math.sqrt((pos.x - targetPos.x)**2 + (pos.y - targetPos.y)**2);
    distances.push(dist);
  });
});

distances.sort((a, b) => a - b);
console.log('Total connections:', distances.length);
console.log('Min:', Math.round(distances[0]));
console.log('Max:', Math.round(distances[distances.length - 1]));
console.log('P50:', Math.round(distances[Math.floor(distances.length * 0.5)]));
console.log('P90:', Math.round(distances[Math.floor(distances.length * 0.9)]));
console.log('P95:', Math.round(distances[Math.floor(distances.length * 0.95)]));
console.log('P99:', Math.round(distances[Math.floor(distances.length * 0.99)]));

// Count connections > 1000
const over1000 = distances.filter(d => d > 1000).length;
console.log('Connections > 1000:', over1000, '(' + (over1000/distances.length*100).toFixed(1) + '%)');
