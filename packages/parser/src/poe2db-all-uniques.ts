/**
 * POE2DB.tw Scraper - All Unique Items
 * Scrapes all 391 unique items
 */
import * as cheerio from 'cheerio';
import fs from 'fs-extra';
import path from 'path';

const BASE_URL = 'https://poe2db.tw';
const DATA_DIR = path.join(process.cwd(), 'data', 'poe2db');
const DELAY_MS = 500;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function fetchPage(url: string, retries = 3): Promise<string> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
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

interface UniqueItem {
  id: string;
  name: string;
  nameEn?: string;
  category: string;
  url: string;
  iconUrl?: string;
  baseType?: string;
  itemClass?: string;
  requirements?: Record<string, number>;
  implicitMods?: string[];
  explicitMods?: string[];
  flavourText?: string;
  stats?: Record<string, string>;
}

async function parseUniquePage(url: string): Promise<Partial<UniqueItem>> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);
  const data: Partial<UniqueItem> = {};

  // Name
  const h1 = $('h1').first();
  data.name = h1.contents().filter((_, el) => el.type === 'text').text().trim() || h1.text().trim();

  // English name (usually in small tag)
  const smallText = h1.find('small').text().trim();
  if (smallText) {
    data.nameEn = smallText;
  }

  // Icon
  const icon = $('img[src*="cdn"], img[src*="item"], img[class*="item"]').first();
  if (icon.length && icon.attr('src')) {
    data.iconUrl = icon.attr('src');
  }

  // Parse item stats from item-box or similar
  data.stats = {};
  data.implicitMods = [];
  data.explicitMods = [];

  // Look for mod sections
  $('.implicitMod, .implicit-mod, [class*="implicit"]').each((_, el) => {
    const mod = $(el).text().trim();
    if (mod && mod.length > 3) {
      data.implicitMods!.push(mod);
    }
  });

  $('.explicitMod, .explicit-mod, [class*="explicit"]').each((_, el) => {
    const mod = $(el).text().trim();
    if (mod && mod.length > 3) {
      data.explicitMods!.push(mod);
    }
  });

  // Parse tables for stats
  $('table').each((_, table) => {
    $(table).find('tr').each((_, row) => {
      const cells = $(row).find('td, th');
      if (cells.length >= 2) {
        const key = $(cells[0]).text().trim();
        const value = $(cells[1]).text().trim();
        if (key && value && key.length < 50) {
          data.stats![key] = value;
        }
      }
    });
  });

  // Flavour text
  const flavour = $('.flavourText, .flavour-text, em, .italic').first();
  if (flavour.length) {
    data.flavourText = flavour.text().trim();
  }

  // Requirements
  data.requirements = {};
  const text = $('body').text();

  const reqLvl = text.match(/Требуемый уровень[:\s]+(\d+)/i) || text.match(/Level[:\s]+(\d+)/i);
  if (reqLvl) data.requirements.level = parseInt(reqLvl[1]);

  const reqStr = text.match(/Сила[:\s]+(\d+)/i) || text.match(/Strength[:\s]+(\d+)/i);
  if (reqStr) data.requirements.str = parseInt(reqStr[1]);

  const reqDex = text.match(/Ловкость[:\s]+(\d+)/i) || text.match(/Dexterity[:\s]+(\d+)/i);
  if (reqDex) data.requirements.dex = parseInt(reqDex[1]);

  const reqInt = text.match(/Интеллект[:\s]+(\d+)/i) || text.match(/Intelligence[:\s]+(\d+)/i);
  if (reqInt) data.requirements.int = parseInt(reqInt[1]);

  // Item class
  const classMatch = text.match(/Item Class[:\s]+([^\n]+)/i) ||
                     text.match(/Класс предмета[:\s]+([^\n]+)/i);
  if (classMatch) data.itemClass = classMatch[1].trim();

  return data;
}

