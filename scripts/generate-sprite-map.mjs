import { readFileSync, writeFileSync } from 'fs';

const tree = JSON.parse(readFileSync('./packages/client/src/data/pob-tree.json', 'utf-8'));
const ddsCoords = tree.ddsCoords;

// Build sprite map for skills - track normal and disabled versions separately
const spriteMap = {};

// Sort DDS files to process smaller resolutions first, so larger ones override
const ddsFiles = Object.entries(ddsCoords).sort((a, b) => {
  const matchA = a[0].match(/(\d+)_(\d+)_/);
  const matchB = b[0].match(/(\d+)_(\d+)_/);
  const sizeA = matchA ? parseInt(matchA[1]) * parseInt(matchA[2]) : 0;
  const sizeB = matchB ? parseInt(matchB[1]) * parseInt(matchB[2]) : 0;
  return sizeA - sizeB; // smaller first, so larger can override
});

// Process each DDS file's coordinates
for (const [ddsFile, icons] of ddsFiles) {
  // Convert DDS filename to PNG
  const pngFile = ddsFile.replace('.dds.zst', '.png');
  const isDisabled = ddsFile.includes('disabled');

  // Parse dimensions from filename (e.g., skills_128_128_BC1.dds.zst)
  const match = ddsFile.match(/(\d+)_(\d+)_/);
  if (!match) continue;

  const tileWidth = parseInt(match[1]);
  const tileHeight = parseInt(match[2]);

  // Calculate grid dimensions based on array size
  const iconCount = Object.keys(icons).length;
  const cols = Math.ceil(Math.sqrt(iconCount));

  for (const [iconPath, index] of Object.entries(icons)) {
    // Index is 1-based in the data
    const idx = index - 1;
    const col = idx % cols;
    const row = Math.floor(idx / cols);

    const spriteInfo = {
      file: pngFile,
      x: col * tileWidth,
      y: row * tileHeight,
      width: tileWidth,
      height: tileHeight
    };

    // Store normal and disabled versions separately
    if (!spriteMap[iconPath]) {
      spriteMap[iconPath] = {};
    }

    if (isDisabled) {
      spriteMap[iconPath].disabled = spriteInfo;
    } else {
      spriteMap[iconPath].normal = spriteInfo;
    }
  }
}

// Also add mapping for group backgrounds from tree data
const groups = tree.groups;
for (const [groupId, group] of Object.entries(groups)) {
  if (!group || !group.background) continue;
  // Group backgrounds are in ddsCoords too
}

// Save sprite map
writeFileSync('./packages/client/src/data/sprite-map.json', JSON.stringify(spriteMap, null, 2));

console.log('Generated sprite-map.json');
console.log(`Total icons mapped: ${Object.keys(spriteMap).length}`);

// Also generate a simpler version keyed by icon basename
const simpleMap = {};
for (const [path, coords] of Object.entries(spriteMap)) {
  // Extract just the filename without path and extension
  const basename = path.split('/').pop().replace('.dds', '');
  simpleMap[basename] = coords;
}

writeFileSync('./packages/client/src/data/sprite-map-simple.json', JSON.stringify(simpleMap, null, 2));
console.log('Generated sprite-map-simple.json');
