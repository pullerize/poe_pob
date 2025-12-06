import * as cheerio from 'cheerio';
import PQueue from 'p-queue';
import { fetchPage } from '../browser.js';
import { saveJson, delay, cleanText, ProgressLogger } from '../utils.js';
import type { SkillGem, GemLevel } from '../types/index.js';

const BASE_URL = 'https://poe2db.tw';

interface GemLink {
  name: string;
  nameRu: string;
  url: string;
  type: 'skill' | 'support';
}

async function getGemLinks(): Promise<GemLink[]> {
  console.log('Fetching gem list pages...');

  const [skillGemsHtml, supportGemsHtml] = await Promise.all([
    fetchPage(`${BASE_URL}/ru/Skill_Gems`),
    fetchPage(`${BASE_URL}/ru/Support_Gems`),
  ]);

  const gems: GemLink[] = [];
  const processedUrls = new Set<string>();

  // Parse skill gems
  const $skill = cheerio.load(skillGemsHtml);
  $skill('a[href*="/ru/"]').each((_, el) => {
    const $el = $skill(el);
    const href = $el.attr('href');
    const text = cleanText($el.text());

    if (href && text && href.includes('/ru/') &&
        !href.includes('/Skill_Gems') && !href.includes('/Support_Gems') &&
        !href.includes('/Gems') && text.length > 1) {

      const fullUrl = href.startsWith('http') ? href : `${BASE_URL}${href}`;
      if (!processedUrls.has(fullUrl)) {
        processedUrls.add(fullUrl);
        const id = href.split('/ru/')[1];
        if (id) {
          gems.push({
            name: id.replace(/_/g, ' '),
            nameRu: text,
            url: fullUrl,
            type: 'skill',
          });
        }
      }
    }
  });

  // Parse support gems
  const $support = cheerio.load(supportGemsHtml);
  $support('a[href*="/ru/"]').each((_, el) => {
    const $el = $support(el);
    const href = $el.attr('href');
    const text = cleanText($el.text());

    if (href && text && href.includes('/ru/') &&
        !href.includes('/Skill_Gems') && !href.includes('/Support_Gems') &&
        !href.includes('/Gems') && text.length > 1) {

      const fullUrl = href.startsWith('http') ? href : `${BASE_URL}${href}`;
      if (!processedUrls.has(fullUrl)) {
        processedUrls.add(fullUrl);
        const id = href.split('/ru/')[1];
        if (id) {
          gems.push({
            name: id.replace(/_/g, ' '),
            nameRu: text,
            url: fullUrl,
            type: 'support',
          });
        }
      }
    }
  });

  console.log(`Found ${gems.length} gems (${gems.filter(g => g.type === 'skill').length} skill, ${gems.filter(g => g.type === 'support').length} support)`);
  return gems;
}

