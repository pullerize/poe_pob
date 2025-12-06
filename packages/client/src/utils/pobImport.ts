import pako from 'pako';

export interface PoBSkillGem {
  name: string;
  level: number;
  quality: number;
  enabled: boolean;
}

export interface PoBSkillGroup {
  label?: string;
  enabled: boolean;
  slot?: string;
  gems: PoBSkillGem[];
  isMainSkill?: boolean;
}

export interface PoBItem {
  id: number;
  name: string;
  base: string;
  rarity: string;
  slot?: string;
  rawText: string;
}

export interface PoBBuild {
  xml: string;
  buildName?: string;
  className?: string;
  ascendancy?: string;
  level?: number;
  treeVersion?: string;
  passiveNodes?: number[];
  skills?: PoBSkillGroup[];
  items?: PoBItem[];
  mainSkillIndex?: number;
}

/**
 * Decode a Path of Building share code
 * PoB codes are: base64(zlib(xml))
 */
export function decodePoBCode(code: string): PoBBuild {
  // Clean up the code - remove whitespace and URL prefix if present
  let cleanCode = code.trim();

  // Handle pastebin URLs
  if (cleanCode.includes('pastebin.com')) {
    throw new Error('Pastebin URLs are not supported. Please paste the raw share code.');
  }

  // Handle pobb.in URLs
  if (cleanCode.includes('pobb.in')) {
    throw new Error('pobb.in URLs are not supported yet. Please paste the raw share code.');
  }

  // PoB uses URL-safe base64, convert to standard base64
  cleanCode = cleanCode.replace(/-/g, '+').replace(/_/g, '/');

  // Add padding if needed
  while (cleanCode.length % 4 !== 0) {
    cleanCode += '=';
  }

  try {
    // Decode base64 to binary
    const binaryString = atob(cleanCode);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // Decompress with zlib (inflate)
    const decompressed = pako.inflate(bytes);
    const xml = new TextDecoder('utf-8').decode(decompressed);

    // Parse basic info from XML
    const build = parseBasicBuildInfo(xml);

    return {
      xml,
      ...build,
    };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('incorrect header check')) {
        throw new Error('Invalid share code format. Please check the code and try again.');
      }
      throw new Error(`Failed to decode share code: ${error.message}`);
    }
    throw new Error('Failed to decode share code');
  }
}

/**
 * Parse basic build information from PoB XML
 */
function parseBasicBuildInfo(xml: string): Partial<PoBBuild> {
  const result: Partial<PoBBuild> = {};

  console.log('Parsing XML, first 500 chars:', xml.substring(0, 500));

  // Extract from Build tag - try multiple attribute patterns
  const buildMatch = xml.match(/<Build[^>]*>/i);
  if (buildMatch) {
    const buildTag = buildMatch[0];
    console.log('Found Build tag:', buildTag);

    // Extract level - try different patterns
    const levelMatch = buildTag.match(/level="(\d+)"/i) || buildTag.match(/level='(\d+)'/i);
    if (levelMatch) {
      result.level = parseInt(levelMatch[1], 10);
      console.log('Found level:', result.level);
    }

    // Extract class name - try different patterns
    const classMatch = buildTag.match(/className="([^"]+)"/i) ||
                       buildTag.match(/className='([^']+)'/i) ||
                       buildTag.match(/class="([^"]+)"/i);
    if (classMatch) {
      result.className = classMatch[1];
      console.log('Found class:', result.className);
    }

    // Extract ascendancy
    const ascMatch = buildTag.match(/ascendClassName="([^"]+)"/i) ||
                     buildTag.match(/ascendClassName='([^']+)'/i);
    if (ascMatch) {
      result.ascendancy = ascMatch[1];
      console.log('Found ascendancy:', result.ascendancy);
    }
  }

  // Extract tree version from Spec tag
  const specMatch = xml.match(/<Spec[^>]*treeVersion="([^"]+)"/i) ||
                    xml.match(/<Spec[^>]*treeVersion='([^']+)'/i);
  if (specMatch) {
    result.treeVersion = specMatch[1];
    console.log('Found tree version:', result.treeVersion);
  }

  // Extract allocated nodes - nodes can be in Spec tag or separate
  const nodesMatch = xml.match(/nodes="([^"]+)"/i) || xml.match(/nodes='([^']+)'/i);
  if (nodesMatch) {
    result.passiveNodes = nodesMatch[1].split(',').map(n => parseInt(n.trim(), 10)).filter(n => !isNaN(n));
    console.log('Found passive nodes:', result.passiveNodes.length);
  }

  // Also try to find nodes in a different format (space or comma separated in content)
  if (!result.passiveNodes || result.passiveNodes.length === 0) {
    const specContentMatch = xml.match(/<Spec[^>]*>([\s\S]*?)<\/Spec>/i);
    if (specContentMatch) {
      console.log('Spec content:', specContentMatch[1].substring(0, 200));
    }
  }

  // Parse skills
  result.skills = parseSkills(xml);
  result.mainSkillIndex = parseMainSkillIndex(xml);

  // Parse items
  result.items = parseItems(xml);

  console.log('Parsed build result:', result);
  return result;
}

