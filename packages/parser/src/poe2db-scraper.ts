/**
 * Comprehensive POE2DB.tw Scraper
 * Parses ALL game data from poe2db.tw/ru/
 */
import * as cheerio from 'cheerio';
import fs from 'fs-extra';
import path from 'path';

const BASE_URL = 'https://poe2db.tw';
const DATA_DIR = path.join(process.cwd(), 'data', 'poe2db');
const DELAY_MS = 500; // Delay between requests to be nice to the server

// Helper to delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Fetch with retry
async function fetchPage(url: string, retries = 3): Promise<string> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
        }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (e) {
      console.log(`  Retry ${i + 1}/${retries} for ${url}`);
      await delay(1000 * (i + 1));
    }
  }
  throw new Error(`Failed to fetch ${url}`);
}

// ============================================================================
// CATEGORY DEFINITIONS
// ============================================================================

const CATEGORIES = {
  // Gems
  skillGems: '/ru/Skill_Gems',
  supportGems: '/ru/Support_Gems',
  spiritGems: '/ru/Spirit_Gems',
  metaGems: '/ru/Meta_Gems',

  // Weapons
  oneHandAxes: '/ru/One_Hand_Axes',
  oneHandMaces: '/ru/One_Hand_Maces',
  oneHandSwords: '/ru/One_Hand_Swords',
  claws: '/ru/Claws',
  daggers: '/ru/Daggers',
  sceptres: '/ru/Sceptres',
  wands: '/ru/Wands',
  flails: '/ru/Flails',
  twoHandAxes: '/ru/Two_Hand_Axes',
  twoHandMaces: '/ru/Two_Hand_Maces',
  twoHandSwords: '/ru/Two_Hand_Swords',
  staves: '/ru/Staves',
  quarterstaves: '/ru/Quarterstaves',
  bows: '/ru/Bows',
  crossbows: '/ru/Crossbows',
  spears: '/ru/Spears',

  // Armour
  helmets: '/ru/Helmets',
  bodyArmours: '/ru/Body_Armours',
  gloves: '/ru/Gloves',
  boots: '/ru/Boots',
  shields: '/ru/Shields',
  foci: '/ru/Foci',
  bucklers: '/ru/Bucklers',

  // Accessories
  amulets: '/ru/Amulets',
  rings: '/ru/Rings',
  belts: '/ru/Belts',
  quivers: '/ru/Quivers',

  // Other Items
  lifeFlasks: '/ru/Life_Flasks',
  manaFlasks: '/ru/Mana_Flasks',
  charms: '/ru/Charms',
  jewels: '/ru/Jewels',

  // Unique Items
  uniqueWeapons: '/ru/Unique_Weapons',
  uniqueArmours: '/ru/Unique_Armours',
  uniqueAccessories: '/ru/Unique_Accessories',
  uniqueFlasks: '/ru/Unique_Flasks',
  uniqueJewels: '/ru/Unique_Jewels',

  // Modifiers
  prefixes: '/ru/Prefix',
  suffixes: '/ru/Suffix',
  implicits: '/ru/Implicit',
  enchantments: '/ru/Enchantment',

  // Classes & Passives
  classes: '/ru/Classes',
  ascendancies: '/ru/Ascendancy',
  passiveSkillTree: '/ru/Passive_Skill_Tree',
  atlasPassives: '/ru/Atlas_Passive_Skill',
  keystones: '/ru/Keystones',

  // Monsters
  monsters: '/ru/Monsters',
  bosses: '/ru/Bosses',

  // Quests & Acts
  act1: '/ru/Act_1',
  act2: '/ru/Act_2',
  act3: '/ru/Act_3',
  quests: '/ru/Quests',
  npcs: '/ru/NPCs',

  // Endgame
  waystones: '/ru/Waystones',
  tablets: '/ru/Tablets',
  breachstones: '/ru/Breachstones',

  // League Mechanics
  abyss: '/ru/Abyss',
  breach: '/ru/Breach',
  ritual: '/ru/Ritual',
  delirium: '/ru/Delirium',
  expedition: '/ru/Expedition',

  // Currency
  currency: '/ru/Currency',

  // Other
  prophecies: '/ru/Prophecies',
  achievements: '/ru/Achievements',
};

