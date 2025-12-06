import * as cheerio from 'cheerio';
import PQueue from 'p-queue';
import { fetchPage } from '../browser.js';
import { saveJson, cleanText, ProgressLogger } from '../utils.js';
import type { BaseItem, UniqueItem, ItemType } from '../types/index.js';

const BASE_URL = 'https://poe2db.tw';

interface ItemLink {
  name: string;
  nameRu: string;
  url: string;
  category: string;
}

const ITEM_CATEGORIES = [
  // Unique items
  { path: '/ru/Uniques', type: 'unique' as const },

  // One-handed weapons
  { path: '/ru/Claws', type: 'weapon' as const, subType: 'claw' },
  { path: '/ru/Daggers', type: 'weapon' as const, subType: 'dagger' },
  { path: '/ru/Wands', type: 'weapon' as const, subType: 'wand' },
  { path: '/ru/One_Hand_Swords', type: 'weapon' as const, subType: 'one_hand_sword' },
  { path: '/ru/One_Hand_Axes', type: 'weapon' as const, subType: 'one_hand_axe' },
  { path: '/ru/One_Hand_Maces', type: 'weapon' as const, subType: 'one_hand_mace' },
  { path: '/ru/Sceptres', type: 'weapon' as const, subType: 'sceptre' },
  { path: '/ru/Spears', type: 'weapon' as const, subType: 'spear' },
  { path: '/ru/Flails', type: 'weapon' as const, subType: 'flail' },

  // Two-handed weapons
  { path: '/ru/Bows', type: 'weapon' as const, subType: 'bow' },
  { path: '/ru/Staves', type: 'weapon' as const, subType: 'staff' },
  { path: '/ru/Two_Hand_Swords', type: 'weapon' as const, subType: 'two_hand_sword' },
  { path: '/ru/Two_Hand_Axes', type: 'weapon' as const, subType: 'two_hand_axe' },
  { path: '/ru/Two_Hand_Maces', type: 'weapon' as const, subType: 'two_hand_mace' },
  { path: '/ru/Crossbows', type: 'weapon' as const, subType: 'crossbow' },
  { path: '/ru/Quarterstaves', type: 'weapon' as const, subType: 'quarterstaff' },

  // Armour
  { path: '/ru/Body_Armours', type: 'armour' as const, subType: 'body' },
  { path: '/ru/Helmets', type: 'armour' as const, subType: 'helmet' },
  { path: '/ru/Gloves', type: 'armour' as const, subType: 'gloves' },
  { path: '/ru/Boots', type: 'armour' as const, subType: 'boots' },

  // Off-hand
  { path: '/ru/Shields', type: 'armour' as const, subType: 'shield' },
  { path: '/ru/Bucklers', type: 'armour' as const, subType: 'buckler' },
  { path: '/ru/Foci', type: 'armour' as const, subType: 'focus' },
  { path: '/ru/Quivers', type: 'armour' as const, subType: 'quiver' },

  // Accessories
  { path: '/ru/Amulets', type: 'accessory' as const, subType: 'amulet' },
  { path: '/ru/Rings', type: 'accessory' as const, subType: 'ring' },
  { path: '/ru/Belts', type: 'accessory' as const, subType: 'belt' },

  // Flasks
  { path: '/ru/Life_Flasks', type: 'flask' as const, subType: 'life' },
  { path: '/ru/Mana_Flasks', type: 'flask' as const, subType: 'mana' },

  // Other
  { path: '/ru/Charms', type: 'charm' as const },
  { path: '/ru/Jewels', type: 'jewel' as const },
];

