/**
 * POE2DB.tw Full Database Scraper
 * Comprehensive scraper for ALL game data
 */
import * as cheerio from 'cheerio';
import fs from 'fs-extra';
import path from 'path';

const BASE_URL = 'https://poe2db.tw';
const DATA_DIR = path.join(process.cwd(), 'data', 'poe2db_full');
const DELAY_MS = 400; // Delay between requests

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Stats tracking
let totalRequests = 0;
let failedRequests = 0;

async function fetchPage(url: string, retries = 3): Promise<string | null> {
  totalRequests++;
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
          'Cache-Control': 'no-cache',
        }
      });
      if (response.status === 404) {
        return null; // Page doesn't exist
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.text();
    } catch (e) {
      if (i < retries - 1) {
        await delay(2000 * (i + 1));
      }
    }
  }
  failedRequests++;
  return null;
}

// ============================================================================
// COMPLETE CATEGORY DEFINITIONS
// ============================================================================

const ALL_CATEGORIES = {
  // === GEMS ===
  gems: {
    skill_gems: '/ru/Skill_Gems',
    support_gems: '/ru/Support_Gems',
    spirit_gems: '/ru/Spirit_Gems',
    meta_gems: '/ru/Meta_Gems',
    lineage_supports: '/ru/Lineage_Supports',
  },

  // === WEAPONS - ONE HANDED ===
  weapons_1h: {
    claws: '/ru/Claws',
    daggers: '/ru/Daggers',
    wands: '/ru/Wands',
    one_hand_swords: '/ru/One_Hand_Swords',
    one_hand_axes: '/ru/One_Hand_Axes',
    one_hand_maces: '/ru/One_Hand_Maces',
    sceptres: '/ru/Sceptres',
    spears: '/ru/Spears',
    flails: '/ru/Flails',
  },

  // === WEAPONS - TWO HANDED ===
  weapons_2h: {
    bows: '/ru/Bows',
    staves: '/ru/Staves',
    two_hand_swords: '/ru/Two_Hand_Swords',
    two_hand_axes: '/ru/Two_Hand_Axes',
    two_hand_maces: '/ru/Two_Hand_Maces',
    quarterstaves: '/ru/Quarterstaves',
    crossbows: '/ru/Crossbows',
    traps: '/ru/Traps',
    fishing_rods: '/ru/Fishing_Rods',
  },

  // === OFF-HAND ===
  offhand: {
    quivers: '/ru/Quivers',
    shields: '/ru/Shields',
    bucklers: '/ru/Bucklers',
    foci: '/ru/Foci',
  },

  // === ARMOUR ===
  armour: {
    helmets: '/ru/Helmets',
    body_armours: '/ru/Body_Armours',
    gloves: '/ru/Gloves',
    boots: '/ru/Boots',
  },

  // === ACCESSORIES ===
  accessories: {
    amulets: '/ru/Amulets',
    rings: '/ru/Rings',
    belts: '/ru/Belts',
  },

  // === FLASKS & CHARMS ===
  consumables: {
    life_flasks: '/ru/Life_Flasks',
    mana_flasks: '/ru/Mana_Flasks',
    charms: '/ru/Charms',
  },

  // === JEWELS ===
  jewels: {
    jewels: '/ru/Jewels',
  },

  // === CURRENCY & CRAFTING ===
  currency: {
    stackable_currency: '/ru/Stackable_Currency',
    socketable: '/ru/Socketable',
    runes: '/ru/Rune',
    soul_cores: '/ru/Soul_Core',
    omens: '/ru/Omen',
    catalysts: '/ru/Catalysts',
    essences: '/ru/Essence',
    splinters: '/ru/Splinter',
  },

  // === UNIQUE ITEMS ===
  uniques: {
    unique_items: '/ru/Unique_item',
  },

  // === MAPS & ENDGAME ===
  maps: {
    waystones: '/ru/Waystones',
    map_fragments: '/ru/Map_Fragments',
    misc_map_items: '/ru/Misc_Map_Items',
    expedition_logbooks: '/ru/Expedition_Logbooks',
    inscribed_ultimatum: '/ru/Inscribed_Ultimatum',
    tablets: '/ru/Tablet',
    trial_coins: '/ru/Trial_Coins',
    pinnacle_keys: '/ru/Pinnacle_Keys',
    breach: '/ru/Breachstone',
  },

  // === MODIFIERS ===
  modifiers: {
    modifiers: '/ru/Modifiers',
    desecrated_modifiers: '/ru/Desecrated_Modifiers',
    keywords: '/ru/Keywords',
    crafting: '/ru/Crafting',
  },

  // === CLASSES & PASSIVES ===
  character: {
    ascendancy: '/ru/Ascendancy_class',
    passive_tree: '/ru/passive-skill-tree/',
    atlas_tree: '/ru/atlas-skill-tree/',
  },

  // === MONSTERS ===
  monsters: {
    monsters: '/ru/Monster',
    bosses: '/ru/Boss',
  },

  // === QUESTS & ACTS ===
  quests: {
    quests: '/ru/Quest',
    act1: '/ru/Act_1',
    act2: '/ru/Act_2',
    act3: '/ru/Act_3',
    npcs: '/ru/Npc',
  },

  // === OTHER ===
  other: {
    achievements: '/ru/Achievements',
    hideout: '/ru/Hideout',
    strongbox: '/ru/Strongbox',
    vault_keys: '/ru/Vault_Keys',
    relics: '/ru/Relics',
  },
};