// ============================================================================
// PARSERS
// ============================================================================

interface ParsedItem {
  id: string;
  name: string;
  nameEn?: string;
  category: string;
  subCategory?: string;
  url: string;
  iconUrl?: string;
  data: Record<string, any>;
}

// Parse a list page to get all item links
async function parseListPage(url: string, category: string): Promise<{ name: string; url: string }[]> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);

  const items: { name: string; url: string }[] = [];

  // Find all item links in tables or lists
  $('table tbody tr').each((_, row) => {
    const link = $(row).find('a').first();
    const href = link.attr('href');
    const name = link.text().trim();

    if (href && name && href.startsWith('/ru/')) {
      items.push({ name, url: href });
    }
  });

  // Also check for card/grid layouts
  $('.card a, .item-link a, [class*="item"] a').each((_, el) => {
    const href = $(el).attr('href');
    const name = $(el).text().trim();

    if (href && name && href.startsWith('/ru/') && !items.find(i => i.url === href)) {
      items.push({ name, url: href });
    }
  });

  // Generic link collection from main content
  $('main a, .content a, article a').each((_, el) => {
    const href = $(el).attr('href');
    const name = $(el).text().trim();

    if (href && name && name.length > 1 && href.startsWith('/ru/') && !items.find(i => i.url === href)) {
      // Filter out navigation links
      if (!href.includes('Skill_Gems') && !href.includes('Support_Gems') &&
          !href.includes('Category') && !href.includes('Search')) {
        items.push({ name, url: href });
      }
    }
  });

  console.log(`  Found ${items.length} items in ${category}`);
  return items;
}

// Parse a single skill gem page
async function parseSkillGemPage(url: string): Promise<Record<string, any>> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);

  const data: Record<string, any> = {};

  // Name
  data.name = $('h1').first().text().trim();
  data.nameEn = $('h1 small, .item-name-en').text().trim() || undefined;

  // Icon
  data.iconUrl = $('img[src*="gem"], img[src*="skill"]').first().attr('src');

  // Description
  data.description = $('.item-description, .skill-description').text().trim();

  // Tags
  data.tags = [];
  $('.tag, .gem-tag, [class*="tag"]').each((_, el) => {
    const tag = $(el).text().trim();
    if (tag) data.tags.push(tag);
  });

  // Stats table
  data.stats = {};
  $('table').each((_, table) => {
    const headers: string[] = [];
    $(table).find('thead th').each((_, th) => {
      headers.push($(th).text().trim());
    });

    if (headers.includes('Level') || headers.includes('Уровень')) {
      data.levelStats = [];
      $(table).find('tbody tr').each((_, row) => {
        const rowData: Record<string, string> = {};
        $(row).find('td').each((i, td) => {
          if (headers[i]) {
            rowData[headers[i]] = $(td).text().trim();
          }
        });
        if (Object.keys(rowData).length > 0) {
          data.levelStats.push(rowData);
        }
      });
    }
  });

  // Mana cost, cast time, crit
  const infoText = $('body').text();

  const manaMatch = infoText.match(/Mana[:\s]+(\d+)/i) || infoText.match(/Мана[:\s]+(\d+)/i);
  if (manaMatch) data.manaCost = parseInt(manaMatch[1]);

  const castMatch = infoText.match(/Cast Time[:\s]+([\d.]+)/i) || infoText.match(/Время применения[:\s]+([\d.]+)/i);
  if (castMatch) data.castTime = parseFloat(castMatch[1]);

  const critMatch = infoText.match(/Critical[:\s]+([\d.]+)%/i) || infoText.match(/Критический[:\s]+([\d.]+)%/i);
  if (critMatch) data.critChance = parseFloat(critMatch[1]);

  // Damage
  const dmgMatch = infoText.match(/Deals?\s+(\d+)\s+to\s+(\d+)/i) ||
                   infoText.match(/Наносит\s+(\d+)[-–]\s*(\d+)/i);
  if (dmgMatch) {
    data.damage = { min: parseInt(dmgMatch[1]), max: parseInt(dmgMatch[2]) };
  }

  // Required level
  const lvlMatch = infoText.match(/Required Level[:\s]+(\d+)/i) ||
                   infoText.match(/Требуемый уровень[:\s]+(\d+)/i);
  if (lvlMatch) data.requiredLevel = parseInt(lvlMatch[1]);

  return data;
}

