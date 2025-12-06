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

// Фильтруем связи - оставляем только те где расстояние < 500
const MAX_VALID_DISTANCE = 500;

let validConns = 0;
let invalidConns = 0;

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
    if (dist <= MAX_VALID_DISTANCE) {
      validConns++;
    } else {
      invalidConns++;
    }
  });
});

console.log("Valid connections (< " + MAX_VALID_DISTANCE + "):", validConns);
console.log("Invalid connections (>= " + MAX_VALID_DISTANCE + "):", invalidConns);
console.log("Percentage valid:", (validConns / (validConns + invalidConns) * 100).toFixed(1) + "%");

// Может проблема в том, что нужно использовать связи из группы, а не из узла?
console.log("\n=== Checking group structure ===");
const sampleGroup = Object.entries(groups).find(([k, g]) => g && g.nodes && g.nodes.length > 3);
if (sampleGroup) {
  const [gid, g] = sampleGroup;
  console.log("Group " + gid + ":");
  console.log("  Position:", Math.round(g.x), Math.round(g.y));
  console.log("  Nodes:", g.nodes.slice(0, 5).join(", "));
  console.log("  Orbits:", g.orbits);

  // Проверим связи между узлами в этой группе
  console.log("\n  Connections between group nodes:");
  g.nodes.forEach(nid => {
    const node = nodes[nid];
    if (!node || !node.connections) return;
    node.connections.forEach(conn => {
      const isInGroup = g.nodes.includes(conn.id);
      console.log("    " + nid + " -> " + conn.id + (isInGroup ? " (IN GROUP)" : " (OUTSIDE)"));
    });
  });
}
