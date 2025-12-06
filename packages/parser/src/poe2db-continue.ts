/**
 * POE2DB.tw Scraper - Continuation Script
 * Continues from step 8 (Unique Items)
 */
import * as cheerio from 'cheerio';
import fs from 'fs-extra';
import path from 'path';

const BASE_URL = 'https://poe2db.tw';
const DATA_DIR = path.join(process.cwd(), 'data', 'poe2db');
const DELAY_MS = 700;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function fetchPage(url: string, retries = 3): Promise<string> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
          'Cache-Control': 'no-cache',
        }
      });
      if (!response.ok) {
        console.log(`  HTTP ${response.status} for ${url}`);
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.text();
    } catch (e) {
      console.log(`  Retry ${i + 1}/${retries} for ${url}: ${e}`);
      await delay(2000 * (i + 1));
    }
  }
  throw new Error(`Failed to fetch ${url}`);
}

// Correct URLs based on poe2db.tw structure
const CATEGORIES = {
  // Unique items - singular form
  uniqueItems: '/ru/Unique_item',

  // Modifiers
  modifiers: '/ru/Modifiers',

  // Passives
  passiveSkillTree: '/ru/passive-skill-tree/',
  atlasPassives: '/ru/atlas-skill-tree/',

  // Currency and misc
  currency: '/ru/Currency',
  jewels: '/ru/Jewels',
  charms: '/ru/Charms',

  // Classes
  classes: '/ru/Classes',
};

interface ParsedItem {
  id: string;
  name: string;
  category: string;
  url: string;
  data: Record<string, any>;
}

async function parseListPage(url: string, category: string): Promise<{ name: string; url: string }[]> {
  console.log(`  Fetching: ${BASE_URL}${url}`);
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);
  const items: { name: string; url: string }[] = [];
  const seen = new Set<string>();

  // Find all item links
  $('a').each((_, el) => {
    const href = $(el).attr('href');
    const name = $(el).text().trim();

    if (href && name && name.length > 1 && href.startsWith('/ru/') && !seen.has(href)) {
      // Filter out navigation/category links
      const skipPatterns = [
        '/ru/Modifiers', '/ru/Items', '/ru/Gem', '/ru/passive-skill-tree',
        '/ru/atlas-skill-tree', '/ru/Classes', '/ru/Currency', '/ru/Unique_item',
        '/ru/Skill_Gems', '/ru/Support_Gems', '/ru/Spirit_Gems',
        'Category', 'Search', 'Login', 'Register'
      ];

      const shouldSkip = skipPatterns.some(p => href.includes(p) && href.length < p.length + 10);

      if (!shouldSkip && !href.includes('?') && !href.includes('#')) {
        seen.add(href);
        items.push({ name, url: href });
      }
    }
  });

  console.log(`  Found ${items.length} items in ${category}`);
  return items;
}

async function parseGenericPage(url: string): Promise<Record<string, any>> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);
  const data: Record<string, any> = {};

  // Name
  data.name = $('h1').first().text().trim();

  // Try to get English name
  const enNameEl = $('h1 small, .en-name, [lang="en"]');
  if (enNameEl.length) {
    data.nameEn = enNameEl.text().trim();
  }

  // Icon
  const icon = $('img[src*="cdn"], img[src*="item"], img[src*="skill"], img[src*="gem"]').first();
  if (icon.length) {
    data.iconUrl = icon.attr('src');
  }

  // Parse all tables
  data.tables = [];
  $('table').each((tableIdx, table) => {
    const tableData: { headers: string[]; rows: string[][] } = { headers: [], rows: [] };

    $(table).find('thead th, tr:first-child th').each((_, th) => {
      tableData.headers.push($(th).text().trim());
    });

    $(table).find('tbody tr, tr:not(:first-child)').each((_, row) => {
      const rowData: string[] = [];
      $(row).find('td').each((_, td) => {
        rowData.push($(td).text().trim());
      });
      if (rowData.length > 0) {
        tableData.rows.push(rowData);
      }
    });

    if (tableData.rows.length > 0) {
      data.tables.push(tableData);
    }
  });

  // Parse description/stats text
  const mainContent = $('main, .content, article, .item-box, .gem-box').first();
  if (mainContent.length) {
    data.description = mainContent.find('p, .description').map((_, el) => $(el).text().trim()).get().join('\n');
  }

  // Extract mod lines
  data.mods = [];
  $('.mod, .item-mod, .explicit, .implicit, [class*="mod"]').each((_, el) => {
    const mod = $(el).text().trim();
    if (mod && mod.length > 3 && !mod.includes('navigation')) {
      data.mods.push(mod);
    }
  });

  // Stats from lists
  data.stats = [];
  $('li, .stat').each((_, el) => {
    const text = $(el).text().trim();
    if (text && (text.includes('%') || text.includes('+') || text.includes('-')) && text.length < 200) {
      data.stats.push(text);
    }
  });

  // Tags
  data.tags = [];
  $('.tag, .label, .badge').each((_, el) => {
    const tag = $(el).text().trim();
    if (tag && tag.length < 50) {
      data.tags.push(tag);
    }
  });

  return data;
}