async function getAllUniqueLinks(): Promise<{ name: string; url: string; category: string }[]> {
  console.log('Fetching unique items list...');
  const html = await fetchPage(`${BASE_URL}/ru/Unique_item`);
  const $ = cheerio.load(html);

  const items: { name: string; url: string; category: string }[] = [];
  const seen = new Set<string>();

  // Skip these patterns
  const skipPatterns = [
    '/ru/Unique_item', '/ru/Items', '/ru/Gem', '/ru/Modifiers',
    '/ru/Currency', '/ru/Skill_Gems', '/ru/Support_Gems',
    '/ru/passive-skill-tree', '/ru/atlas-skill-tree',
    'Category', 'Search', 'Login', 'Register', 'Special:',
    '/ru/One_Hand', '/ru/Two_Hand', '/ru/Body_Armour',
    '/ru/Helmets', '/ru/Gloves', '/ru/Boots', '/ru/Shields',
    '/ru/Amulets', '/ru/Rings', '/ru/Belts', '/ru/Quivers',
    '/ru/Weapon', '/ru/Armour', '/ru/Other', '/ru/Jewels'
  ];

  // Determine current section
  let currentCategory = 'unknown';

  $('h2, h3, h4').each((_, header) => {
    const headerText = $(header).text().toLowerCase();
    if (headerText.includes('weapon') || headerText.includes('оружие')) {
      currentCategory = 'weapon';
    } else if (headerText.includes('armour') || headerText.includes('броня')) {
      currentCategory = 'armour';
    } else if (headerText.includes('other') || headerText.includes('другое') || headerText.includes('прочее')) {
      currentCategory = 'other';
    }
  });

  // Get all links
  $('a').each((_, el) => {
    const href = $(el).attr('href');
    const name = $(el).text().trim();

    if (!href || !name || name.length < 2) return;
    if (!href.startsWith('/ru/')) return;
    if (seen.has(href)) return;
    if (skipPatterns.some(p => href.includes(p))) return;
    if (href.includes('?') || href.includes('#')) return;

    // Likely a unique item - has Russian text or typical item name format
    seen.add(href);
    items.push({ name, url: href, category: currentCategory });
  });

  console.log(`Found ${items.length} unique item links`);
  return items;
}

async function main() {
  console.log('='.repeat(60));
  console.log('POE2DB.tw - All Unique Items Scraper');
  console.log('='.repeat(60));

  await fs.ensureDir(DATA_DIR);

  const links = await getAllUniqueLinks();
  const results: UniqueItem[] = [];

  console.log(`\nProcessing ${links.length} unique items...`);

  for (let i = 0; i < links.length; i++) {
    const item = links[i];
    try {
      await delay(DELAY_MS);
      const data = await parseUniquePage(item.url);

      results.push({
        id: item.url.replace('/ru/', '').replace(/\//g, '_'),
        name: data.name || item.name,
        nameEn: data.nameEn,
        category: item.category,
        url: `${BASE_URL}${item.url}`,
        ...data,
      } as UniqueItem);

      if ((i + 1) % 20 === 0) {
        console.log(`  Processed ${i + 1}/${links.length}`);
        // Save intermediate results
        await fs.writeJson(path.join(DATA_DIR, 'unique_items_all.json'), results, { spaces: 2 });
      }
    } catch (e) {
      console.log(`  Error parsing ${item.name}: ${e}`);
    }
  }

  // Final save
  await fs.writeJson(path.join(DATA_DIR, 'unique_items_all.json'), results, { spaces: 2 });

  console.log('\n' + '='.repeat(60));
  console.log('COMPLETE!');
  console.log('='.repeat(60));
  console.log(`Total unique items: ${results.length}`);

  // Stats by category
  const byCategory = results.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  console.log('\nBy category:');
  for (const [cat, count] of Object.entries(byCategory)) {
    console.log(`  ${cat}: ${count}`);
  }
}

main().catch(console.error);