// ============================================================================
// PARSER FUNCTIONS
// ============================================================================

interface ParsedItem {
  id: string;
  name: string;
  nameEn?: string;
  url: string;
  iconUrl?: string;
  category: string;
  subCategory: string;
  properties: Record<string, any>;
  requirements?: Record<string, number>;
  implicitMods?: string[];
  explicitMods?: string[];
  stats?: string[];
  tags?: string[];
  description?: string;
  flavourText?: string;
  rawData?: Record<string, any>;
}

// Get all links from a category page
async function getItemLinks(url: string): Promise<{ name: string; url: string }[]> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  if (!html) return [];

  const $ = cheerio.load(html);
  const items: { name: string; url: string }[] = [];
  const seen = new Set<string>();

  // Skip patterns for navigation links
  const skipPatterns = [
    'Skill_Gems', 'Support_Gems', 'Spirit_Gems', 'Meta_Gems',
    'Items', 'Gem', 'Modifiers', 'passive-skill-tree', 'atlas-skill-tree',
    'Quest', 'Ascendancy', 'Monster', 'Boss', 'Act_',
    'Unique_item', 'Stackable_Currency', 'Category', 'Search',
    'Login', 'Register', 'Special:', 'User:', 'Help:',
    // Equipment categories (we want individual items, not categories)
    'One_Hand', 'Two_Hand', 'Body_Armour', 'Claws', 'Daggers', 'Wands',
    'Bows', 'Staves', 'Shields', 'Helmets', 'Gloves', 'Boots',
    'Amulets', 'Rings', 'Belts', 'Quivers', 'Sceptres', 'Flails',
    'Quarterstaves', 'Crossbows', 'Spears', 'Foci', 'Bucklers',
    'Life_Flasks', 'Mana_Flasks', 'Charms', 'Jewels', 'Flasks',
  ];

  $('a').each((_, el) => {
    const href = $(el).attr('href');
    const name = $(el).text().trim();

    if (!href || !name || name.length < 2) return;
    if (!href.startsWith('/ru/')) return;
    if (seen.has(href)) return;
    if (href.includes('?') || href.includes('#')) return;

    // Check if this is a category link we should skip
    const isCategory = skipPatterns.some(p => {
      // Skip if the URL matches a category exactly or is very short
      return href === `/ru/${p}` || (href.includes(p) && href.length <= `/ru/${p}`.length + 3);
    });

    if (isCategory) return;

    seen.add(href);
    items.push({ name, url: href });
  });

  return items;
}

