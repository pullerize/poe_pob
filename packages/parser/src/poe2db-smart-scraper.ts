/**
 * POE2DB.tw Smart Scraper
 * Extracts data directly from category pages (tables/lists)
 * Then fetches individual pages only when needed
 */
import * as cheerio from 'cheerio';
import fs from 'fs-extra';
import path from 'path';

const BASE_URL = 'https://poe2db.tw';
const DATA_DIR = path.join(process.cwd(), 'data', 'poe2db_full');
const DELAY_MS = 500;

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
      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.text();
    } catch (e) {
      console.log(`    Retry ${i + 1}/${retries}: ${e}`);
      await delay(2000 * (i + 1));
    }
  }
  return null;
}

// ============================================================================
// EXTRACT DATA FROM TABLES ON CATEGORY PAGES
// ============================================================================

interface TableItem {
  name: string;
  nameEn?: string;
  url?: string;
  iconUrl?: string;
  [key: string]: any;
}

function parseTable($: cheerio.CheerioAPI, table: cheerio.Element): TableItem[] {
  const items: TableItem[] = [];
  const headers: string[] = [];

  // Get headers
  $(table).find('thead th, tr:first-child th').each((_, th) => {
    headers.push($(th).text().trim().toLowerCase().replace(/\s+/g, '_'));
  });

  // If no headers in thead, try first row
  if (headers.length === 0) {
    $(table).find('tr:first-child td').each((_, td) => {
      headers.push($(td).text().trim().toLowerCase().replace(/\s+/g, '_'));
    });
  }

  // Parse rows
  $(table).find('tbody tr, tr').slice(headers.length > 0 ? 0 : 1).each((_, row) => {
    const cells = $(row).find('td');
    if (cells.length === 0) return;

    const item: TableItem = { name: '' };

    cells.each((i, cell) => {
      const $cell = $(cell);
      const text = $cell.text().trim();
      const link = $cell.find('a').first();
      const img = $cell.find('img').first();

      // First cell usually has name and link
      if (i === 0) {
        item.name = text;
        if (link.length) {
          const href = link.attr('href');
          if (href?.startsWith('/')) {
            item.url = `${BASE_URL}${href}`;
            // Extract English name from URL
            const enName = href.split('/').pop()?.replace(/_/g, ' ');
            if (enName && enName !== text) {
              item.nameEn = enName;
            }
          }
        }
        if (img.length) {
          const src = img.attr('src');
          if (src) {
            item.iconUrl = src.startsWith('http') ? src : `${BASE_URL}${src}`;
          }
        }
      } else if (headers[i]) {
        item[headers[i]] = text;
      } else {
        item[`col_${i}`] = text;
      }
    });

    if (item.name) {
      items.push(item);
    }
  });

  return items;
}

// ============================================================================
// CATEGORY PARSERS
// ============================================================================

async function parseGemCategory(url: string, name: string): Promise<any[]> {
  console.log(`  Fetching ${name} from ${url}...`);
  const html = await fetchPage(`${BASE_URL}${url}`);
  if (!html) return [];

  const $ = cheerio.load(html);
  const gems: any[] = [];

  // Gems are usually in tables
  $('table').each((_, table) => {
    const items = parseTable($, table);
    items.forEach(item => {
      if (item.name && !item.name.includes('Название') && !item.name.includes('Name')) {
        gems.push({
          id: item.nameEn?.replace(/\s+/g, '_') || item.name.replace(/\s+/g, '_'),
          name: item.name,
          nameEn: item.nameEn,
          url: item.url,
          iconUrl: item.iconUrl,
          category: name,
          ...item,
        });
      }
    });
  });

  // Also try to get gems from card layouts
  $('.gem-card, .item-card, [class*="gem"]').each((_, el) => {
    const $el = $(el);
    const name = $el.find('.name, h3, h4').first().text().trim();
    const link = $el.find('a').first().attr('href');
    const icon = $el.find('img').first().attr('src');

    if (name && !gems.find(g => g.name === name)) {
      gems.push({
        id: name.replace(/\s+/g, '_'),
        name,
        url: link ? `${BASE_URL}${link}` : undefined,
        iconUrl: icon,
        category: name,
      });
    }
  });

  console.log(`    Found ${gems.length} gems`);
  return gems;
}