// Parse a base item page
async function parseBaseItemPage(url: string): Promise<Record<string, any>> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);

  const data: Record<string, any> = {};

  data.name = $('h1').first().text().trim();
  data.iconUrl = $('img[src*="item"], img[src*="weapon"], img[src*="armour"]').first().attr('src');

  // Parse stat tables
  $('table').each((_, table) => {
    $(table).find('tr').each((_, row) => {
      const cells = $(row).find('td, th');
      if (cells.length >= 2) {
        const key = $(cells[0]).text().trim().toLowerCase().replace(/[:\s]/g, '_');
        const value = $(cells[1]).text().trim();
        if (key && value) {
          data[key] = value;
        }
      }
    });
  });

  // Requirements
  const text = $('body').text();

  const strMatch = text.match(/Strength[:\s]+(\d+)/i) || text.match(/Сила[:\s]+(\d+)/i);
  if (strMatch) data.requiredStr = parseInt(strMatch[1]);

  const dexMatch = text.match(/Dexterity[:\s]+(\d+)/i) || text.match(/Ловкость[:\s]+(\d+)/i);
  if (dexMatch) data.requiredDex = parseInt(dexMatch[1]);

  const intMatch = text.match(/Intelligence[:\s]+(\d+)/i) || text.match(/Интеллект[:\s]+(\d+)/i);
  if (intMatch) data.requiredInt = parseInt(intMatch[1]);

  const lvlMatch = text.match(/Level[:\s]+(\d+)/i) || text.match(/Уровень[:\s]+(\d+)/i);
  if (lvlMatch) data.requiredLevel = parseInt(lvlMatch[1]);

  return data;
}

// Parse unique item page
async function parseUniqueItemPage(url: string): Promise<Record<string, any>> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);

  const data: Record<string, any> = {};

  data.name = $('h1').first().text().trim();
  data.iconUrl = $('img[src*="unique"], img[src*="item"]').first().attr('src');

  // Explicit mods
  data.explicitMods = [];
  $('.explicit-mod, .item-mod, [class*="mod"]').each((_, el) => {
    const mod = $(el).text().trim();
    if (mod && mod.length > 3) {
      data.explicitMods.push(mod);
    }
  });

  // Flavour text
  data.flavourText = $('.flavour-text, .item-flavour, em').first().text().trim();

  // Base type
  const baseMatch = $('body').text().match(/Base Type[:\s]+([^\n]+)/i);
  if (baseMatch) data.baseType = baseMatch[1].trim();

  return data;
}

// Parse modifier page
async function parseModifierPage(url: string): Promise<Record<string, any>> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);

  const data: Record<string, any> = {};

  data.name = $('h1').first().text().trim();

  // Modifier text/effect
  data.effect = $('.mod-effect, .modifier-text').text().trim();

  // Tiers
  data.tiers = [];
  $('table tbody tr').each((_, row) => {
    const cells = $(row).find('td');
    if (cells.length >= 2) {
      data.tiers.push({
        tier: $(cells[0]).text().trim(),
        values: $(cells[1]).text().trim(),
        level: $(cells[2])?.text().trim(),
      });
    }
  });

  // Tags for which items it can appear on
  data.itemTags = [];
  $('.item-tag, .applies-to').each((_, el) => {
    data.itemTags.push($(el).text().trim());
  });

  return data;
}