async function scrapeCategory(
  categoryName: string,
  url: string,
  parseFunc: (url: string) => Promise<Record<string, any>>
): Promise<ParsedItem[]> {
  console.log(`\nScraping ${categoryName}...`);

  let items: { name: string; url: string }[] = [];
  try {
    items = await parseListPage(url, categoryName);
  } catch (e) {
    console.log(`  Failed to get list page: ${e}`);
    return [];
  }

  const results: ParsedItem[] = [];

  let processed = 0;
  for (const item of items) {
    try {
      await delay(DELAY_MS);
      const data = await parseFunc(item.url);
      results.push({
        id: item.url.replace('/ru/', '').replace(/\//g, '_'),
        name: item.name,
        category: categoryName,
        url: `${BASE_URL}${item.url}`,
        data,
      });
      processed++;
      if (processed % 10 === 0) {
        console.log(`  Processed ${processed}/${items.length}`);
      }
    } catch (e) {
      console.log(`  Error parsing ${item.name}: ${e}`);
    }
  }

  console.log(`  Completed ${categoryName}: ${results.length} items`);
  return results;
}

// Scrape a page that might have sub-pages
async function scrapeWithSubPages(
  categoryName: string,
  url: string,
  parseFunc: (url: string) => Promise<Record<string, any>>
): Promise<ParsedItem[]> {
  console.log(`\nScraping ${categoryName} with sub-pages...`);
  console.log(`  Fetching: ${BASE_URL}${url}`);

  let html: string;
  try {
    html = await fetchPage(`${BASE_URL}${url}`);
  } catch (e) {
    console.log(`  Failed to fetch main page: ${e}`);
    return [];
  }

  const $ = cheerio.load(html);
  const results: ParsedItem[] = [];

  // First, get all sub-category links
  const subCategories: { name: string; url: string }[] = [];
  $('a').each((_, el) => {
    const href = $(el).attr('href');
    const name = $(el).text().trim();
    if (href && name && href.startsWith('/ru/') && !href.includes('?')) {
      subCategories.push({ name, url: href });
    }
  });

  console.log(`  Found ${subCategories.length} sub-categories`);

  // Limit to prevent too many requests
  const toProcess = subCategories.slice(0, 100);

  for (const sub of toProcess) {
    try {
      await delay(DELAY_MS);
      const data = await parseFunc(sub.url);
      results.push({
        id: sub.url.replace('/ru/', '').replace(/\//g, '_'),
        name: sub.name,
        category: categoryName,
        url: `${BASE_URL}${sub.url}`,
        data,
      });

      if (results.length % 10 === 0) {
        console.log(`  Processed ${results.length}/${toProcess.length}`);
      }
    } catch (e) {
      // Skip errors silently for sub-pages
    }
  }

  console.log(`  Completed ${categoryName}: ${results.length} items`);
  return results;
}

async function main() {
  console.log('='.repeat(60));
  console.log('POE2DB.tw Scraper - Continuation');
  console.log('='.repeat(60));

  await fs.ensureDir(DATA_DIR);
  const allData: Record<string, any[]> = {};

  // [8/20] Unique Items
  console.log('\n[8/20] UNIQUE ITEMS');
  allData.uniques = await scrapeWithSubPages('uniqueItems', CATEGORIES.uniqueItems, parseGenericPage);
  await fs.writeJson(path.join(DATA_DIR, 'unique_items.json'), allData.uniques, { spaces: 2 });

  // [9/20] Modifiers
  console.log('\n[9/20] MODIFIERS');
  allData.modifiers = await scrapeWithSubPages('modifiers', CATEGORIES.modifiers, parseGenericPage);
  await fs.writeJson(path.join(DATA_DIR, 'modifiers.json'), allData.modifiers, { spaces: 2 });

  // [14/20] Currency
  console.log('\n[14/20] CURRENCY');
  allData.currency = await scrapeCategory('currency', CATEGORIES.currency, parseGenericPage);
  await fs.writeJson(path.join(DATA_DIR, 'currency.json'), allData.currency, { spaces: 2 });

  // [15/20] Jewels
  console.log('\n[15/20] JEWELS');
  allData.jewels = await scrapeCategory('jewels', CATEGORIES.jewels, parseGenericPage);
  await fs.writeJson(path.join(DATA_DIR, 'jewels.json'), allData.jewels, { spaces: 2 });

  // [16/20] Charms
  console.log('\n[16/20] CHARMS');
  allData.charms = await scrapeCategory('charms', CATEGORIES.charms, parseGenericPage);
  await fs.writeJson(path.join(DATA_DIR, 'charms.json'), allData.charms, { spaces: 2 });

  // [18/20] Classes
  console.log('\n[18/20] CLASSES');
  allData.classes = await scrapeCategory('classes', CATEGORIES.classes, parseGenericPage);
  await fs.writeJson(path.join(DATA_DIR, 'classes.json'), allData.classes, { spaces: 2 });

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('SCRAPING COMPLETE!');
  console.log('='.repeat(60));
  console.log('\nSummary:');
  for (const [key, items] of Object.entries(allData)) {
    if (Array.isArray(items)) {
      console.log(`  ${key}: ${items.length} items`);
    }
  }
}

main().catch(console.error);
