const tree = require("./packages/client/src/data/tree-0.3.json");
const nodes = tree.nodes;
const groups = tree.groups;

// Найдем узлы с именем "Attribute"
const attrNodes = Object.entries(nodes).filter(([id, n]) => n.name === "Attribute" && !n.ascendancyName);
console.log("Nodes named 'Attribute':", attrNodes.length);

// Посмотрим на первые несколько
attrNodes.slice(0, 5).forEach(([id, n]) => {
  const group = groups[n.group];
  console.log("\nNode " + id + ":");
  console.log("  Group:", n.group, group ? "(exists at " + Math.round(group.x) + "," + Math.round(group.y) + ")" : "(NOT FOUND)");
  console.log("  Orbit:", n.orbit, "OrbitIndex:", n.orbitIndex);
  console.log("  Connections:", JSON.stringify(n.connections));
});

// Проверим один из проблемных узлов с длинной связью
// "Attribute -> Attack Area Damage and Area" 31111 units
const attrNodesWithLongConns = attrNodes.filter(([id, n]) => {
  if (!n.connections) return false;
  return n.connections.some(c => {
    const target = nodes[c.id];
    return target && target.name && target.name.includes("Attack Area");
  });
});

console.log("\n\n=== Attribute nodes connecting to 'Attack Area' ===");
attrNodesWithLongConns.forEach(([id, n]) => {
  console.log("Node " + id + " connections:", JSON.stringify(n.connections));
});
