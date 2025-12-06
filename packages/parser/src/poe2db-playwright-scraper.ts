/**
 * POE2DB.tw Playwright Scraper
 * Uses headless browser to render JavaScript and get full data
 */
import { chromium, Browser, Page } from 'playwright';
import fs from 'fs-extra';
import path from 'path';

const BASE_URL = 'https://poe2db.tw';
const DATA_DIR = path.join(process.cwd(), 'data', 'poe2db_complete');
const DELAY_MS = 1000; // Delay between pages

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

let browser: Browser;
let page: Page;

async function initBrowser() {
  browser = await chromium.launch({
    headless: true,
  });
  page = await browser.newPage();
  await page.setViewportSize({ width: 1920, height: 1080 });
}

async function closeBrowser() {
  await browser.close();
}

async function fetchPageContent(url: string): Promise<string | null> {
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    // Wait for tables to render
    await page.waitForTimeout(1000);
    return await page.content();
  } catch (e) {
    console.log(`    Error loading ${url}: ${e}`);
    return null;
  }
}

// ============================================================================
// CATEGORIES TO SCRAPE
// ============================================================================

const CATEGORIES = {
  gems: {
    skill_gems: '/ru/Skill_Gems',
    support_gems: '/ru/Support_Gems',
    spirit_gems: '/ru/Spirit_Gems',
    meta_gems: '/ru/Meta_Gems',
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
  other_items: {
    jewels: '/ru/Jewels',
    uniques: '/ru/Unique_item',
  },
  currency: {
    stackable_currency: '/ru/Stackable_Currency',
    socketable: '/ru/Socketable',
    runes: '/ru/Rune',
    soul_cores: '/ru/Soul_Core',
    omens: '/ru/Omen',
    essences: '/ru/Essence',
    catalysts: '/ru/Catalysts',
  },
  maps: {
    waystones: '/ru/Waystones',
    tablets: '/ru/Tablet',
    map_fragments: '/ru/Map_Fragments',
    breachstones: '/ru/Breachstone',
  },
  modifiers: {
    modifiers: '/ru/Modifiers',
    crafting: '/ru/Crafting',
  },
  character: {
    ascendancy: '/ru/Ascendancy_class',
  },
};

// ============================================================================
// PARSER FUNCTIONS
// ============================================================================

interface ParsedItem {
  id: string;
  name: string;
  nameEn?: string;
  category: string;
  subCategory: string;
  url: string;
  iconUrl?: string;
  properties: Record<string, string>;
  tableData?: Record<string, string>[];
}

async function parseTablePage(url: string, category: string, subCategory: string): Promise<ParsedItem[]> {
  const items: ParsedItem[] = [];

  try {
    await page.goto(`${BASE_URL}${url}`, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(1500); // Wait for JS to render

    // Extract all tables
    const tables = await page.$$('table');

    for (const table of tables) {
      // Get headers
      const headers: string[] = [];
      const headerCells = await table.$$('thead th, tr:first-child th');
      for (const cell of headerCells) {
        const text = await cell.textContent();
        headers.push((text || '').trim().toLowerCase().replace(/\s+/g, '_'));
      }

      // Get rows
      const rows = await table.$$('tbody tr');
      for (const row of rows) {
        const cells = await row.$$('td');
        if (cells.length === 0) continue;

        const item: ParsedItem = {
          id: '',
          name: '',
          category,
          subCategory,
          url: '',
          properties: {},
        };

        for (let i = 0; i < cells.length; i++) {
          const cell = cells[i];
          const text = (await cell.textContent() || '').trim();

          // First cell usually has name and link
          if (i === 0) {
            item.name = text;

            const link = await cell.$('a');
            if (link) {
              const href = await link.getAttribute('href');
              if (href) {
                item.url = `${BASE_URL}${href}`;
                item.id = href.replace('/ru/', '').replace(/\//g, '_');
                // Try to get English name from URL
                const parts = href.split('/');
                if (parts.length > 0) {
                  item.nameEn = parts[parts.length - 1].replace(/_/g, ' ');
                }
              }
            }

            // Icon
            const img = await cell.$('img');
            if (img) {
              const src = await img.getAttribute('src');
              if (src) {
                item.iconUrl = src.startsWith('http') ? src : `${BASE_URL}${src}`;
              }
            }
          } else if (headers[i]) {
            item.properties[headers[i]] = text;
          } else {
            item.properties[`col_${i}`] = text;
          }
        }

        if (item.name && item.name.length > 1 &&
            !item.name.includes('Название') && !item.name.includes('Name')) {
          items.push(item);
        }
      }
    }

    // Also extract from card/grid layouts
    const cards = await page.$$('.item-card, .gem-card, [class*="card"]');
    for (const card of cards) {
      const nameEl = await card.$('.name, h3, h4, .title');
      if (!nameEl) continue;

      const name = (await nameEl.textContent() || '').trim();
      if (!name || items.find(i => i.name === name)) continue;

      const link = await card.$('a');
      const href = link ? await link.getAttribute('href') : null;

      const img = await card.$('img');
      const iconUrl = img ? await img.getAttribute('src') : null;

      items.push({
        id: name.replace(/\s+/g, '_'),
        name,
        category,
        subCategory,
        url: href ? `${BASE_URL}${href}` : '',
        iconUrl: iconUrl || undefined,
        properties: {},
      });
    }

  } catch (e) {
    console.log(`    Error parsing ${url}: ${e}`);
  }

  return items;
}

async function parseItemLinks(url: string): Promise<{ name: string; url: string }[]> {
  const links: { name: string; url: string }[] = [];
  const seen = new Set<string>();

  try {
    await page.goto(`${BASE_URL}${url}`, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(1500);

    const allLinks = await page.$$('a');
    for (const link of allLinks) {
      const href = await link.getAttribute('href');
      const name = (await link.textContent() || '').trim();

      if (!href || !name || name.length < 2) continue;
      if (!href.startsWith('/ru/')) continue;
      if (seen.has(href)) continue;
      if (href.includes('?') || href.includes('#')) continue;

      // Skip category/navigation links
      const skipPatterns = ['Category', 'Search', 'Login', 'Special:'];
      if (skipPatterns.some(p => href.includes(p))) continue;

      seen.add(href);
      links.push({ name, url: href });
    }
  } catch (e) {
    console.log(`    Error getting links from ${url}: ${e}`);
  }

  return links;
}

// ============================================================================
// MAIN SCRAPER
// ============================================================================

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║      POE2DB.tw PLAYWRIGHT SCRAPER (Full JS Rendering)      ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  await fs.ensureDir(DATA_DIR);

  console.log('Starting browser...');
  await initBrowser();

  const allData: Record<string, Record<string, ParsedItem[]>> = {};
  const summary: Record<string, number> = {};

  let categoryNum = 1;
  const totalCategories = Object.keys(CATEGORIES).length;

  for (const [categoryName, subCategories] of Object.entries(CATEGORIES)) {
    console.log(`\n[${ categoryNum}/${totalCategories}] ${categoryName.toUpperCase()}`);
    console.log('-'.repeat(50));

    allData[categoryName] = {};
    const categoryDir = path.join(DATA_DIR, categoryName);
    await fs.ensureDir(categoryDir);

    let categoryTotal = 0;

    for (const [subName, url] of Object.entries(subCategories)) {
      console.log(`  [${subName}] ${url}`);

      await delay(DELAY_MS);
      const items = await parseTablePage(url, categoryName, subName);

      allData[categoryName][subName] = items;
      categoryTotal += items.length;

      console.log(`    Found: ${items.length} items`);

      // Save individual file
      await fs.writeJson(
        path.join(categoryDir, `${subName}.json`),
        items,
        { spaces: 2 }
      );
    }

    // Save category combined file
    const combined = Object.values(allData[categoryName]).flat();
    await fs.writeJson(
      path.join(categoryDir, '_all.json'),
      combined,
      { spaces: 2 }
    );

    summary[categoryName] = categoryTotal;
    console.log(`  Category total: ${categoryTotal}`);

    categoryNum++;
  }

  // Close browser
  console.log('\nClosing browser...');
  await closeBrowser();

  // Create index
  const index = {
    generatedAt: new Date().toISOString(),
    source: 'poe2db.tw',
    language: 'ru',
    method: 'playwright',
    categories: summary,
    totalItems: Object.values(summary).reduce((a, b) => a + b, 0),
  };

  await fs.writeJson(path.join(DATA_DIR, '_index.json'), index, { spaces: 2 });

  // Final summary
  console.log('\n' + '═'.repeat(60));
  console.log('                    SCRAPING COMPLETE!');
  console.log('═'.repeat(60));
  console.log(`\nData saved to: ${DATA_DIR}`);
  console.log('\nSummary:');

  for (const [cat, count] of Object.entries(summary)) {
    console.log(`  ${cat}: ${count}`);
  }
  console.log(`\nTOTAL: ${index.totalItems} items`);
}

main().catch(async (e) => {
  console.error('Fatal error:', e);
  try {
    await closeBrowser();
  } catch {}
  process.exit(1);
});
