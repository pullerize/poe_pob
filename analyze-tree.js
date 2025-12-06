const tree = require("./packages/client/src/data/tree-0.3.json");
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

// Проверим распределение расстояний между связанными узлами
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
    distances.push({ dist, from: id, to: conn.id });
  });
});

distances.sort((a, b) => a.dist - b.dist);
console.log("=== Distance distribution ===");
console.log("Total connections:", distances.length);
console.log("Min:", Math.round(distances[0]?.dist));
console.log("Max:", Math.round(distances[distances.length-1]?.dist));
console.log("Median:", Math.round(distances[Math.floor(distances.length/2)]?.dist));

// Покажем самые длинные связи
console.log("\n=== Longest connections (top 10) ===");
distances.slice(-10).reverse().forEach(d => {
  const fromNode = nodes[d.from];
  const toNode = nodes[d.to];
  console.log(Math.round(d.dist) + " units: " + fromNode?.name + " -> " + toNode?.name);
});

// Сколько связей очень длинные?
const thresh = 1000;
const longConns = distances.filter(d => d.dist > thresh).length;
console.log("\nConnections > " + thresh + " units: " + longConns + " (" + (longConns/distances.length*100).toFixed(1) + "%)");