async function parseGemPage(url: string, gemLink: GemLink): Promise<SkillGem | null> {
  try {
    const html = await fetchPage(url);
    const $ = cheerio.load(html);

    const gem: SkillGem = {
      id: gemLink.name.replace(/\s+/g, '_'),
      name: gemLink.name,
      nameRu: gemLink.nameRu,
      type: gemLink.type,
      tags: [],
      damageTypes: [],
      requiredLevel: 1,
      description: '',
      stats: [],
      levels: [],
    };

    // Извлекаем теги
    $('span.badge, .tag, .gem-tag, .text-warning, .text-info').each((_, el) => {
      const tag = cleanText($(el).text());
      if (tag && !gem.tags.includes(tag) && tag.length < 50) {
        gem.tags.push(tag);
      }
    });

    // Извлекаем описание из meta или первого параграфа
    const descMeta = $('meta[name="description"]').attr('content');
    if (descMeta) {
      gem.description = descMeta;
    } else {
      const descEl = $('p.lead, .gem-description, .description');
      if (descEl.length) {
        gem.description = cleanText(descEl.first().text());
      }
    }

    // Извлекаем требования
    const bodyText = $('body').text();
    const levelMatch = bodyText.match(/(?:Требуется уровень|Required Level|Level|Уровень)[\s:]*(\d+)/i);
    if (levelMatch) {
      gem.requiredLevel = parseInt(levelMatch[1]);
    }

    const strMatch = bodyText.match(/(?:Сила|Strength|Str)[\s:]*(\d+)/i);
    if (strMatch) gem.requiredStr = parseInt(strMatch[1]);

    const dexMatch = bodyText.match(/(?:Ловкость|Dexterity|Dex)[\s:]*(\d+)/i);
    if (dexMatch) gem.requiredDex = parseInt(dexMatch[1]);

    const intMatch = bodyText.match(/(?:Интеллект|Intelligence|Int)[\s:]*(\d+)/i);
    if (intMatch) gem.requiredInt = parseInt(intMatch[1]);

    const spiritMatch = bodyText.match(/(?:Дух|Spirit|Резервирует|Reserves)[\s:]*(\d+)/i);
    if (spiritMatch) gem.spirit = parseInt(spiritMatch[1]);

    // Извлекаем статы из таблиц и списков
    $('table tbody tr').each((_, tr) => {
      const cells: string[] = [];
      $(tr).find('td, th').each((_, cell) => {
        cells.push(cleanText($(cell).text()));
      });
      if (cells.length >= 2) {
        gem.stats.push({ text: cells.join(': ') });
      }
    });

    $('ul.list-unstyled li, .stat-line, .mod-line').each((_, el) => {
      const text = cleanText($(el).text());
      if (text && text.length > 5 && text.length < 200) {
        gem.stats.push({ text });
      }
    });

    // Извлекаем типы урона
    const damageKeywords = [
      { pattern: /fire|огн|огонь/i, type: 'Fire' },
      { pattern: /cold|холод|лед/i, type: 'Cold' },
      { pattern: /lightning|молни/i, type: 'Lightning' },
      { pattern: /chaos|хаос/i, type: 'Chaos' },
      { pattern: /physical|физическ/i, type: 'Physical' },
    ];

    damageKeywords.forEach(({ pattern, type }) => {
      if (pattern.test(gem.tags.join(' ')) || pattern.test(gem.description)) {
        if (!gem.damageTypes.includes(type)) {
          gem.damageTypes.push(type);
        }
      }
    });

    // Извлекаем иконку
    const iconEl = $('img[src*="Art"], img[src*="gem"], img[src*="skill"]');
    if (iconEl.length) {
      gem.iconUrl = iconEl.first().attr('src');
    }

    // Извлекаем уровни из таблицы
    $('table').each((_, table) => {
      const $table = $(table);
      const headers: string[] = [];

      $table.find('thead th, tr:first-child th').each((_, th) => {
        headers.push(cleanText($(th).text()).toLowerCase());
      });

      if (headers.some(h => h.includes('level') || h.includes('уровень') || h.includes('lvl'))) {
        $table.find('tbody tr').each((_, tr) => {
          const cells: string[] = [];
          $(tr).find('td').each((_, td) => {
            cells.push(cleanText($(td).text()));
          });

          if (cells.length > 0) {
            const levelData: GemLevel = {
              level: parseInt(cells[0]) || 1,
              requiredLevel: parseInt(cells[1]) || parseInt(cells[0]) || 1,
              stats: {},
            };

            headers.forEach((header, idx) => {
              if (idx < cells.length && cells[idx]) {
                levelData.stats[header] = cells[idx];
              }
            });

            gem.levels.push(levelData);
          }
        });
      }
    });

    return gem;
  } catch (error) {
    console.error(`Error parsing gem ${gemLink.name}:`, error);
    return null;
  }
}

export async function parseAllGems(): Promise<{ skillGems: SkillGem[]; supportGems: SkillGem[] }> {
  const gemLinks = await getGemLinks();

  const skillGems: SkillGem[] = [];
  const supportGems: SkillGem[] = [];

  // Используем очередь с параллельными запросами
  const queue = new PQueue({ concurrency: 10, interval: 100, intervalCap: 10 });
  const progress = new ProgressLogger('Gems', gemLinks.length);

  const tasks = gemLinks.map(gemLink =>
    queue.add(async () => {
      const gem = await parseGemPage(gemLink.url, gemLink);
      if (gem) {
        if (gem.type === 'skill') {
          skillGems.push(gem);
        } else {
          supportGems.push(gem);
        }
      }
      progress.increment(gemLink.nameRu);
    })
  );

  await Promise.all(tasks);
  progress.done();

  await saveJson('skill_gems.json', skillGems);
  await saveJson('support_gems.json', supportGems);

  console.log(`Parsed ${skillGems.length} skill gems and ${supportGems.length} support gems`);

  return { skillGems, supportGems };
}

// Запуск напрямую
if (import.meta.url === `file://${process.argv[1]}`) {
  parseAllGems()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