// Parse a single item/gem/monster page
async function parseItemPage(url: string, category: string, subCategory: string): Promise<ParsedItem | null> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  if (!html) return null;

  const $ = cheerio.load(html);
  const item: ParsedItem = {
    id: url.replace('/ru/', '').replace(/\//g, '_'),
    name: '',
    url: `${BASE_URL}${url}`,
    category,
    subCategory,
    properties: {},
  };

  // Name (h1)
  const h1 = $('h1').first();
  item.name = h1.contents().filter((_, el) => el.type === 'text').text().trim() || h1.text().trim();

  // English name from small tag or class
  const enName = h1.find('small').text().trim() || $('.item-name-en, .en-name').text().trim();
  if (enName && enName !== item.name) {
    item.nameEn = enName;
  }

  // Icon
  const icon = $('img[src*="cdn.poe2db.tw"], img[src*="Art/2D"], img[class*="item"]').first();
  if (icon.length) {
    const src = icon.attr('src');
    if (src && !src.includes('logo') && !src.includes('icon')) {
      item.iconUrl = src.startsWith('http') ? src : `${BASE_URL}${src}`;
    }
  }

  // Parse all tables for properties
  $('table').each((tableIdx, table) => {
    const tableClass = $(table).attr('class') || '';

    $(table).find('tr').each((_, row) => {
      const cells = $(row).find('td, th');
      if (cells.length >= 2) {
        const key = $(cells[0]).text().trim().replace(/[:\s]+$/, '');
        const value = $(cells[1]).text().trim();
        if (key && value && key.length < 100) {
          item.properties[key] = value;
        }
      }
    });
  });

  // Extract mods
  item.implicitMods = [];
  item.explicitMods = [];
  item.stats = [];

  // Look for mod sections
  $('.implicitMod, .implicit, [class*="implicit"]').each((_, el) => {
    const mod = $(el).text().trim();
    if (mod && mod.length > 3 && mod.length < 500) {
      item.implicitMods!.push(mod);
    }
  });

  $('.explicitMod, .explicit, [class*="explicit"]').each((_, el) => {
    const mod = $(el).text().trim();
    if (mod && mod.length > 3 && mod.length < 500) {
      item.explicitMods!.push(mod);
    }
  });

  // Stats from lists
  $('li').each((_, el) => {
    const text = $(el).text().trim();
    if (text && text.length > 3 && text.length < 300) {
      if (text.includes('%') || text.includes('+') || text.includes('-') || text.includes('к ')) {
        item.stats!.push(text);
      }
    }
  });

  // Tags
  item.tags = [];
  $('.tag, .label, .badge, .gem-tag').each((_, el) => {
    const tag = $(el).text().trim();
    if (tag && tag.length < 50 && !tag.includes('\n')) {
      item.tags!.push(tag);
    }
  });

  // Description
  const desc = $('p.description, .item-description, .skill-description').first();
  if (desc.length) {
    item.description = desc.text().trim();
  }

  // Flavour text
  const flavour = $('.flavourText, .flavour-text, em.flavour').first();
  if (flavour.length) {
    item.flavourText = flavour.text().trim();
  }

  // Requirements from text
  const bodyText = $('body').text();
  item.requirements = {};

  const lvlMatch = bodyText.match(/(?:Требуемый уровень|Required Level|Уровень)[:\s]+(\d+)/i);
  if (lvlMatch) item.requirements.level = parseInt(lvlMatch[1]);

  const strMatch = bodyText.match(/(?:Сила|Strength|Str)[:\s]+(\d+)/i);
  if (strMatch) item.requirements.str = parseInt(strMatch[1]);

  const dexMatch = bodyText.match(/(?:Ловкость|Dexterity|Dex)[:\s]+(\d+)/i);
  if (dexMatch) item.requirements.dex = parseInt(dexMatch[1]);

  const intMatch = bodyText.match(/(?:Интеллект|Intelligence|Int)[:\s]+(\d+)/i);
  if (intMatch) item.requirements.int = parseInt(intMatch[1]);

  // Clean up empty arrays/objects
  if (item.implicitMods?.length === 0) delete item.implicitMods;
  if (item.explicitMods?.length === 0) delete item.explicitMods;
  if (item.stats?.length === 0) delete item.stats;
  if (item.tags?.length === 0) delete item.tags;
  if (Object.keys(item.requirements || {}).length === 0) delete item.requirements;

  return item;
}

