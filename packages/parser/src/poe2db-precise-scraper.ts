/**
 * POE2DB.tw Precise Scraper
 * Uses specific URL patterns for each category to get exact item pages
 */
import * as cheerio from 'cheerio';
import fs from 'fs-extra';
import path from 'path';

const BASE_URL = 'https://poe2db.tw';
const DATA_DIR = path.join(process.cwd(), 'data', 'poe2db_complete');
const DELAY_MS = 400;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function fetchPage(url: string, retries = 3): Promise<string | null> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
        }
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (e) {
      if (i < retries - 1) await delay(2000 * (i + 1));
    }
  }
  return null;
}

// ============================================================================
// ITEM DATA EXTRACTION
// ============================================================================

interface ItemData {
  id: string;
  name: string;
  nameEn?: string;
  category: string;
  subCategory: string;
  url: string;
  iconUrl?: string;
  itemClass?: string;
  baseType?: string;
  properties: Record<string, string>;
  requirements?: Record<string, number>;
  implicitMods?: string[];
  explicitMods?: string[];
  description?: string;
  flavourText?: string;
  tags?: string[];
  levelStats?: Record<string, string>[];
}

async function parseItemPage(url: string, category: string, subCategory: string): Promise<ItemData | null> {
  const fullUrl = url.startsWith('http') ? url : `${BASE_URL}${url}`;
  const html = await fetchPage(fullUrl);
  if (!html) return null;

  const $ = cheerio.load(html);

  const item: ItemData = {
    id: url.replace(`${BASE_URL}`, '').replace('/ru/', '').replace(/\//g, '_'),
    name: '',
    category,
    subCategory,
    url: fullUrl,
    properties: {},
  };

  // Name from h1
  const h1 = $('h1').first();
  // Get text content excluding small tags
  item.name = h1.clone().find('small').remove().end().text().trim();

  // English name
  const smallText = h1.find('small').text().trim();
  if (smallText) item.nameEn = smallText;

  // Icon - look for item images
  $('img').each((_, img) => {
    const src = $(img).attr('src') || '';
    if ((src.includes('cdn.poe2db.tw') || src.includes('Art/2D')) &&
        !src.includes('logo') && !src.includes('flag') && !src.includes('icon')) {
      if (!item.iconUrl) {
        item.iconUrl = src.startsWith('http') ? src : `${BASE_URL}${src}`;
      }
    }
  });

  // Properties from definition lists or tables
  $('dl').each((_, dl) => {
    $(dl).find('dt').each((i, dt) => {
      const key = $(dt).text().trim().replace(':', '');
      const dd = $(dt).next('dd');
      const value = dd.text().trim();
      if (key && value) {
        item.properties[key] = value;
      }
    });
  });

  // Properties from key-value tables
  $('table').each((_, table) => {
    $(table).find('tr').each((_, row) => {
      const cells = $(row).find('th, td');
      if (cells.length === 2) {
        const key = $(cells[0]).text().trim().replace(':', '');
        const value = $(cells[1]).text().trim();
        if (key && value && key.length < 50) {
          item.properties[key] = value;
        }
      }
    });
  });

  // Stats table with levels (for gems)
  $('table').each((_, table) => {
    const headers: string[] = [];
    $(table).find('thead th, tr:first-child th').each((_, th) => {
      headers.push($(th).text().trim());
    });

    if (headers.includes('Уровень') || headers.includes('Level') || headers.includes('Ур.')) {
      item.levelStats = [];
      $(table).find('tbody tr, tr:not(:first-child)').each((_, row) => {
        const rowData: Record<string, string> = {};
        $(row).find('td').each((i, td) => {
          if (headers[i]) {
            rowData[headers[i]] = $(td).text().trim();
          }
        });
        if (Object.keys(rowData).length > 0) {
          item.levelStats!.push(rowData);
        }
      });
    }
  });

  // Mods
  item.implicitMods = [];
  item.explicitMods = [];

  // Look for mod sections by class or structure
  $('.mod-group, .implicit-mods, [class*="implicit"]').find('span, div, li').each((_, el) => {
    const text = $(el).text().trim();
    if (text && text.length > 3 && text.length < 300) {
      item.implicitMods!.push(text);
    }
  });

  $('.mod-group, .explicit-mods, [class*="explicit"]').find('span, div, li').each((_, el) => {
    const text = $(el).text().trim();
    if (text && text.length > 3 && text.length < 300 && !item.implicitMods!.includes(text)) {
      item.explicitMods!.push(text);
    }
  });

  // Also look for mods in list items within item boxes
  $('.item-box li, .item-mods li').each((_, li) => {
    const text = $(li).text().trim();
    if (text && text.length > 3 && text.length < 300) {
      if (!item.explicitMods!.includes(text) && !item.implicitMods!.includes(text)) {
        item.explicitMods!.push(text);
      }
    }
  });

  // Description
  const desc = $('p.description, .skill-description, .item-description').first().text().trim();
  if (desc) item.description = desc;

  // Flavour text (usually italic or special class)
  const flavour = $('.flavour-text, .flavour, em.italic').first().text().trim();
  if (flavour && flavour.length > 5) item.flavourText = flavour;

  // Tags
  item.tags = [];
  $('.tag, .gem-tag, .label, .badge').each((_, el) => {
    const tag = $(el).text().trim();
    if (tag && tag.length < 50 && !tag.includes('\n')) {
      item.tags!.push(tag);
    }
  });

  // Requirements from body text
  const bodyText = $('body').text();

  item.requirements = {};
  const lvlMatch = bodyText.match(/(?:Требуемый уровень|Required Level|Уровень)[:\s]+(\d+)/i);
  if (lvlMatch) item.requirements.level = parseInt(lvlMatch[1]);

  const strMatch = bodyText.match(/(?:Сила|Strength)[:\s]+(\d+)/i);
  if (strMatch) item.requirements.str = parseInt(strMatch[1]);

  const dexMatch = bodyText.match(/(?:Ловкость|Dexterity)[:\s]+(\d+)/i);
  if (dexMatch) item.requirements.dex = parseInt(dexMatch[1]);

  const intMatch = bodyText.match(/(?:Интеллект|Intelligence)[:\s]+(\d+)/i);
  if (intMatch) item.requirements.int = parseInt(intMatch[1]);

  // Clean up empty arrays/objects
  if (!item.implicitMods?.length) delete item.implicitMods;
  if (!item.explicitMods?.length) delete item.explicitMods;
  if (!item.tags?.length) delete item.tags;
  if (!item.levelStats?.length) delete item.levelStats;
  if (!Object.keys(item.requirements || {}).length) delete item.requirements;

  return item;
}

// ============================================================================
// GET ITEM LINKS FROM CATEGORY PAGES
// ============================================================================

async function getItemLinksFromCategory(url: string, category: string): Promise<string[]> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  if (!html) return [];

  const $ = cheerio.load(html);
  const links: string[] = [];
  const seen = new Set<string>();

  // Skip patterns - these are category/navigation links, not item pages
  const skipPatterns = [
    // Categories
    'Skill_Gems', 'Support_Gems', 'Spirit_Gems', 'Meta_Gems',
    'Items', 'Gem', 'Modifiers', 'Unique_item',
    'One_Hand', 'Two_Hand', 'Body_Armour',
    'Claws', 'Daggers', 'Wands', 'Bows', 'Staves', 'Shields',
    'Helmets', 'Gloves', 'Boots', 'Amulets', 'Rings', 'Belts',
    'Quivers', 'Sceptres', 'Flails', 'Quarterstaves', 'Crossbows',
    'Spears', 'Foci', 'Bucklers', 'Life_Flasks', 'Mana_Flasks',
    'Charms', 'Jewels', 'Flasks', 'Stackable_Currency', 'Currency',
    'Waystones', 'Tablet', 'Map_Fragment', 'Breachstone',
    'Ascendancy', 'Monster', 'Boss', 'Quest', 'Act_', 'Npc',
    'passive-skill-tree', 'atlas-skill-tree',
    // Navigation
    'Category', 'Search', 'Login', 'Register', 'Special:',
    'User:', 'Help:', 'Template:',
    // Language
    '/tw/', '/cn/', '/us/', '/kr/', '/jp/', '/pt/', '/th/', '/fr/', '/de/', '/sp/',
  ];

  $('a').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    if (!href.startsWith('/ru/')) return;
    if (seen.has(href)) return;
    if (href.includes('?') || href.includes('#')) return;

    // Check if this matches a skip pattern
    for (const pattern of skipPatterns) {
      // Skip if URL is exactly a category URL
      if (href === `/ru/${pattern}`) return;
      // Skip if URL contains pattern at start of path (after /ru/)
      if (href.startsWith(`/ru/${pattern}/`) && href.split('/').length <= 3) return;
    }

    // Must be an item page - usually has a unique name after /ru/
    const parts = href.split('/');
    if (parts.length < 3) return;

    const itemName = parts[2];
    // Skip if item name matches category name
    if (skipPatterns.includes(itemName)) return;

    seen.add(href);
    links.push(href);
  });

  return links;
}