async function parseItemCategory(url: string, categoryName: string): Promise<any[]> {
  console.log(`  Fetching ${categoryName} from ${url}...`);
  const html = await fetchPage(`${BASE_URL}${url}`);
  if (!html) return [];

  const $ = cheerio.load(html);
  const items: any[] = [];

  // Parse all tables
  $('table').each((tableIdx, table) => {
    const tableItems = parseTable($, table);
    tableItems.forEach(item => {
      // Skip header-like rows
      if (!item.name || item.name.includes('Название') || item.name.includes('Name') || item.name.length < 2) {
        return;
      }

      items.push({
        id: (item.nameEn || item.name).replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, ''),
        name: item.name,
        nameEn: item.nameEn,
        url: item.url,
        iconUrl: item.iconUrl,
        category: categoryName,
        properties: { ...item },
      });
    });
  });

  console.log(`    Found ${items.length} items`);
  return items;
}

async function parseUniqueItems(url: string): Promise<any[]> {
  console.log(`  Fetching Unique Items...`);
  const html = await fetchPage(`${BASE_URL}${url}`);
  if (!html) return [];

  const $ = cheerio.load(html);
  const items: any[] = [];
  const seen = new Set<string>();

  // Get all links to unique items
  $('a').each((_, el) => {
    const href = $(el).attr('href');
    const name = $(el).text().trim();

    if (!href || !name || name.length < 2) return;
    if (!href.startsWith('/ru/')) return;
    if (seen.has(href)) return;

    // Skip category links
    const skipPatterns = ['Unique_item', 'Items', 'Weapon', 'Armour', 'Accessory', 'Category'];
    if (skipPatterns.some(p => href.includes(p) && href.split('/').length < 4)) return;

    seen.add(href);

    const img = $(el).find('img').first().attr('src') || $(el).parent().find('img').first().attr('src');

    items.push({
      id: href.replace('/ru/', '').replace(/\//g, '_'),
      name,
      nameEn: href.split('/').pop()?.replace(/_/g, ' '),
      url: `${BASE_URL}${href}`,
      iconUrl: img ? (img.startsWith('http') ? img : `${BASE_URL}${img}`) : undefined,
      category: 'unique',
    });
  });

  console.log(`    Found ${items.length} unique items`);
  return items;
}

async function parseModifiers(url: string): Promise<any[]> {
  console.log(`  Fetching Modifiers...`);
  const html = await fetchPage(`${BASE_URL}${url}`);
  if (!html) return [];

  const $ = cheerio.load(html);
  const mods: any[] = [];

  // Modifiers are usually in tables with tier/effect columns
  $('table').each((_, table) => {
    const items = parseTable($, table);
    items.forEach(item => {
      if (item.name && item.name.length > 2) {
        mods.push({
          id: item.name.slice(0, 50).replace(/\s+/g, '_'),
          ...item,
          category: 'modifier',
        });
      }
    });
  });

  console.log(`    Found ${mods.length} modifiers`);
  return mods;
}

// ============================================================================
// FETCH INDIVIDUAL PAGES FOR DETAILED DATA
// ============================================================================

async function enrichItemWithDetails(item: any): Promise<any> {
  if (!item.url) return item;

  const html = await fetchPage(item.url);
  if (!html) return item;

  const $ = cheerio.load(html);

  // Get description
  const desc = $('p.description, .item-description').first().text().trim();
  if (desc) item.description = desc;

  // Get mods
  item.implicitMods = [];
  item.explicitMods = [];

  $('.implicit, [class*="implicit"]').each((_, el) => {
    const mod = $(el).text().trim();
    if (mod && mod.length > 3) item.implicitMods.push(mod);
  });

  $('.explicit, [class*="explicit"]').each((_, el) => {
    const mod = $(el).text().trim();
    if (mod && mod.length > 3) item.explicitMods.push(mod);
  });

  // Get stats from tables
  $('table tr').each((_, row) => {
    const cells = $(row).find('td');
    if (cells.length >= 2) {
      const key = $(cells[0]).text().trim();
      const val = $(cells[1]).text().trim();
      if (key && val && key.length < 50) {
        item.properties = item.properties || {};
        item.properties[key] = val;
      }
    }
  });

  // Requirements
  const text = $('body').text();
  const lvl = text.match(/(?:Level|Уровень)[:\s]+(\d+)/i);
  if (lvl) {
    item.requirements = item.requirements || {};
    item.requirements.level = parseInt(lvl[1]);
  }

  return item;
}

// ============================================================================
// MAIN SCRAPER
// ============================================================================

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║         POE2DB.tw SMART DATABASE SCRAPER                   ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  await fs.ensureDir(DATA_DIR);

  const allData: Record<string, any[]> = {};

  // === GEMS ===
  console.log('\n[1] GEMS');
  console.log('-'.repeat(40));

  await delay(DELAY_MS);
  allData.skill_gems = await parseGemCategory('/ru/Skill_Gems', 'skill_gem');
  await fs.writeJson(path.join(DATA_DIR, 'skill_gems.json'), allData.skill_gems, { spaces: 2 });

  await delay(DELAY_MS);
  allData.support_gems = await parseGemCategory('/ru/Support_Gems', 'support_gem');
  await fs.writeJson(path.join(DATA_DIR, 'support_gems.json'), allData.support_gems, { spaces: 2 });

  await delay(DELAY_MS);
  allData.spirit_gems = await parseGemCategory('/ru/Spirit_Gems', 'spirit_gem');
  await fs.writeJson(path.join(DATA_DIR, 'spirit_gems.json'), allData.spirit_gems, { spaces: 2 });

  await delay(DELAY_MS);
  allData.meta_gems = await parseGemCategory('/ru/Meta_Gems', 'meta_gem');
  await fs.writeJson(path.join(DATA_DIR, 'meta_gems.json'), allData.meta_gems, { spaces: 2 });

  // === WEAPONS ===
  console.log('\n[2] WEAPONS');
  console.log('-'.repeat(40));

  const weaponCategories = [
    ['claws', '/ru/Claws'],
    ['daggers', '/ru/Daggers'],
    ['wands', '/ru/Wands'],
    ['one_hand_swords', '/ru/One_Hand_Swords'],
    ['one_hand_axes', '/ru/One_Hand_Axes'],
    ['one_hand_maces', '/ru/One_Hand_Maces'],
    ['sceptres', '/ru/Sceptres'],
    ['spears', '/ru/Spears'],
    ['flails', '/ru/Flails'],
    ['bows', '/ru/Bows'],
    ['staves', '/ru/Staves'],
    ['two_hand_swords', '/ru/Two_Hand_Swords'],
    ['two_hand_axes', '/ru/Two_Hand_Axes'],
    ['two_hand_maces', '/ru/Two_Hand_Maces'],
    ['quarterstaves', '/ru/Quarterstaves'],
    ['crossbows', '/ru/Crossbows'],
  ];

  const weapons: any[] = [];
  for (const [name, url] of weaponCategories) {
    await delay(DELAY_MS);
    const items = await parseItemCategory(url, name);
    weapons.push(...items);
  }
  allData.weapons = weapons;
  await fs.writeJson(path.join(DATA_DIR, 'weapons.json'), weapons, { spaces: 2 });

  // === ARMOUR ===
  console.log('\n[3] ARMOUR');
  console.log('-'.repeat(40));

  const armourCategories = [
    ['helmets', '/ru/Helmets'],
    ['body_armours', '/ru/Body_Armours'],
    ['gloves', '/ru/Gloves'],
    ['boots', '/ru/Boots'],
    ['shields', '/ru/Shields'],
    ['bucklers', '/ru/Bucklers'],
    ['foci', '/ru/Foci'],
  ];

  const armour: any[] = [];
  for (const [name, url] of armourCategories) {
    await delay(DELAY_MS);
    const items = await parseItemCategory(url, name);
    armour.push(...items);
  }
  allData.armour = armour;
  await fs.writeJson(path.join(DATA_DIR, 'armour.json'), armour, { spaces: 2 });

  // === ACCESSORIES ===
  console.log('\n[4] ACCESSORIES');
  console.log('-'.repeat(40));

  const accessoryCategories = [
    ['amulets', '/ru/Amulets'],
    ['rings', '/ru/Rings'],
    ['belts', '/ru/Belts'],
    ['quivers', '/ru/Quivers'],
  ];

  const accessories: any[] = [];
  for (const [name, url] of accessoryCategories) {
    await delay(DELAY_MS);
    const items = await parseItemCategory(url, name);
    accessories.push(...items);
  }
  allData.accessories = accessories;
  await fs.writeJson(path.join(DATA_DIR, 'accessories.json'), accessories, { spaces: 2 });

  // === FLASKS & CONSUMABLES ===
  console.log('\n[5] FLASKS & CONSUMABLES');
  console.log('-'.repeat(40));

  await delay(DELAY_MS);
  allData.life_flasks = await parseItemCategory('/ru/Life_Flasks', 'life_flask');
  await delay(DELAY_MS);
  allData.mana_flasks = await parseItemCategory('/ru/Mana_Flasks', 'mana_flask');
  await delay(DELAY_MS);
  allData.charms = await parseItemCategory('/ru/Charms', 'charm');

  await fs.writeJson(path.join(DATA_DIR, 'flasks.json'), [...allData.life_flasks, ...allData.mana_flasks], { spaces: 2 });
  await fs.writeJson(path.join(DATA_DIR, 'charms.json'), allData.charms, { spaces: 2 });

  // === JEWELS ===
  console.log('\n[6] JEWELS');
  console.log('-'.repeat(40));

  await delay(DELAY_MS);
  allData.jewels = await parseItemCategory('/ru/Jewels', 'jewel');
  await fs.writeJson(path.join(DATA_DIR, 'jewels.json'), allData.jewels, { spaces: 2 });

  // === CURRENCY ===
  console.log('\n[7] CURRENCY & CRAFTING');
  console.log('-'.repeat(40));

  const currencyCategories = [
    ['stackable_currency', '/ru/Stackable_Currency'],
    ['socketable', '/ru/Socketable'],
    ['runes', '/ru/Rune'],
    ['soul_cores', '/ru/Soul_Core'],
    ['omens', '/ru/Omen'],
    ['essences', '/ru/Essence'],
  ];

  const currency: any[] = [];
  for (const [name, url] of currencyCategories) {
    await delay(DELAY_MS);
    const items = await parseItemCategory(url, name);
    currency.push(...items);
  }
  allData.currency = currency;
  await fs.writeJson(path.join(DATA_DIR, 'currency.json'), currency, { spaces: 2 });

  // === UNIQUE ITEMS ===
  console.log('\n[8] UNIQUE ITEMS');
  console.log('-'.repeat(40));

  await delay(DELAY_MS);
  allData.uniques = await parseUniqueItems('/ru/Unique_item');
  await fs.writeJson(path.join(DATA_DIR, 'unique_items.json'), allData.uniques, { spaces: 2 });

  // === MODIFIERS ===
  console.log('\n[9] MODIFIERS');
  console.log('-'.repeat(40));

  await delay(DELAY_MS);
  allData.modifiers = await parseModifiers('/ru/Modifiers');
  await fs.writeJson(path.join(DATA_DIR, 'modifiers.json'), allData.modifiers, { spaces: 2 });

  // === MAPS & ENDGAME ===
  console.log('\n[10] MAPS & ENDGAME');
  console.log('-'.repeat(40));

  const mapCategories = [
    ['waystones', '/ru/Waystones'],
    ['tablets', '/ru/Tablet'],
    ['map_fragments', '/ru/Map_Fragments'],
  ];

  const maps: any[] = [];
  for (const [name, url] of mapCategories) {
    await delay(DELAY_MS);
    const items = await parseItemCategory(url, name);
    maps.push(...items);
  }
  allData.maps = maps;
  await fs.writeJson(path.join(DATA_DIR, 'maps.json'), maps, { spaces: 2 });

  // === CREATE INDEX ===
  const index = {
    generatedAt: new Date().toISOString(),
    source: 'poe2db.tw',
    language: 'ru',
    counts: {
      skill_gems: allData.skill_gems?.length || 0,
      support_gems: allData.support_gems?.length || 0,
      spirit_gems: allData.spirit_gems?.length || 0,
      meta_gems: allData.meta_gems?.length || 0,
      weapons: allData.weapons?.length || 0,
      armour: allData.armour?.length || 0,
      accessories: allData.accessories?.length || 0,
      flasks: (allData.life_flasks?.length || 0) + (allData.mana_flasks?.length || 0),
      charms: allData.charms?.length || 0,
      jewels: allData.jewels?.length || 0,
      currency: allData.currency?.length || 0,
      uniques: allData.uniques?.length || 0,
      modifiers: allData.modifiers?.length || 0,
      maps: allData.maps?.length || 0,
    },
    totalItems: 0,
  };

  index.totalItems = Object.values(index.counts).reduce((a, b) => a + b, 0);
  await fs.writeJson(path.join(DATA_DIR, '_index.json'), index, { spaces: 2 });

  // === SUMMARY ===
  console.log('\n' + '═'.repeat(60));
  console.log('                    SCRAPING COMPLETE!');
  console.log('═'.repeat(60));
  console.log(`\nData saved to: ${DATA_DIR}`);
  console.log('\nSummary:');

  for (const [key, count] of Object.entries(index.counts)) {
    console.log(`  ${key}: ${count}`);
  }
  console.log(`\nTOTAL: ${index.totalItems} items`);
}

main().catch(console.error);
