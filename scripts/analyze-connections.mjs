import { readFileSync } from 'fs';

const tree = JSON.parse(readFileSync('./packages/client/src/data/pob-tree.json', 'utf-8'));

// Analyze connections - same group or different
let sameGroup = 0;
let diffGroup = 0;
let noGroup = 0;

for (const [id, node] of Object.entries(tree.nodes)) {
  if (!node.connections || node.ascendancyName || node.isMastery) continue;

  for (const conn of node.connections) {
    const target = tree.nodes[conn.id];
    if (!target) continue;

    if (!node.group || !target.group) {
      noGroup++;
    } else if (node.group === target.group) {
      sameGroup++;
    } else {
      diffGroup++;
    }
  }
}

console.log('Same group connections:', sameGroup);
console.log('Different group connections:', diffGroup);
console.log('No group:', noGroup);
console.log('');

// Sample different-group connection
console.log('Sample different-group connections:');
let count = 0;
for (const [id, node] of Object.entries(tree.nodes)) {
  if (!node.connections || node.ascendancyName || node.isMastery) continue;

  for (const conn of node.connections) {
    const target = tree.nodes[conn.id];
    if (!target || !node.group || !target.group) continue;

    if (node.group !== target.group && count < 5) {
      console.log('Node', id, '(' + node.name + ') group', node.group);
      console.log('  -> Node', conn.id, '(' + target.name + ') group', target.group);
      console.log('  orbit in connection:', conn.orbit);
      count++;
    }
  }
}