// ============================================================================
// SCRAPER LOGIC
// ============================================================================

async function scrapeCategory(
  categoryName: string,
  subCategories: Record<string, string>,
  outputDir: string
): Promise<Record<string, ParsedItem[]>> {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`CATEGORY: ${categoryName.toUpperCase()}`);
  console.log('='.repeat(60));

  const categoryDir = path.join(outputDir, categoryName);
  await fs.ensureDir(categoryDir);

  const allData: Record<string, ParsedItem[]> = {};

  for (const [subName, url] of Object.entries(subCategories)) {
    console.log(`\n  [${subName}] Fetching list from ${url}...`);

    const links = await getItemLinks(url);
    console.log(`    Found ${links.length} items`);

    if (links.length === 0) {
      allData[subName] = [];
      continue;
    }

    const items: ParsedItem[] = [];
    let processed = 0;

    for (const link of links) {
      await delay(DELAY_MS);

      const item = await parseItemPage(link.url, categoryName, subName);
      if (item && item.name) {
        items.push(item);
      }

      processed++;
      if (processed % 25 === 0 || processed === links.length) {
        process.stdout.write(`\r    Processed ${processed}/${links.length}`);
      }
    }

    console.log(`\n    Completed: ${items.length} items parsed`);

    allData[subName] = items;

    // Save individual subcategory file
    await fs.writeJson(
      path.join(categoryDir, `${subName}.json`),
      items,
      { spaces: 2 }
    );
  }

  // Save combined category file
  const combined = Object.values(allData).flat();
  await fs.writeJson(
    path.join(categoryDir, '_all.json'),
    combined,
    { spaces: 2 }
  );

  console.log(`\n  Category total: ${combined.length} items`);
  return allData;
}

// ============================================================================
// MAIN
// ============================================================================

async function main() {
  const startTime = Date.now();

  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║           POE2DB.tw FULL DATABASE SCRAPER                  ║');
  console.log('║                Path of Exile 2                             ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log(`\nStarted at: ${new Date().toLocaleString()}`);
  console.log(`Output directory: ${DATA_DIR}\n`);

  await fs.ensureDir(DATA_DIR);

  const summary: Record<string, number> = {};

  // Process each category
  for (const [categoryName, subCategories] of Object.entries(ALL_CATEGORIES)) {
    try {
      const data = await scrapeCategory(categoryName, subCategories, DATA_DIR);
      summary[categoryName] = Object.values(data).flat().length;
    } catch (e) {
      console.error(`\n  ERROR in ${categoryName}: ${e}`);
      summary[categoryName] = 0;
    }
  }

  // Create master index
  const index = {
    generatedAt: new Date().toISOString(),
    source: 'poe2db.tw',
    language: 'ru',
    categories: summary,
    totalItems: Object.values(summary).reduce((a, b) => a + b, 0),
    totalRequests,
    failedRequests,
  };

  await fs.writeJson(path.join(DATA_DIR, '_index.json'), index, { spaces: 2 });

  // Final summary
  const elapsed = ((Date.now() - startTime) / 1000 / 60).toFixed(1);

  console.log('\n\n' + '═'.repeat(60));
  console.log('                    SCRAPING COMPLETE!');
  console.log('═'.repeat(60));
  console.log(`\nTime elapsed: ${elapsed} minutes`);
  console.log(`Total requests: ${totalRequests}`);
  console.log(`Failed requests: ${failedRequests}`);
  console.log(`\nData saved to: ${DATA_DIR}`);
  console.log('\nSummary by category:');

  let total = 0;
  for (const [cat, count] of Object.entries(summary)) {
    console.log(`  ${cat}: ${count} items`);
    total += count;
  }
  console.log(`\nTOTAL: ${total} items`);
}

main().catch(console.error);