// ============================================================================
// CATEGORY DEFINITIONS
// ============================================================================

const CATEGORIES: Record<string, Record<string, string>> = {
  gems: {
    skill_gems: '/ru/Skill_Gems',
    support_gems: '/ru/Support_Gems',
    spirit_gems: '/ru/Spirit_Gems',
  },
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
  weapons_2h: {
    bows: '/ru/Bows',
    staves: '/ru/Staves',
    two_hand_swords: '/ru/Two_Hand_Swords',
    two_hand_axes: '/ru/Two_Hand_Axes',
    two_hand_maces: '/ru/Two_Hand_Maces',
    quarterstaves: '/ru/Quarterstaves',
    crossbows: '/ru/Crossbows',
  },
  offhand: {
    quivers: '/ru/Quivers',
    shields: '/ru/Shields',
    bucklers: '/ru/Bucklers',
    foci: '/ru/Foci',
  },
  armour: {
    helmets: '/ru/Helmets',
    body_armours: '/ru/Body_Armours',
    gloves: '/ru/Gloves',
    boots: '/ru/Boots',
  },
  accessories: {
    amulets: '/ru/Amulets',
    rings: '/ru/Rings',
    belts: '/ru/Belts',
  },
  consumables: {
    life_flasks: '/ru/Life_Flasks',
    mana_flasks: '/ru/Mana_Flasks',
    charms: '/ru/Charms',
  },
  jewels: {
    jewels: '/ru/Jewels',
  },
  uniques: {
    unique_items: '/ru/Unique_item',
  },
  currency: {
    currency: '/ru/Stackable_Currency',
    socketable: '/ru/Socketable',
    runes: '/ru/Rune',
    essences: '/ru/Essence',
  },
  maps: {
    waystones: '/ru/Waystones',
    map_fragments: '/ru/Map_Fragments',
  },
};

