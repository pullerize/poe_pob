/**
 * POE2DB.tw Scraper - Base Items with Modifiers
 * Scrapes all base items and their available modifiers
 */
import * as cheerio from 'cheerio';
import fs from 'fs-extra';
import path from 'path';

const BASE_URL = 'https://poe2db.tw';
const DATA_DIR = path.join(process.cwd(), 'data', 'poe2db');
const DELAY_MS = 600;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function fetchPage(url: string, retries = 3): Promise<string> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
        }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (e) {
      console.log(`  Retry ${i + 1}/${retries}: ${e}`);
      await delay(2000 * (i + 1));
    }
  }
  throw new Error(`Failed to fetch ${url}`);
}

// All base item category pages
const ITEM_CATEGORIES = [
  // Weapons
  { name: 'Claws', url: '/ru/Claws' },
  { name: 'Daggers', url: '/ru/Daggers' },
  { name: 'Wands', url: '/ru/Wands' },
  { name: 'OneHandSwords', url: '/ru/One_Hand_Swords' },
  { name: 'OneHandMaces', url: '/ru/One_Hand_Maces' },
  { name: 'OneHandAxes', url: '/ru/One_Hand_Axes' },
  { name: 'Sceptres', url: '/ru/Sceptres' },
  { name: 'Flails', url: '/ru/Flails' },
  { name: 'TwoHandSwords', url: '/ru/Two_Hand_Swords' },
  { name: 'TwoHandMaces', url: '/ru/Two_Hand_Maces' },
  { name: 'TwoHandAxes', url: '/ru/Two_Hand_Axes' },
  { name: 'Staves', url: '/ru/Staves' },
  { name: 'Quarterstaves', url: '/ru/Quarterstaves' },
  { name: 'Bows', url: '/ru/Bows' },
  { name: 'Crossbows', url: '/ru/Crossbows' },
  { name: 'Spears', url: '/ru/Spears' },

  // Armour
  { name: 'Helmets', url: '/ru/Helmets' },
  { name: 'BodyArmours', url: '/ru/Body_Armours' },
  { name: 'Gloves', url: '/ru/Gloves' },
  { name: 'Boots', url: '/ru/Boots' },
  { name: 'Shields', url: '/ru/Shields' },
  { name: 'Foci', url: '/ru/Foci' },

  // Accessories
  { name: 'Amulets', url: '/ru/Amulets' },
  { name: 'Rings', url: '/ru/Rings' },
  { name: 'Belts', url: '/ru/Belts' },
  { name: 'Quivers', url: '/ru/Quivers' },

  // Other
  { name: 'LifeFlasks', url: '/ru/Life_Flasks' },
  { name: 'ManaFlasks', url: '/ru/Mana_Flasks' },
  { name: 'Jewels', url: '/ru/Jewels' },
];

interface BaseItem {
  id: string;
  name: string;
  nameEn?: string;
  category: string;
  itemClass: string;
  physical?: { min: number; max: number };
  elemental?: { fire?: string; cold?: string; lightning?: string };
  critChance?: number;
  attackSpeed?: number;
  range?: number;
  armour?: number;
  evasion?: number;
  energyShield?: number;
  block?: number;
  spirit?: number;
  requirements?: {
    level?: number;
    str?: number;
    dex?: number;
    int?: number;
  };
  implicitMod?: string;
  dropLevel?: number;
}

interface ModifierTier {
  tier: string;
  name?: string;
  effect: string;
  level?: number;
  weight?: number;
}

interface CategoryData {
  category: string;
  baseItems: BaseItem[];
  modifiers: {
    prefixes: ModifierTier[];
    suffixes: ModifierTier[];
    implicits: ModifierTier[];
  };
}

