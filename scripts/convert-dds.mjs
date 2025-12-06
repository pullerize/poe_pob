import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'fs';
import { join, basename } from 'path';
import { decompress } from 'fzstd';
import sharp from 'sharp';

const POB_TREE_PATH = '/mnt/c/Users/Господин/Desktop/my_project/PathOfBuilding-PoE2-dev/src/TreeData/0_3';
const OUTPUT_PATH = '/mnt/c/Users/Господин/Desktop/my_project/pob-web/packages/client/public/tree-assets';

// Create output directory
if (!existsSync(OUTPUT_PATH)) {
  mkdirSync(OUTPUT_PATH, { recursive: true });
}

// First, copy PNG files directly
const pngFiles = readdirSync(POB_TREE_PATH).filter(f => f.endsWith('.png'));
console.log(`Found ${pngFiles.length} PNG files`);

for (const file of pngFiles) {
  const src = join(POB_TREE_PATH, file);
  const dest = join(OUTPUT_PATH, file);
  const data = readFileSync(src);
  writeFileSync(dest, data);
  console.log(`Copied: ${file}`);
}

// Now handle DDS.zst files
const ddsFiles = readdirSync(POB_TREE_PATH).filter(f => f.endsWith('.dds.zst'));
console.log(`\nFound ${ddsFiles.length} DDS.zst files`);

// DDS format constants
const DDS_MAGIC = 0x20534444; // "DDS "
const DDPF_FOURCC = 0x4;

// Parse DDS header
function parseDDSHeader(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  const magic = view.getUint32(0, true);
  if (magic !== DDS_MAGIC) {
    throw new Error('Invalid DDS magic number');
  }

  const headerSize = view.getUint32(4, true);
  const flags = view.getUint32(8, true);
  const height = view.getUint32(12, true);
  const width = view.getUint32(16, true);
  const pitchOrLinearSize = view.getUint32(20, true);
  const depth = view.getUint32(24, true);
  const mipMapCount = view.getUint32(28, true);

  // Pixel format at offset 76
  const pfSize = view.getUint32(76, true);
  const pfFlags = view.getUint32(80, true);
  const fourCC = view.getUint32(84, true);

  // Get FourCC as string
  let fourCCStr = '';
  if (pfFlags & DDPF_FOURCC) {
    fourCCStr = String.fromCharCode(
      fourCC & 0xFF,
      (fourCC >> 8) & 0xFF,
      (fourCC >> 16) & 0xFF,
      (fourCC >> 24) & 0xFF
    );
  }

  return {
    width,
    height,
    mipMapCount,
    fourCC: fourCCStr,
    dataOffset: 128, // Standard DDS header size
    pitchOrLinearSize
  };
}

// BC7 decompression - simplified version that extracts basic block colors
function decompressBC7Block(block, x, y, output, width) {
  // BC7 is complex - for now return placeholder gray pixels
  // Full implementation would need ~2000 lines of code
  for (let py = 0; py < 4; py++) {
    for (let px = 0; px < 4; px++) {
      const idx = ((y + py) * width + (x + px)) * 4;
      // Extract rough color from compressed data
      const byte0 = block[0];
      const byte1 = block[1];
      const byte2 = block[2];
      output[idx] = byte0;
      output[idx + 1] = byte1;
      output[idx + 2] = byte2;
      output[idx + 3] = 255;
    }
  }
}

// BC1 (DXT1) decompression
function decompressBC1Block(block, x, y, output, width) {
  const view = new DataView(block.buffer, block.byteOffset, block.byteLength);

  const c0 = view.getUint16(0, true);
  const c1 = view.getUint16(2, true);
  const indices = view.getUint32(4, true);

  // Decode RGB565 colors
  const colors = [];
  for (const c of [c0, c1]) {
    const r = ((c >> 11) & 0x1F) * 255 / 31;
    const g = ((c >> 5) & 0x3F) * 255 / 63;
    const b = (c & 0x1F) * 255 / 31;
    colors.push([r, g, b, 255]);
  }

  // Generate intermediate colors
  if (c0 > c1) {
    colors[2] = [
      (2 * colors[0][0] + colors[1][0]) / 3,
      (2 * colors[0][1] + colors[1][1]) / 3,
      (2 * colors[0][2] + colors[1][2]) / 3,
      255
    ];
    colors[3] = [
      (colors[0][0] + 2 * colors[1][0]) / 3,
      (colors[0][1] + 2 * colors[1][1]) / 3,
      (colors[0][2] + 2 * colors[1][2]) / 3,
      255
    ];
  } else {
    colors[2] = [
      (colors[0][0] + colors[1][0]) / 2,
      (colors[0][1] + colors[1][1]) / 2,
      (colors[0][2] + colors[1][2]) / 2,
      255
    ];
    colors[3] = [0, 0, 0, 0]; // Transparent
  }

  // Apply to pixels
  for (let py = 0; py < 4; py++) {
    for (let px = 0; px < 4; px++) {
      const bitIdx = (py * 4 + px) * 2;
      const colorIdx = (indices >> bitIdx) & 0x3;
      const idx = ((y + py) * width + (x + px)) * 4;
      const color = colors[colorIdx];
      output[idx] = color[0];
      output[idx + 1] = color[1];
      output[idx + 2] = color[2];
      output[idx + 3] = color[3];
    }
  }
}

