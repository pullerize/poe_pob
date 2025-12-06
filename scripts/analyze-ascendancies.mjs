import { readFileSync } from 'fs';

const tree = JSON.parse(readFileSync('./packages/client/src/data/pob-tree.json', 'utf-8'));

// Find ascendancy start nodes and their positions
console.log("Ascendancy classes and their positions:");
for (const cls of tree.classes) {
  if (!cls) continue;
  console.log("\nClass:", cls.name);
  for (const asc of (cls.ascendancies || [])) {
    console.log("  Ascendancy:", asc.name);
    if (asc.background) {
      console.log("    Background:", asc.background);
    }
    // Find ascendancy start node
    for (const [id, node] of Object.entries(tree.nodes)) {
      if (node.ascendancyName === asc.name && node.isAscendancyStart) {
        const group = tree.groups[node.group - 1];
        console.log("    Start node:", id, "group:", node.group, "pos:", group ? { x: group.x.toFixed(0), y: group.y.toFixed(0) } : "NO GROUP");
      }
    }
  }
}

// Check ascendancy background info in classes
console.log("\n\nAscendancy backgrounds:");
for (const cls of tree.classes) {
  if (!cls) continue;
  for (const asc of (cls.ascendancies || [])) {
    if (asc.background) {
      console.log(asc.name, ":", asc.background);
    }
  }
}