// Parse passive skill page
async function parsePassivePage(url: string): Promise<Record<string, any>> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);

  const data: Record<string, any> = {};

  data.name = $('h1').first().text().trim();
  data.iconUrl = $('img[src*="passive"], img[src*="skill"]').first().attr('src');

  // Stats granted
  data.stats = [];
  $('.passive-stat, .node-stat, li').each((_, el) => {
    const stat = $(el).text().trim();
    if (stat && stat.length > 3 && stat.includes('%') || stat.includes('+')) {
      data.stats.push(stat);
    }
  });

  // Is keystone?
  data.isKeystone = $('body').text().toLowerCase().includes('keystone');

  // Is notable?
  data.isNotable = $('body').text().toLowerCase().includes('notable');

  return data;
}

// Parse monster/boss page
async function parseMonsterPage(url: string): Promise<Record<string, any>> {
  const html = await fetchPage(`${BASE_URL}${url}`);
  const $ = cheerio.load(html);

  const data: Record<string, any> = {};

  data.name = $('h1').first().text().trim();
  data.iconUrl = $('img').first().attr('src');

  // Life, damage, etc.
  const text = $('body').text();

  const lifeMatch = text.match(/Life[:\s]+([\d,]+)/i) || text.match(/Здоровье[:\s]+([\d,]+)/i);
  if (lifeMatch) data.life = parseInt(lifeMatch[1].replace(/,/g, ''));

  // Resistances
  data.resistances = {};
  const fireRes = text.match(/Fire Res[:\s]+(\d+)/i);
  if (fireRes) data.resistances.fire = parseInt(fireRes[1]);
  const coldRes = text.match(/Cold Res[:\s]+(\d+)/i);
  if (coldRes) data.resistances.cold = parseInt(coldRes[1]);
  const lightRes = text.match(/Lightning Res[:\s]+(\d+)/i);
  if (lightRes) data.resistances.lightning = parseInt(lightRes[1]);

  // Skills used
  data.skills = [];
  $('.monster-skill, .ability').each((_, el) => {
    data.skills.push($(el).text().trim());
  });

  // Drops
  data.drops = [];
  $('.drop-item, .loot').each((_, el) => {
    data.drops.push($(el).text().trim());
  });

  return data;
}

// ============================================================================
// MAIN SCRAPER
// ============================================================================