/**
 * Parse skills from PoB XML
 */
function parseSkills(xml: string): PoBSkillGroup[] {
  const skills: PoBSkillGroup[] = [];

  // Find all Skill groups
  const skillsSection = xml.match(/<Skills[^>]*>([\s\S]*?)<\/Skills>/i);
  if (!skillsSection) return skills;

  const skillContent = skillsSection[1];

  // Parse each Skill group
  const skillRegex = /<Skill([^>]*)>([\s\S]*?)<\/Skill>/gi;
  let match;

  while ((match = skillRegex.exec(skillContent)) !== null) {
    const attrs = match[1];
    const gemContent = match[2];

    const group: PoBSkillGroup = {
      enabled: !attrs.includes('enabled="false"'),
      gems: [],
    };

    // Get label
    const labelMatch = attrs.match(/label="([^"]*)"/i);
    if (labelMatch) group.label = labelMatch[1];

    // Get slot
    const slotMatch = attrs.match(/slot="([^"]*)"/i);
    if (slotMatch) group.slot = slotMatch[1];

    // Parse gems
    const gemRegex = /<Gem([^/]*)\/?>/gi;
    let gemMatch;

    while ((gemMatch = gemRegex.exec(gemContent)) !== null) {
      const gemAttrs = gemMatch[1];

      const nameMatch = gemAttrs.match(/(?:skillId|nameSpec)="([^"]*)"/i);
      const levelMatch = gemAttrs.match(/level="(\d+)"/i);
      const qualityMatch = gemAttrs.match(/quality="(\d+)"/i);
      const enabledMatch = gemAttrs.match(/enabled="([^"]*)"/i);

      if (nameMatch) {
        group.gems.push({
          name: nameMatch[1],
          level: levelMatch ? parseInt(levelMatch[1], 10) : 1,
          quality: qualityMatch ? parseInt(qualityMatch[1], 10) : 0,
          enabled: !enabledMatch || enabledMatch[1] !== 'false',
        });
      }
    }

    if (group.gems.length > 0) {
      skills.push(group);
    }
  }

  return skills;
}

/**
 * Parse main skill index from XML
 */
function parseMainSkillIndex(xml: string): number {
  const match = xml.match(/mainSocketGroup="(\d+)"/i);
  return match ? parseInt(match[1], 10) - 1 : 0;
}

/**
 * Parse items from PoB XML
 */
function parseItems(xml: string): PoBItem[] {
  const items: PoBItem[] = [];

  // Find Items section
  const itemsSection = xml.match(/<Items[^>]*>([\s\S]*?)<\/Items>/i);
  if (!itemsSection) return items;

  const itemContent = itemsSection[1];

  // Parse each Item
  const itemRegex = /<Item\s+id="(\d+)"[^>]*>([\s\S]*?)<\/Item>/gi;
  let match;

  while ((match = itemRegex.exec(itemContent)) !== null) {
    const id = parseInt(match[1], 10);
    const rawText = match[2].trim();

    // Parse item text
    const lines = rawText.split('\n').map(l => l.trim()).filter(l => l);

    if (lines.length >= 2) {
      // First line is usually rarity
      const rarityLine = lines[0];
      let rarity = 'Normal';
      if (rarityLine.includes('UNIQUE')) rarity = 'Unique';
      else if (rarityLine.includes('RARE')) rarity = 'Rare';
      else if (rarityLine.includes('MAGIC')) rarity = 'Magic';

      // Find name and base
      let name = '';
      let base = '';

      if (rarity === 'Unique' || rarity === 'Rare') {
        name = lines[1] || '';
        base = lines[2] || '';
      } else {
        base = lines[1] || '';
        name = base;
      }

      items.push({
        id,
        name,
        base,
        rarity,
        rawText,
      });
    }
  }

  // Parse slot assignments
  const slotRegex = /<Slot\s+name="([^"]*)"\s+itemId="(\d+)"/gi;
  while ((match = slotRegex.exec(itemContent)) !== null) {
    const slotName = match[1];
    const itemId = parseInt(match[2], 10);
    const item = items.find(i => i.id === itemId);
    if (item) {
      item.slot = slotName;
    }
  }

  return items;
}

/**
 * Encode build data to PoB share code format
 */
export function encodePoBCode(xml: string): string {
  // Compress XML with zlib
  const compressed = pako.deflate(new TextEncoder().encode(xml));

  // Convert to base64
  let binary = '';
  for (let i = 0; i < compressed.length; i++) {
    binary += String.fromCharCode(compressed[i]);
  }
  let base64 = btoa(binary);

  // Convert to URL-safe base64
  base64 = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  return base64;
}