async function getItemLinks(categoryPath: string): Promise<ItemLink[]> {
  const html = await fetchPage(`${BASE_URL}${categoryPath}`);
  const $ = cheerio.load(html);
  const items: ItemLink[] = [];
  const processedUrls = new Set<string>();

  $('a[href*="/ru/"]').each((_, el) => {
    const $el = $(el);
    const href = $el.attr('href');
    const text = cleanText($el.text());

    if (href && text && href.includes('/ru/') && text.length > 1) {
      if (href === categoryPath) return;
      if (href.includes('/Gems') || href.includes('/Passive')) return;

      const fullUrl = href.startsWith('http') ? href : `${BASE_URL}${href}`;
      if (!processedUrls.has(fullUrl)) {
        processedUrls.add(fullUrl);
        const id = href.split('/ru/')[1];
        if (id && id !== categoryPath.split('/ru/')[1]) {
          items.push({
            name: id.replace(/_/g, ' '),
            nameRu: text,
            url: fullUrl,
            category: categoryPath,
          });
        }
      }
    }
  });

  return items;
}

async function parseItemPage(url: string, itemLink: ItemLink, itemType: ItemType, subType?: string): Promise<BaseItem | null> {
  try {
    const html = await fetchPage(url);
    const $ = cheerio.load(html);

    const item: BaseItem = {
      id: itemLink.name.replace(/\s+/g, '_'),
      name: itemLink.name,
      nameRu: itemLink.nameRu,
      type: itemType,
      subType: subType || itemType,
      requiredLevel: 1,
      implicitMods: [],
      properties: [],
    };

    const bodyText = $('body').text();

    // Требуемый уровень
    const levelMatch = bodyText.match(/(?:Требуется уровень|Required Level|Level|Lvl|iLvl)[\s:]*(\d+)/i);
    if (levelMatch) item.requiredLevel = parseInt(levelMatch[1]);

    // Требования атрибутов
    const strMatch = bodyText.match(/(?:Сила|Strength|Str)[\s:]*(\d+)/i);
    if (strMatch) item.requiredStr = parseInt(strMatch[1]);

    const dexMatch = bodyText.match(/(?:Ловкость|Dexterity|Dex)[\s:]*(\d+)/i);
    if (dexMatch) item.requiredDex = parseInt(dexMatch[1]);

    const intMatch = bodyText.match(/(?:Интеллект|Intelligence|Int)[\s:]*(\d+)/i);
    if (intMatch) item.requiredInt = parseInt(intMatch[1]);

    // Имплицитные модификаторы
    $('.implicit-mod, .implicit, [class*="implicit"], .text-primary').each((_, el) => {
      const text = cleanText($(el).text());
      if (text && text.length > 3 && text.length < 200) {
        item.implicitMods.push(text);
      }
    });

    // Свойства предмета из таблиц
    $('table tr').each((_, el) => {
      const $el = $(el);
      const cells = $el.find('td');
      if (cells.length >= 2) {
        const name = cleanText(cells.eq(0).text());
        const value = cleanText(cells.eq(1).text());
        if (name && value && name.length < 50) {
          item.properties.push({ name, values: [value] });
        }
      }
    });

    // Иконка
    const iconEl = $('img[src*="Art"], img[src*="item"], img[src*="icon"]');
    if (iconEl.length) {
      item.iconUrl = iconEl.first().attr('src');
    }

    return item;
  } catch (error) {
    console.error(`Error parsing item ${itemLink.name}:`, error);
    return null;
  }
}