async function scrapeCategory(
  categoryName: string,
  url: string,
  parseFunc: (url: string) => Promise<Record<string, any>>
): Promise<ParsedItem[]> {
  console.log(`\nScraping ${categoryName}...`);

  const items = await parseListPage(url, categoryName);
  const results: ParsedItem[] = [];

  let processed = 0;
  for (const item of items) {
    try {
      await delay(DELAY_MS);
      const data = await parseFunc(item.url);

      results.push({
        id: item.url.replace('/ru/', ''),
        name: item.name,
        category: categoryName,
        url: `${BASE_URL}${item.url}`,
        ...data,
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

async function main() {
  console.log('='.repeat(60));
  console.log('POE2DB.tw Comprehensive Scraper');
  console.log('='.repeat(60));

  // Create output directory
  await fs.ensureDir(DATA_DIR);

  const allData: Record<string, any[]> = {};

  // Scrape Skill Gems
  console.log('\n[1/20] SKILL GEMS');
  allData.skillGems = await scrapeCategory('skillGems', CATEGORIES.skillGems, parseSkillGemPage);
  await fs.writeJson(path.join(DATA_DIR, 'skill_gems.json'), allData.skillGems, { spaces: 2 });

  // Scrape Support Gems
  console.log('\n[2/20] SUPPORT GEMS');
  allData.supportGems = await scrapeCategory('supportGems', CATEGORIES.supportGems, parseSkillGemPage);
  await fs.writeJson(path.join(DATA_DIR, 'support_gems.json'), allData.supportGems, { spaces: 2 });

  // Scrape Spirit Gems
  console.log('\n[3/20] SPIRIT GEMS');
  allData.spiritGems = await scrapeCategory('spiritGems', CATEGORIES.spiritGems, parseSkillGemPage);
  await fs.writeJson(path.join(DATA_DIR, 'spirit_gems.json'), allData.spiritGems, { spaces: 2 });

  // Scrape Weapons
  console.log('\n[4/20] WEAPONS');
  const weapons: any[] = [];
  for (const [key, url] of Object.entries(CATEGORIES).filter(([k]) =>
    k.includes('Axe') || k.includes('Mace') || k.includes('Sword') ||
    k.includes('claw') || k.includes('dagger') || k.includes('sceptre') ||
    k.includes('wand') || k.includes('flail') || k.includes('stave') ||
    k.includes('bow') || k.includes('cross') || k.includes('spear') ||
    k.includes('quarter')
  )) {
    const items = await scrapeCategory(key, url, parseBaseItemPage);
    weapons.push(...items);
  }
  allData.weapons = weapons;
  await fs.writeJson(path.join(DATA_DIR, 'weapons.json'), weapons, { spaces: 2 });

  // Scrape Armour
  console.log('\n[5/20] ARMOUR');
  const armour: any[] = [];
  for (const key of ['helmets', 'bodyArmours', 'gloves', 'boots', 'shields', 'foci', 'bucklers']) {
    if (CATEGORIES[key as keyof typeof CATEGORIES]) {
      const items = await scrapeCategory(key, CATEGORIES[key as keyof typeof CATEGORIES], parseBaseItemPage);
      armour.push(...items);
    }
  }
  allData.armour = armour;
  await fs.writeJson(path.join(DATA_DIR, 'armour.json'), armour, { spaces: 2 });

  // Scrape Accessories
  console.log('\n[6/20] ACCESSORIES');
  const accessories: any[] = [];
  for (const key of ['amulets', 'rings', 'belts', 'quivers']) {
    if (CATEGORIES[key as keyof typeof CATEGORIES]) {
      const items = await scrapeCategory(key, CATEGORIES[key as keyof typeof CATEGORIES], parseBaseItemPage);
      accessories.push(...items);
    }
  }
  allData.accessories = accessories;
  await fs.writeJson(path.join(DATA_DIR, 'accessories.json'), accessories, { spaces: 2 });

  // Scrape Flasks
  console.log('\n[7/20] FLASKS');
  const flasks: any[] = [];
  for (const key of ['lifeFlasks', 'manaFlasks']) {
    if (CATEGORIES[key as keyof typeof CATEGORIES]) {
      const items = await scrapeCategory(key, CATEGORIES[key as keyof typeof CATEGORIES], parseBaseItemPage);
      flasks.push(...items);
    }
  }
  allData.flasks = flasks;
  await fs.writeJson(path.join(DATA_DIR, 'flasks.json'), flasks, { spaces: 2 });

  // Scrape Unique Items
  console.log('\n[8/20] UNIQUE ITEMS');
  const uniques: any[] = [];
  for (const key of ['uniqueWeapons', 'uniqueArmours', 'uniqueAccessories', 'uniqueFlasks', 'uniqueJewels']) {
    if (CATEGORIES[key as keyof typeof CATEGORIES]) {
      const items = await scrapeCategory(key, CATEGORIES[key as keyof typeof CATEGORIES], parseUniqueItemPage);
      uniques.push(...items);
    }
  }
  allData.uniques = uniques;
  await fs.writeJson(path.join(DATA_DIR, 'unique_items.json'), uniques, { spaces: 2 });

  // Scrape Modifiers
  console.log('\n[9/20] MODIFIERS');
  const modifiers: any[] = [];
  for (const key of ['prefixes', 'suffixes', 'implicits', 'enchantments']) {
    if (CATEGORIES[key as keyof typeof CATEGORIES]) {
      const items = await scrapeCategory(key, CATEGORIES[key as keyof typeof CATEGORIES], parseModifierPage);
      modifiers.push(...items);
    }
  }
  allData.modifiers = modifiers;
  await fs.writeJson(path.join(DATA_DIR, 'modifiers.json'), modifiers, { spaces: 2 });

  // Scrape Passives
  console.log('\n[10/20] PASSIVE SKILLS');
  allData.passives = await scrapeCategory('passives', CATEGORIES.passiveSkillTree, parsePassivePage);
  await fs.writeJson(path.join(DATA_DIR, 'passives.json'), allData.passives, { spaces: 2 });

  // Scrape Keystones
  console.log('\n[11/20] KEYSTONES');
  allData.keystones = await scrapeCategory('keystones', CATEGORIES.keystones, parsePassivePage);
  await fs.writeJson(path.join(DATA_DIR, 'keystones.json'), allData.keystones, { spaces: 2 });

  // Scrape Monsters
  console.log('\n[12/20] MONSTERS');
  allData.monsters = await scrapeCategory('monsters', CATEGORIES.monsters, parseMonsterPage);
  await fs.writeJson(path.join(DATA_DIR, 'monsters.json'), allData.monsters, { spaces: 2 });

  // Scrape Bosses
  console.log('\n[13/20] BOSSES');
  allData.bosses = await scrapeCategory('bosses', CATEGORIES.bosses, parseMonsterPage);
  await fs.writeJson(path.join(DATA_DIR, 'bosses.json'), allData.bosses, { spaces: 2 });

  // Scrape Currency
  console.log('\n[14/20] CURRENCY');
  allData.currency = await scrapeCategory('currency', CATEGORIES.currency, parseBaseItemPage);
  await fs.writeJson(path.join(DATA_DIR, 'currency.json'), allData.currency, { spaces: 2 });

  // Scrape Jewels
  console.log('\n[15/20] JEWELS');
  allData.jewels = await scrapeCategory('jewels', CATEGORIES.jewels, parseBaseItemPage);
  await fs.writeJson(path.join(DATA_DIR, 'jewels.json'), allData.jewels, { spaces: 2 });

  // Scrape Charms
  console.log('\n[16/20] CHARMS');
  allData.charms = await scrapeCategory('charms', CATEGORIES.charms, parseBaseItemPage);
  await fs.writeJson(path.join(DATA_DIR, 'charms.json'), allData.charms, { spaces: 2 });

  // Scrape Waystones
  console.log('\n[17/20] WAYSTONES');
  allData.waystones = await scrapeCategory('waystones', CATEGORIES.waystones, parseBaseItemPage);
  await fs.writeJson(path.join(DATA_DIR, 'waystones.json'), allData.waystones, { spaces: 2 });

  // Scrape Classes & Ascendancies
  console.log('\n[18/20] CLASSES');
  allData.classes = await scrapeCategory('classes', CATEGORIES.classes, parsePassivePage);
  await fs.writeJson(path.join(DATA_DIR, 'classes.json'), allData.classes, { spaces: 2 });

  console.log('\n[19/20] ASCENDANCIES');
  allData.ascendancies = await scrapeCategory('ascendancies', CATEGORIES.ascendancies, parsePassivePage);
  await fs.writeJson(path.join(DATA_DIR, 'ascendancies.json'), allData.ascendancies, { spaces: 2 });

  // Scrape Atlas Passives
  console.log('\n[20/20] ATLAS PASSIVES');
  allData.atlasPassives = await scrapeCategory('atlasPassives', CATEGORIES.atlasPassives, parsePassivePage);
  await fs.writeJson(path.join(DATA_DIR, 'atlas_passives.json'), allData.atlasPassives, { spaces: 2 });

  // Write combined data
  await fs.writeJson(path.join(DATA_DIR, 'all_data.json'), allData, { spaces: 2 });

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('SCRAPING COMPLETE!');
  console.log('='.repeat(60));
  console.log('\nData saved to:', DATA_DIR);
  console.log('\nSummary:');
  for (const [key, items] of Object.entries(allData)) {
    if (Array.isArray(items)) {
      console.log(`  ${key}: ${items.length} items`);
    }
  }
}

main().catch(console.error);
