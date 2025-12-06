#!/usr/bin/env python3
import os
import zstandard as zstd
from PIL import Image
import texture2ddecoder
import struct
import math

POB_TREE_PATH = '/mnt/c/Users/Господин/Desktop/my_project/PathOfBuilding-PoE2-dev/src/TreeData/0_3'
OUTPUT_PATH = '/mnt/c/Users/Господин/Desktop/my_project/pob-web/packages/client/public/tree-assets'

os.makedirs(OUTPUT_PATH, exist_ok=True)

def parse_dds_header(data):
    """Parse DDS header and return format info"""
    magic = struct.unpack_from('<I', data, 0)[0]
    if magic != 0x20534444:  # "DDS "
        raise ValueError("Invalid DDS magic number")

    height = struct.unpack_from('<I', data, 12)[0]
    width = struct.unpack_from('<I', data, 16)[0]
    depth = struct.unpack_from('<I', data, 24)[0]
    mipmap_count = struct.unpack_from('<I', data, 28)[0]

    # Pixel format at offset 76
    pf_flags = struct.unpack_from('<I', data, 80)[0]
    fourcc = struct.unpack_from('<4s', data, 84)[0]

    fourcc_str = fourcc.decode('ascii', errors='ignore')

    # Check for DX10 extension
    dx10_format = None
    array_size = 1
    data_offset = 128

    if fourcc_str == 'DX10':
        dx10_format = struct.unpack_from('<I', data, 128)[0]
        resource_dim = struct.unpack_from('<I', data, 132)[0]
        misc_flag = struct.unpack_from('<I', data, 136)[0]
        array_size = struct.unpack_from('<I', data, 140)[0]
        data_offset = 148  # 128 + 20 bytes DX10 header

    return {
        'width': width,
        'height': height,
        'depth': depth,
        'mipmap_count': mipmap_count,
        'fourcc': fourcc_str,
        'dx10_format': dx10_format,
        'array_size': array_size,
        'data_offset': data_offset
    }

def get_block_size(format_id):
    """Get block size for compressed format"""
    # BC1/DXT1 = 8 bytes per 4x4 block
    # BC2/BC3/BC7 = 16 bytes per 4x4 block
    if format_id in (71, 72):  # BC1
        return 8
    return 16

def get_mip_size(width, height, format_id):
    """Calculate size of one mip level"""
    block_size = get_block_size(format_id)
    blocks_x = max(1, (width + 3) // 4)
    blocks_y = max(1, (height + 3) // 4)
    return blocks_x * blocks_y * block_size

def decode_layer(pixel_data, width, height, dx10_format):
    """Decode a single texture layer"""
    if dx10_format == 71 or dx10_format == 72:  # BC1
        return texture2ddecoder.decode_bc1(pixel_data, width, height)
    elif dx10_format == 74:  # BC2
        return texture2ddecoder.decode_bc2(pixel_data, width, height)
    elif dx10_format == 77:  # BC3
        return texture2ddecoder.decode_bc3(pixel_data, width, height)
    elif dx10_format in (98, 99):  # BC7
        return texture2ddecoder.decode_bc7(pixel_data, width, height)
    elif dx10_format == 28:  # R8G8B8A8
        return pixel_data[:width*height*4]
    else:
        # Try BC7 as fallback
        return texture2ddecoder.decode_bc7(pixel_data, width, height)

def convert_dds(input_path, output_path):
    """Convert DDS.zst to PNG (handles texture arrays)"""

    # Decompress zstd
    with open(input_path, 'rb') as f:
        compressed = f.read()

    dctx = zstd.ZstdDecompressor()
    dds_data = dctx.decompress(compressed)

    # Parse header
    header = parse_dds_header(dds_data)
    width = header['width']
    height = header['height']
    fourcc = header['fourcc']
    dx10_format = header['dx10_format']
    array_size = header['array_size']
    mipmap_count = header['mipmap_count']
    data_offset = header['data_offset']

    print(f"  Size: {width}x{height}, Format: {dx10_format}, Array: {array_size}, Mipmaps: {mipmap_count}")

    pixel_data = dds_data[data_offset:]

    # Calculate size of one full texture (all mips)
    if dx10_format:
        mip0_size = get_mip_size(width, height, dx10_format)
    else:
        mip0_size = width * height * 4

    # For texture arrays, decode each layer
    if array_size > 1:
        # Create sprite sheet - arrange in grid
        cols = int(math.ceil(math.sqrt(array_size)))
        rows = int(math.ceil(array_size / cols))

        sheet_width = cols * width
        sheet_height = rows * height

        sheet = Image.new('RGBA', (sheet_width, sheet_height), (0, 0, 0, 0))

        offset = 0
        for i in range(array_size):
            try:
                layer_data = pixel_data[offset:offset + mip0_size]
                decoded = decode_layer(layer_data, width, height, dx10_format)

                # Create image from BGRA
                layer_img = Image.frombytes('RGBA', (width, height), decoded, 'raw', 'BGRA')

                # Position in grid
                col = i % cols
                row = i // cols
                sheet.paste(layer_img, (col * width, row * height))

            except Exception as e:
                print(f"    Warning: Failed to decode layer {i}: {e}")

            # Move to next layer (skip mipmaps)
            total_mip_size = 0
            w, h = width, height
            for _ in range(max(1, mipmap_count)):
                total_mip_size += get_mip_size(w, h, dx10_format)
                w = max(1, w // 2)
                h = max(1, h // 2)
            offset += total_mip_size

        sheet.save(output_path, 'PNG')
        print(f"  Created sprite sheet: {sheet_width}x{sheet_height} ({cols}x{rows} grid)")
        return True
    else:
        # Single texture
        try:
            decoded = decode_layer(pixel_data[:mip0_size], width, height, dx10_format)
            img = Image.frombytes('RGBA', (width, height), decoded, 'raw', 'BGRA')
            img.save(output_path, 'PNG')
            return True
        except Exception as e:
            print(f"  Error: {e}")
            return False

# Process all DDS.zst files
dds_files = [f for f in os.listdir(POB_TREE_PATH) if f.endswith('.dds.zst')]
print(f"Found {len(dds_files)} DDS.zst files\n")

success_count = 0
for filename in sorted(dds_files):
    input_path = os.path.join(POB_TREE_PATH, filename)
    output_filename = filename.replace('.dds.zst', '.png')
    output_path = os.path.join(OUTPUT_PATH, output_filename)

    print(f"Processing: {filename}")
    if convert_dds(input_path, output_path):
        print(f"  Saved: {output_filename}")
        success_count += 1

print(f"\nConverted {success_count}/{len(dds_files)} files")
