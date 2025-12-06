import * as cheerio from 'cheerio';
import PQueue from 'p-queue';
import { fetchPage } from '../browser.js';
import { saveJson, cleanText, ProgressLogger } from '../utils.js';
import type { ItemModifier, ModifierStat } from '../types/index.js';

const BASE_URL = 'https://poe2db.tw';

const MODIFIER_CATEGORIES = [
  { path: '/ru/Modifiers', type: 'prefix' as const },
  { path: '/ru/Desecrated_Modifiers', type: 'corrupted' as const },
];

interface ModifierLink {
  name: string;
  url: string;
  type: 'prefix' | 'suffix' | 'implicit' | 'enchant' | 'corrupted';
}

async function getModifierLinks(categoryPath: string, type: ModifierLink['type']): Promise<ModifierLink[]> {
  const html = await fetchPage(`${BASE_URL}${categoryPath}`);
  const $ = cheerio.load(html);
  const modifiers: ModifierLink[] = [];
  const processedUrls = new Set<string>();

  $('a[href*="/ru/"]').each((_, el) => {
    const $el = $(el);
    const href = $el.attr('href');
    const text = cleanText($el.text());

    if (href && text && href.includes('/ru/') && text.length > 1) {
      if (href === categoryPath) return;

      const fullUrl = href.startsWith('http') ? href : `${BASE_URL}${href}`;
      if (!processedUrls.has(fullUrl)) {
        processedUrls.add(fullUrl);
        modifiers.push({
          name: text,
          url: fullUrl,
          type,
        });
      }
    }
  });

  return modifiers;
}

async function parseModifierPage(url: string, modLink: ModifierLink): Promise<ItemModifier | null> {
  try {
    const html = await fetchPage(url);
    const $ = cheerio.load(html);

    const modifier: ItemModifier = {
      id: modLink.name.replace(/\s+/g, '_'),
      name: modLink.name,
      type: modLink.type,
      tier: 1,
      requiredLevel: 1,
      stats: [],
      weight: 1000,
      tags: [],
      applicableTo: [],
    };

    const bodyText = $('body').text();

    // Tier
    const tierMatch = modLink.name.match(/(?:Tier|T)[\s]?(\d+)/i) || bodyText.match(/(?:Tier|T)[\s]?(\d+)/i);
    if (tierMatch) modifier.tier = parseInt(tierMatch[1]);

    // Требуемый уровень
    const levelMatch = bodyText.match(/(?:Требуется уровень|Required Level|iLvl|Item Level)[\s:]*(\d+)/i);
    if (levelMatch) modifier.requiredLevel = parseInt(levelMatch[1]);

    // Weight
    const weightMatch = bodyText.match(/(?:Weight|Вес)[\s:]*(\d+)/i);
    if (weightMatch) modifier.weight = parseInt(weightMatch[1]);

    // Парсим статистики из таблиц
    $('table tr').each((_, tr) => {
      const cells = $(tr).find('td');
      if (cells.length >= 2) {
        const statText = cleanText(cells.eq(0).text());
        const valueText = cleanText(cells.eq(1).text());

        if (statText && valueText) {
          const rangeMatch = valueText.match(/(\d+(?:\.\d+)?)\s*[-–—to]\s*(\d+(?:\.\d+)?)/);
          const stat: ModifierStat = {
            id: statText.replace(/\s+/g, '_').toLowerCase(),
            min: rangeMatch ? parseFloat(rangeMatch[1]) : parseFloat(valueText) || 0,
            max: rangeMatch ? parseFloat(rangeMatch[2]) : parseFloat(valueText) || 0,
            text: statText,
          };
          modifier.stats.push(stat);
        }
      }
    });

    // Парсим из списков
    $('ul li, .stat-line, .mod-line').each((_, el) => {
      const text = cleanText($(el).text());
      if (text && text.length > 3 && text.length < 200) {
        const rangeMatch = text.match(/(\d+(?:\.\d+)?)\s*[-–—to]\s*(\d+(?:\.\d+)?)/);
        const numMatch = text.match(/(\d+(?:\.\d+)?)/);

        const stat: ModifierStat = {
          id: text.replace(/[\d\s%+\-–—to]/g, '').toLowerCase().replace(/\s+/g, '_'),
          min: rangeMatch ? parseFloat(rangeMatch[1]) : (numMatch ? parseFloat(numMatch[1]) : 0),
          max: rangeMatch ? parseFloat(rangeMatch[2]) : (numMatch ? parseFloat(numMatch[1]) : 0),
          text,
        };

        if (!modifier.stats.some(s => s.text === text)) {
          modifier.stats.push(stat);
        }
      }
    });

    // Теги
    $('span.badge, .tag').each((_, el) => {
      const tag = cleanText($(el).text());
      if (tag && !modifier.tags.includes(tag)) {
        modifier.tags.push(tag);
      }
    });

    // Определяем тип модификатора
    if (bodyText.includes('Prefix') || bodyText.includes('Префикс')) {
      modifier.type = 'prefix';
    } else if (bodyText.includes('Suffix') || bodyText.includes('Суффикс')) {
      modifier.type = 'suffix';
    } else if (bodyText.includes('Implicit') || bodyText.includes('Имплицит')) {
      modifier.type = 'implicit';
    }

    // Применимость
    const applicableKeywords = [
      'Sword', 'Axe', 'Mace', 'Staff', 'Bow', 'Crossbow', 'Wand', 'Sceptre',
      'Dagger', 'Claw', 'Body Armour', 'Helmet', 'Gloves', 'Boots', 'Shield',
      'Amulet', 'Ring', 'Belt', 'Quiver', 'Flask', 'Jewel',
    ];

    applicableKeywords.forEach(keyword => {
      if (bodyText.includes(keyword)) {
        modifier.applicableTo.push(keyword.toLowerCase().replace(/\s+/g, '_'));
      }
    });

    return modifier;
  } catch (error) {
    console.error(`Error parsing modifier ${modLink.name}:`, error);
    return null;
  }
}

export async function parseAllModifiers(): Promise<ItemModifier[]> {
  const allModifiers: ItemModifier[] = [];
  const queue = new PQueue({ concurrency: 10, interval: 100, intervalCap: 10 });

  for (const category of MODIFIER_CATEGORIES) {
    console.log(`\nParsing modifiers: ${category.path}`);

    const modLinks = await getModifierLinks(category.path, category.type);
    console.log(`Found ${modLinks.length} modifiers`);

    if (modLinks.length === 0) continue;

    const progress = new ProgressLogger(category.path, modLinks.length);

    const tasks = modLinks.map(modLink =>
      queue.add(async () => {
        const modifier = await parseModifierPage(modLink.url, modLink);
        if (modifier) {
          allModifiers.push(modifier);
        }
        progress.increment(modLink.name);
      })
    );

    await Promise.all(tasks);
    progress.done();
  }

  await saveJson('modifiers.json', allModifiers);

  console.log(`\nParsed ${allModifiers.length} modifiers`);

  return allModifiers;
}

// Запуск напрямую
if (import.meta.url === `file://${process.argv[1]}`) {
  parseAllModifiers()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