// ============================================================================
// MAIN
// ============================================================================

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║         POE2DB.tw PRECISE DATABASE SCRAPER                 ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  await fs.ensureDir(DATA_DIR);

  const summary: Record<string, number> = {};
  let totalItems = 0;
  let categoryNum = 0;
  const totalCategories = Object.keys(CATEGORIES).length;

  for (const [categoryName, subCategories] of Object.entries(CATEGORIES)) {
    categoryNum++;
    console.log(`\n[${categoryNum}/${totalCategories}] ${categoryName.toUpperCase()}`);
    console.log('-'.repeat(50));

    const categoryDir = path.join(DATA_DIR, categoryName);
    await fs.ensureDir(categoryDir);

    let categoryTotal = 0;
    const categoryData: Record<string, ItemData[]> = {};

    for (const [subName, url] of Object.entries(subCategories)) {
      console.log(`  [${subName}]`);

      await delay(DELAY_MS);
      const links = await getItemLinksFromCategory(url, subName);
      console.log(`    Found ${links.length} item links`);

      const items: ItemData[] = [];
      let processed = 0;

      for (const link of links) {
        await delay(DELAY_MS);
        const item = await parseItemPage(link, categoryName, subName);
        if (item && item.name && item.name.length > 1) {
          items.push(item);
        }

        processed++;
        if (processed % 20 === 0 || processed === links.length) {
          process.stdout.write(`\r    Processed: ${processed}/${links.length}, Got: ${items.length}`);
        }
      }

      console.log(`\n    Completed: ${items.length} items`);

      categoryData[subName] = items;
      categoryTotal += items.length;

      // Save subcategory file
      await fs.writeJson(
        path.join(categoryDir, `${subName}.json`),
        items,
        { spaces: 2 }
      );
    }

    // Save combined category file
    const allItems = Object.values(categoryData).flat();
    await fs.writeJson(
      path.join(categoryDir, '_all.json'),
      allItems,
      { spaces: 2 }
    );

    summary[categoryName] = categoryTotal;
    totalItems += categoryTotal;
    console.log(`  Category total: ${categoryTotal}`);
  }

  // Create index
  const index = {
    generatedAt: new Date().toISOString(),
    source: 'poe2db.tw',
    language: 'ru',
    categories: summary,
    totalItems,
  };

  await fs.writeJson(path.join(DATA_DIR, '_index.json'), index, { spaces: 2 });

  // Summary
  console.log('\n' + '═'.repeat(60));
  console.log('                    COMPLETE!');
  console.log('═'.repeat(60));
  console.log(`\nData saved to: ${DATA_DIR}`);
  console.log('\nSummary:');
  for (const [cat, count] of Object.entries(summary)) {
    console.log(`  ${cat}: ${count}`);
  }
  console.log(`\nTOTAL: ${totalItems} items`);
}

main().catch(console.error);
