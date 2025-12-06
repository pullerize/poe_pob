import { readFileSync } from 'fs';

const tree = JSON.parse(readFileSync('./packages/client/src/data/pob-tree.json', 'utf-8'));

// Count drawable nodes (excluding mastery, onlyImage)
let drawable = 0;
let ascendancy = 0;
let classStarts = 0;
let withGroup = 0;
let withoutGroup = 0;

for (const [id, node] of Object.entries(tree.nodes)) {
  if (node.isMastery || node.isOnlyImage) continue;

  const group = tree.groups[node.group];
  if (!group) {
    withoutGroup++;
    continue;
  }
  withGroup++;

  if (node.classesStart) classStarts++;
  else if (node.ascendancyName) ascendancy++;
  else drawable++;
}

console.log('With group:', withGroup);
console.log('Without group:', withoutGroup);
console.log('');
console.log('Drawable (main tree):', drawable);
console.log('Ascendancy:', ascendancy);
console.log('Class starts:', classStarts);
console.log('Total renderable:', drawable + ascendancy + classStarts);