async function parseItemCategoryPage(url: string, categoryName: string): Promise<CategoryData> {
  console.log(`  Fetching: ${BASE_URL}${url}`);
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);

  const data: CategoryData = {
    category: categoryName,
    baseItems: [],
    modifiers: {
      prefixes: [],
      suffixes: [],
      implicits: [],
    },
  };

  // Parse base items table
  $('table').first().find('tbody tr, tr').each((_, row) => {
    const cells = $(row).find('td');
    if (cells.length < 3) return;

    const nameCell = $(cells[0]);
    const name = nameCell.text().trim();
    if (!name || name.toLowerCase().includes('название') || name.toLowerCase().includes('name')) return;

    const item: BaseItem = {
      id: name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''),
      name: name,
      category: categoryName,
      itemClass: categoryName,
    };

    // Try to extract link to get English name
    const link = nameCell.find('a').attr('href');
    if (link) {
      const enName = link.replace('/ru/', '').replace(/_/g, ' ');
      item.nameEn = enName;
    }

    // Parse stats from other cells
    cells.each((i, cell) => {
      const text = $(cell).text().trim();

      // Physical damage (e.g., "4-10" or "4 - 10")
      const physMatch = text.match(/^(\d+)\s*[-–]\s*(\d+)$/);
      if (physMatch && !item.physical) {
        item.physical = { min: parseInt(physMatch[1]), max: parseInt(physMatch[2]) };
      }

      // Crit chance
      const critMatch = text.match(/(\d+(?:\.\d+)?)\s*%/);
      if (critMatch && text.toLowerCase().includes('крит') || (i === 2 && critMatch)) {
        item.critChance = parseFloat(critMatch[1]);
      }

      // Attack speed
      const speedMatch = text.match(/^(\d+\.\d+)$/);
      if (speedMatch) {
        item.attackSpeed = parseFloat(speedMatch[1]);
      }

      // Level requirement
      const lvlMatch = text.match(/(\d+)\s*(?:ур|lvl|level)/i);
      if (lvlMatch) {
        item.requirements = item.requirements || {};
        item.requirements.level = parseInt(lvlMatch[1]);
      }

      // Attribute requirements
      const strMatch = text.match(/(\d+)\s*(?:сил|str)/i);
      if (strMatch) {
        item.requirements = item.requirements || {};
        item.requirements.str = parseInt(strMatch[1]);
      }

      const dexMatch = text.match(/(\d+)\s*(?:лов|dex)/i);
      if (dexMatch) {
        item.requirements = item.requirements || {};
        item.requirements.dex = parseInt(dexMatch[1]);
      }

      const intMatch = text.match(/(\d+)\s*(?:инт|int)/i);
      if (intMatch) {
        item.requirements = item.requirements || {};
        item.requirements.int = parseInt(intMatch[1]);
      }

      // Armour stats
      const armourMatch = text.match(/(\d+)\s*(?:брон|armour)/i);
      if (armourMatch) {
        item.armour = parseInt(armourMatch[1]);
      }

      const evasionMatch = text.match(/(\d+)\s*(?:уклон|evasion)/i);
      if (evasionMatch) {
        item.evasion = parseInt(evasionMatch[1]);
      }

      const esMatch = text.match(/(\d+)\s*(?:щит|energy)/i);
      if (esMatch) {
        item.energyShield = parseInt(esMatch[1]);
      }
    });

    if (item.name && item.name.length > 1) {
      data.baseItems.push(item);
    }
  });

  // Parse modifiers section (usually in a div with id or class containing "modifier")
  let currentModType: 'prefixes' | 'suffixes' | 'implicits' = 'prefixes';

  // Look for modifier tables
  $('table').slice(1).each((tableIdx, table) => {
    const tableHtml = $(table).html() || '';

    // Determine modifier type from context
    const prevText = $(table).prev().text().toLowerCase();
    if (prevText.includes('prefix') || prevText.includes('префикс')) {
      currentModType = 'prefixes';
    } else if (prevText.includes('suffix') || prevText.includes('суффикс')) {
      currentModType = 'suffixes';
    } else if (prevText.includes('implicit') || prevText.includes('имплицит')) {
      currentModType = 'implicits';
    }

    $(table).find('tbody tr, tr').each((_, row) => {
      const cells = $(row).find('td');
      if (cells.length < 2) return;

      const tier = $(cells[0]).text().trim();
      const effect = $(cells[1]).text().trim();

      if (tier && effect && !tier.toLowerCase().includes('tier') && !tier.toLowerCase().includes('тир')) {
        const mod: ModifierTier = {
          tier: tier,
          effect: effect,
        };

        // Try to extract level
        if (cells.length >= 3) {
          const lvlText = $(cells[2]).text().trim();
          const lvlMatch = lvlText.match(/\d+/);
          if (lvlMatch) {
            mod.level = parseInt(lvlMatch[0]);
          }
        }

        data.modifiers[currentModType].push(mod);
      }
    });
  });

  console.log(`    Found ${data.baseItems.length} base items, ${data.modifiers.prefixes.length} prefixes, ${data.modifiers.suffixes.length} suffixes`);
  return data;
}

async function main() {
  console.log('='.repeat(60));
  console.log('POE2DB.tw - Base Items & Modifiers Scraper');
  console.log('='.repeat(60));

  await fs.ensureDir(DATA_DIR);

  const allData: CategoryData[] = [];

  for (let i = 0; i < ITEM_CATEGORIES.length; i++) {
    const cat = ITEM_CATEGORIES[i];
    console.log(`\n[${i + 1}/${ITEM_CATEGORIES.length}] ${cat.name}`);

    try {
      await delay(DELAY_MS);
      const data = await parseItemCategoryPage(cat.url, cat.name);
      allData.push(data);

      // Save individual category file
      await fs.writeJson(
        path.join(DATA_DIR, `base_items_${cat.name.toLowerCase()}.json`),
        data,
        { spaces: 2 }
      );
    } catch (e) {
      console.log(`  Error: ${e}`);
    }
  }

  // Combine all base items
  const allBaseItems = allData.flatMap(d => d.baseItems);
  await fs.writeJson(path.join(DATA_DIR, 'base_items_all.json'), allBaseItems, { spaces: 2 });

  // Combine all modifiers
  const allModifiers = {
    prefixes: allData.flatMap(d => d.modifiers.prefixes),
    suffixes: allData.flatMap(d => d.modifiers.suffixes),
    implicits: allData.flatMap(d => d.modifiers.implicits),
  };
  await fs.writeJson(path.join(DATA_DIR, 'modifiers_all.json'), allModifiers, { spaces: 2 });

  // Save complete data
  await fs.writeJson(path.join(DATA_DIR, 'item_categories.json'), allData, { spaces: 2 });

  console.log('\n' + '='.repeat(60));
  console.log('COMPLETE!');
  console.log('='.repeat(60));
  console.log(`\nTotal base items: ${allBaseItems.length}`);
  console.log(`Total prefixes: ${allModifiers.prefixes.length}`);
  console.log(`Total suffixes: ${allModifiers.suffixes.length}`);
  console.log(`Total implicits: ${allModifiers.implicits.length}`);
}

main().catch(console.error);