async function parseUniquePage(url: string, itemLink: ItemLink): Promise<UniqueItem | null> {
  try {
    const html = await fetchPage(url);
    const $ = cheerio.load(html);

    const unique: UniqueItem = {
      id: itemLink.name.replace(/\s+/g, '_'),
      name: itemLink.name,
      nameRu: itemLink.nameRu,
      type: 'weapon',
      subType: 'unique',
      baseName: '',
      baseId: '',
      requiredLevel: 1,
      implicitMods: [],
      explicitMods: [],
      properties: [],
    };

    const bodyText = $('body').text();

    // Базовый предмет
    const baseEl = $('.base-type, .base-item, [class*="base"], .text-muted');
    if (baseEl.length) {
      unique.baseName = cleanText(baseEl.first().text());
      unique.baseId = unique.baseName.replace(/\s+/g, '_');
    }

    // Определяем тип по ключевым словам
    const typeKeywords: Record<string, ItemType> = {
      'Sword': 'weapon', 'Axe': 'weapon', 'Mace': 'weapon', 'Staff': 'weapon',
      'Bow': 'weapon', 'Crossbow': 'weapon', 'Wand': 'weapon', 'Sceptre': 'weapon',
      'Dagger': 'weapon', 'Claw': 'weapon', 'Spear': 'weapon', 'Flail': 'weapon',
      'Body': 'armour', 'Helmet': 'armour', 'Gloves': 'armour', 'Boots': 'armour',
      'Shield': 'armour', 'Focus': 'armour', 'Quiver': 'armour',
      'Amulet': 'accessory', 'Ring': 'accessory', 'Belt': 'accessory',
      'Flask': 'flask', 'Jewel': 'jewel', 'Charm': 'charm',
    };

    for (const [keyword, type] of Object.entries(typeKeywords)) {
      if (unique.baseName.includes(keyword) || bodyText.includes(keyword)) {
        unique.type = type;
        unique.subType = keyword.toLowerCase();
        break;
      }
    }

    // Требования
    const levelMatch = bodyText.match(/(?:Требуется уровень|Required Level|Level)[\s:]*(\d+)/i);
    if (levelMatch) unique.requiredLevel = parseInt(levelMatch[1]);

    const strMatch = bodyText.match(/(?:Сила|Strength|Str)[\s:]*(\d+)/i);
    if (strMatch) unique.requiredStr = parseInt(strMatch[1]);

    const dexMatch = bodyText.match(/(?:Ловкость|Dexterity|Dex)[\s:]*(\d+)/i);
    if (dexMatch) unique.requiredDex = parseInt(dexMatch[1]);

    const intMatch = bodyText.match(/(?:Интеллект|Intelligence|Int)[\s:]*(\d+)/i);
    if (intMatch) unique.requiredInt = parseInt(intMatch[1]);

    // Модификаторы
    $('ul li, .mod-line, .stat-line').each((_, el) => {
      const text = cleanText($(el).text());
      if (text && text.length > 5 && text.length < 200) {
        unique.explicitMods.push(text);
      }
    });

    // Flavour text
    const flavourEl = $('.flavour-text, .flavour, [class*="flavour"], .text-warning em');
    if (flavourEl.length) {
      unique.flavourText = cleanText(flavourEl.first().text());
    }

    // Иконка
    const iconEl = $('img[src*="Art"], img[src*="unique"], img[src*="item"]');
    if (iconEl.length) {
      unique.iconUrl = iconEl.first().attr('src');
    }

    return unique;
  } catch (error) {
    console.error(`Error parsing unique ${itemLink.name}:`, error);
    return null;
  }
}

export async function parseAllItems(): Promise<{
  baseItems: BaseItem[];
  uniqueItems: UniqueItem[];
}> {
  const baseItems: BaseItem[] = [];
  const uniqueItems: UniqueItem[] = [];

  const queue = new PQueue({ concurrency: 10, interval: 100, intervalCap: 10 });

  for (const category of ITEM_CATEGORIES) {
    console.log(`\nParsing category: ${category.path}`);

    const items = await getItemLinks(category.path);
    console.log(`Found ${items.length} items`);

    if (items.length === 0) continue;

    const progress = new ProgressLogger(category.path, items.length);

    const tasks = items.map(itemLink =>
      queue.add(async () => {
        if (category.type === 'unique') {
          const unique = await parseUniquePage(itemLink.url, itemLink);
          if (unique) uniqueItems.push(unique);
        } else {
          const item = await parseItemPage(itemLink.url, itemLink, category.type, category.subType);
          if (item) baseItems.push(item);
        }
        progress.increment(itemLink.nameRu);
      })
    );

    await Promise.all(tasks);
    progress.done();
  }

  await saveJson('base_items.json', baseItems);
  await saveJson('unique_items.json', uniqueItems);

  console.log(`\nParsed ${baseItems.length} base items and ${uniqueItems.length} unique items`);

  return { baseItems, uniqueItems };
}

// Запуск напрямую
if (import.meta.url === `file://${process.argv[1]}`) {
  parseAllItems()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
