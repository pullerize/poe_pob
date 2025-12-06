/**
 * POE2DB.tw Cache Scraper
 * Extracts data from cache/hover endpoints
 */
import * as cheerio from 'cheerio';
import fs from 'fs-extra';
import path from 'path';

const BASE_URL = 'https://poe2db.tw';
const DATA_DIR = path.join(process.cwd(), 'data', 'poe2db_complete');
const DELAY_MS = 100; // Can be faster since we're hitting cache

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function fetchText(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': '*/*',
      }
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

// Pages to scrape for hover URLs
const PAGES = [
  // Gems
  '/ru/Skill_Gems',
  '/ru/Support_Gems',
  '/ru/Spirit_Gems',
  '/ru/Meta_Gems',

  // Weapons
  '/ru/Claws',
  '/ru/Daggers',
  '/ru/Wands',
  '/ru/One_Hand_Swords',
  '/ru/One_Hand_Axes',
  '/ru/One_Hand_Maces',
  '/ru/Sceptres',
  '/ru/Spears',
  '/ru/Flails',
  '/ru/Bows',
  '/ru/Staves',
  '/ru/Two_Hand_Swords',
  '/ru/Two_Hand_Axes',
  '/ru/Two_Hand_Maces',
  '/ru/Quarterstaves',
  '/ru/Crossbows',

  // Armour
  '/ru/Helmets',
  '/ru/Body_Armours',
  '/ru/Gloves',
  '/ru/Boots',
  '/ru/Shields',
  '/ru/Bucklers',
  '/ru/Foci',

  // Accessories
  '/ru/Amulets',
  '/ru/Rings',
  '/ru/Belts',
  '/ru/Quivers',

  // Flasks & Charms
  '/ru/Life_Flasks',
  '/ru/Mana_Flasks',
  '/ru/Charms',

  // Jewels
  '/ru/Jewels',

  // Uniques
  '/ru/Unique_item',

  // Currency
  '/ru/Stackable_Currency',
  '/ru/Socketable',
  '/ru/Rune',
  '/ru/Soul_Core',
  '/ru/Omen',
  '/ru/Essence',
  '/ru/Catalysts',

  // Modifiers
  '/ru/Modifiers',
  '/ru/Crafting',

  // Maps
  '/ru/Waystones',
  '/ru/Tablet',
  '/ru/Map_Fragments',

  // Passives
  '/ru/Ascendancy_class',
];

interface CacheData {
  url: string;
  type: string;
  content: string;
  parsed: Record<string, any>;
}

async function extractHoverUrls(pageUrl: string): Promise<{ url: string; type: string }[]> {
  const html = await fetchText(`${BASE_URL}${pageUrl}`);
  if (!html) return [];

  const urls: { url: string; type: string }[] = [];
  const seen = new Set<string>();

  // Extract all data-hover attributes
  const matches = html.matchAll(/data-hover="([^"]+)"/g);
  for (const match of matches) {
    const url = match[1];
    if (seen.has(url)) continue;
    seen.add(url);

    // Determine type from URL
    let type = 'unknown';
    if (url.includes('GemEffects')) type = 'gem';
    else if (url.includes('BaseItemTypes')) type = 'base_item';
    else if (url.includes('UniqueItems')) type = 'unique';
    else if (url.includes('Mods')) type = 'mod';
    else if (url.includes('KeywordPopups')) type = 'keyword';
    else if (url.includes('PassiveSkills')) type = 'passive';
    else if (url.includes('Stats')) type = 'stat';
    else if (url.includes('Monsters')) type = 'monster';
    else if (url.includes('Currency')) type = 'currency';
    else if (url.includes('Ascendancy')) type = 'ascendancy';

    urls.push({ url, type });
  }

  return urls;
}

function parseHoverHtml(html: string): Record<string, any> {
  const $ = cheerio.load(html);
  const data: Record<string, any> = {};

  // Get title/name
  data.name = $('h5.card-header, .card-header').first().text().trim();

  // Parse table rows
  $('table tr').each((_, row) => {
    const th = $(row).find('th').text().trim();
    const td = $(row).find('td').text().trim();
    if (th && td) {
      data[th] = td;
    }
  });

  // Get all text content
  data.rawText = $('body').text().trim().substring(0, 2000);

  // Get any mod values
  data.modValues = [];
  $('.mod-value').each((_, el) => {
    data.modValues.push($(el).text().trim());
  });

  // Get badges
  data.tags = [];
  $('.badge').each((_, el) => {
    const text = $(el).text().trim();
    if (text) data.tags.push(text);
  });

  return data;
}

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║         POE2DB.tw CACHE DATA SCRAPER                       ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  await fs.ensureDir(DATA_DIR);

  // Collect all hover URLs from all pages
  console.log('Phase 1: Collecting hover URLs from all pages...\n');

  const allUrls: Map<string, { url: string; type: string; pages: string[] }> = new Map();

  for (let i = 0; i < PAGES.length; i++) {
    const page = PAGES[i];
    process.stdout.write(`\r  [${i + 1}/${PAGES.length}] ${page}`);

    await delay(DELAY_MS);
    const urls = await extractHoverUrls(page);

    for (const { url, type } of urls) {
      if (allUrls.has(url)) {
        allUrls.get(url)!.pages.push(page);
      } else {
        allUrls.set(url, { url, type, pages: [page] });
      }
    }
  }

  console.log(`\n\n  Total unique URLs: ${allUrls.size}`);

  // Group by type
  const byType: Record<string, string[]> = {};
  for (const { url, type } of allUrls.values()) {
    if (!byType[type]) byType[type] = [];
    byType[type].push(url);
  }

  console.log('\n  By type:');
  for (const [type, urls] of Object.entries(byType)) {
    console.log(`    ${type}: ${urls.length}`);
  }

  // Phase 2: Download all cache data
  console.log('\n\nPhase 2: Downloading cache data...\n');

  const cacheData: Record<string, CacheData[]> = {};

  for (const [type, urls] of Object.entries(byType)) {
    console.log(`  [${type}] Downloading ${urls.length} items...`);
    cacheData[type] = [];

    let downloaded = 0;
    for (const url of urls) {
      await delay(DELAY_MS / 2); // Can go faster for cache

      const fullUrl = url.startsWith('http') ? url : `${BASE_URL}${url}`;
      const html = await fetchText(fullUrl);

      if (html) {
        const parsed = parseHoverHtml(html);
        cacheData[type].push({
          url,
          type,
          content: html,
          parsed,
        });
      }

      downloaded++;
      if (downloaded % 50 === 0 || downloaded === urls.length) {
        process.stdout.write(`\r    Downloaded: ${downloaded}/${urls.length}`);
      }
    }

    console.log(`\n    Got: ${cacheData[type].length} items`);

    // Save type file
    await fs.writeJson(
      path.join(DATA_DIR, `cache_${type}.json`),
      cacheData[type].map(d => ({
        url: d.url,
        ...d.parsed,
      })),
      { spaces: 2 }
    );
  }

  // Create index
  const index = {
    generatedAt: new Date().toISOString(),
    source: 'poe2db.tw/cache',
    language: 'ru',
    counts: Object.fromEntries(
      Object.entries(cacheData).map(([type, items]) => [type, items.length])
    ),
    totalItems: Object.values(cacheData).reduce((sum, items) => sum + items.length, 0),
  };

  await fs.writeJson(path.join(DATA_DIR, '_index.json'), index, { spaces: 2 });

  // Summary
  console.log('\n' + '═'.repeat(60));
  console.log('                    COMPLETE!');
  console.log('═'.repeat(60));
  console.log(`\nData saved to: ${DATA_DIR}`);
  console.log('\nSummary:');
  for (const [type, count] of Object.entries(index.counts)) {
    console.log(`  ${type}: ${count}`);
  }
  console.log(`\nTOTAL: ${index.totalItems} items`);
}

main().catch(console.error);
