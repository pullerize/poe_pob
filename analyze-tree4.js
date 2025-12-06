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

// Распределение по диапазонам
const ranges = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1500, 2000, 5000, 10000, 50000];
const counts = {};
ranges.forEach(r => counts[r] = 0);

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

console.log("Distance distribution:");
let prev = 0;
ranges.forEach(r => {
  const count = distances.filter(d => d > prev && d <= r).length;
  const pct = (count / distances.length * 100).toFixed(1);
  console.log("  " + prev + "-" + r + ": " + count + " (" + pct + "%)");
  prev = r;
});

// Последний диапазон
const lastCount = distances.filter(d => d > ranges[ranges.length - 1]).length;
console.log("  >" + ranges[ranges.length - 1] + ": " + lastCount);

// Найдем хороший порог - 95% связей
distances.sort((a, b) => a - b);
const p95 = distances[Math.floor(distances.length * 0.95)];
const p90 = distances[Math.floor(distances.length * 0.90)];
const p80 = distances[Math.floor(distances.length * 0.80)];
const p70 = distances[Math.floor(distances.length * 0.70)];

console.log("\nPercentiles:");
console.log("  70%:", Math.round(p70));
console.log("  80%:", Math.round(p80));
console.log("  90%:", Math.round(p90));
console.log("  95%:", Math.round(p95));