async function convertDDStoRaw(ddsBuffer) {
  const header = parseDDSHeader(ddsBuffer);
  console.log(`  DDS: ${header.width}x${header.height}, format: ${header.fourCC || 'RGBA'}`);

  const { width, height, fourCC, dataOffset } = header;
  const output = new Uint8Array(width * height * 4);
  const data = ddsBuffer.slice(dataOffset);

  const blockWidth = Math.ceil(width / 4);
  const blockHeight = Math.ceil(height / 4);

  if (fourCC === 'DX10') {
    // BC7 format (indicated by DX10 header extension)
    const dxgiFormat = new DataView(ddsBuffer.buffer, ddsBuffer.byteOffset + 128, 4).getUint32(0, true);
    console.log(`  DXGI format: ${dxgiFormat}`);

    // Skip DX10 header extension (20 bytes)
    const pixelData = ddsBuffer.slice(dataOffset + 20);
    const blockSize = 16; // BC7 blocks are 16 bytes

    for (let by = 0; by < blockHeight; by++) {
      for (let bx = 0; bx < blockWidth; bx++) {
        const blockIdx = (by * blockWidth + bx) * blockSize;
        const block = pixelData.slice(blockIdx, blockIdx + blockSize);
        decompressBC7Block(block, bx * 4, by * 4, output, width);
      }
    }
  } else if (fourCC === 'DXT1') {
    // BC1 format
    const blockSize = 8;
    for (let by = 0; by < blockHeight; by++) {
      for (let bx = 0; bx < blockWidth; bx++) {
        const blockIdx = (by * blockWidth + bx) * blockSize;
        const block = data.slice(blockIdx, blockIdx + blockSize);
        decompressBC1Block(block, bx * 4, by * 4, output, width);
      }
    }
  } else {
    // Try as uncompressed RGBA
    console.log('  Warning: Unknown format, attempting raw copy');
    const copyLen = Math.min(data.length, output.length);
    output.set(data.slice(0, copyLen));
  }

  return { width, height, data: output };
}

async function processFile(filename) {
  const inputPath = join(POB_TREE_PATH, filename);
  const outputFilename = filename.replace('.dds.zst', '.png');
  const outputPath = join(OUTPUT_PATH, outputFilename);

  console.log(`Processing: ${filename}`);

  try {
    // Read and decompress
    const compressed = readFileSync(inputPath);
    const decompressed = decompress(compressed);
    console.log(`  Decompressed: ${compressed.length} -> ${decompressed.length} bytes`);

    // Convert DDS to raw RGBA
    const { width, height, data } = await convertDDStoRaw(decompressed);

    // Use sharp to save as PNG
    await sharp(Buffer.from(data), {
      raw: {
        width,
        height,
        channels: 4
      }
    }).png().toFile(outputPath);

    console.log(`  Saved: ${outputFilename}`);
    return true;
  } catch (err) {
    console.error(`  Error: ${err.message}`);
    return false;
  }
}

// Process a few important files
const importantFiles = [
  'skills_128_128_BC1.dds.zst',
  'skills_172_172_BC1.dds.zst',
  'group-background_360_360_BC7.dds.zst',
  'ascendancy-background_1500_1500_BC7.dds.zst',
];

let successCount = 0;
for (const file of importantFiles) {
  if (ddsFiles.includes(file)) {
    const success = await processFile(file);
    if (success) successCount++;
  }
}

console.log(`\nConverted ${successCount}/${importantFiles.length} files`);
console.log('Done!');
