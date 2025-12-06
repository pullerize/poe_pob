import * as cheerio from 'cheerio';
import PQueue from 'p-queue';
import { fetchPage } from '../browser.js';
import { saveJson, cleanText, ProgressLogger } from '../utils.js';
import type { PassiveNode, PassiveTree, CharacterClass, Ascendancy } from '../types/index.js';

const BASE_URL = 'https://poe2db.tw';

interface PassiveLink {
  name: string;
  nameRu: string;
  url: string;
  type: 'normal' | 'notable' | 'keystone' | 'mastery';
}

const PASSIVE_CATEGORIES = [
  { path: '/ru/Passive_Skill_Tree', type: 'normal' as const },
];

const CLASS_PATHS = [
  { path: '/ru/Warrior', id: 'warrior', name: 'Warrior', nameRu: 'Воин' },
  { path: '/ru/Sorceress', id: 'sorceress', name: 'Sorceress', nameRu: 'Волшебница' },
  { path: '/ru/Ranger', id: 'ranger', name: 'Ranger', nameRu: 'Следопыт' },
  { path: '/ru/Monk', id: 'monk', name: 'Monk', nameRu: 'Монах' },
  { path: '/ru/Witch', id: 'witch', name: 'Witch', nameRu: 'Ведьма' },
  { path: '/ru/Mercenary', id: 'mercenary', name: 'Mercenary', nameRu: 'Наемник' },
];

const ASCENDANCY_LIST = [
  { name: 'Titan', class: 'warrior', nameRu: 'Титан' },
  { name: 'Warbringer', class: 'warrior', nameRu: 'Вестник Войны' },
  { name: 'Stormweaver', class: 'sorceress', nameRu: 'Ткач Бурь' },
  { name: 'Chronomancer', class: 'sorceress', nameRu: 'Хрономант' },
  { name: 'Deadeye', class: 'ranger', nameRu: 'Меткий глаз' },
  { name: 'Pathfinder', class: 'ranger', nameRu: 'Следопыт' },
  { name: 'Invoker', class: 'monk', nameRu: 'Заклинатель' },
  { name: 'Acolyte_of_Chayula', class: 'monk', nameRu: 'Послушник Чаюлы' },
  { name: 'Blood_Mage', class: 'witch', nameRu: 'Кровавый маг' },
  { name: 'Infernalist', class: 'witch', nameRu: 'Инферналист' },
  { name: 'Gemling_Legionnaire', class: 'mercenary', nameRu: 'Легионер самоцветов' },
  { name: 'Witchhunter', class: 'mercenary', nameRu: 'Охотник на ведьм' },
];

async function getPassiveLinks(categoryPath: string, type: PassiveLink['type']): Promise<PassiveLink[]> {
  const html = await fetchPage(`${BASE_URL}${categoryPath}`);
  const $ = cheerio.load(html);
  const passives: PassiveLink[] = [];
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
        const id = href.split('/ru/')[1];
        if (id) {
          passives.push({
            name: id.replace(/_/g, ' '),
            nameRu: text,
            url: fullUrl,
            type,
          });
        }
      }
    }
  });

  return passives;
}

async function parsePassivePage(url: string, passiveLink: PassiveLink): Promise<PassiveNode | null> {
  try {
    const html = await fetchPage(url);
    const $ = cheerio.load(html);

    const node: PassiveNode = {
      id: passiveLink.name.replace(/\s+/g, '_'),
      name: passiveLink.nameRu,
      type: passiveLink.type,
      stats: [],
      position: { x: 0, y: 0 },
      connections: [],
    };

    // Определяем тип по содержимому
    const bodyText = $('body').text().toLowerCase();
    if (bodyText.includes('keystone') || bodyText.includes('ключевой')) {
      node.type = 'keystone';
    } else if (bodyText.includes('notable') || bodyText.includes('заметный')) {
      node.type = 'notable';
    } else if (bodyText.includes('mastery') || bodyText.includes('мастерство')) {
      node.type = 'mastery';
    }

    // Извлекаем статы
    $('ul li, .stat-line, .mod-line, .passive-stat').each((_, el) => {
      const text = cleanText($(el).text());
      if (text && text.length > 3 && text.length < 300) {
        node.stats.push(text);
      }
    });

    // Из таблиц
    $('table tr td').each((_, el) => {
      const text = cleanText($(el).text());
      if (text && text.length > 3 && text.length < 300 && !node.stats.includes(text)) {
        node.stats.push(text);
      }
    });

    // Иконка
    const iconEl = $('img[src*="Art"], img[src*="passive"], img[src*="skill"]');
    if (iconEl.length) {
      node.iconUrl = iconEl.first().attr('src');
    }

    // Проверяем на принадлежность к восхождению
    for (const asc of ASCENDANCY_LIST) {
      if (bodyText.includes(asc.name.toLowerCase().replace(/_/g, ' '))) {
        node.type = 'ascendancy';
        node.ascendancyClass = asc.name;
        break;
      }
    }

    return node;
  } catch (error) {
    console.error(`Error parsing passive ${passiveLink.name}:`, error);
    return null;
  }
}

async function parseClassPage(classInfo: typeof CLASS_PATHS[0]): Promise<CharacterClass | null> {
  try {
    const html = await fetchPage(`${BASE_URL}${classInfo.path}`);
    const $ = cheerio.load(html);

    const charClass: CharacterClass = {
      id: classInfo.id,
      name: classInfo.name,
      nameRu: classInfo.nameRu,
      baseStr: 0,
      baseDex: 0,
      baseInt: 0,
      startingNode: '',
      ascendancies: [],
    };

    const bodyText = $('body').text();

    // Базовые атрибуты
    const strMatch = bodyText.match(/(?:Сила|Strength|Str)[\s:]*(\d+)/i);
    if (strMatch) charClass.baseStr = parseInt(strMatch[1]);

    const dexMatch = bodyText.match(/(?:Ловкость|Dexterity|Dex)[\s:]*(\d+)/i);
    if (dexMatch) charClass.baseDex = parseInt(dexMatch[1]);

    const intMatch = bodyText.match(/(?:Интеллект|Intelligence|Int)[\s:]*(\d+)/i);
    if (intMatch) charClass.baseInt = parseInt(intMatch[1]);

    // Находим восхождения для этого класса
    charClass.ascendancies = ASCENDANCY_LIST
      .filter(asc => asc.class === classInfo.id)
      .map(asc => asc.name);

    return charClass;
  } catch (error) {
    console.error(`Error parsing class ${classInfo.name}:`, error);
    return null;
  }
}

async function parseAscendancyPage(ascInfo: typeof ASCENDANCY_LIST[0]): Promise<Ascendancy | null> {
  try {
    const html = await fetchPage(`${BASE_URL}/ru/${ascInfo.name}`);
    const $ = cheerio.load(html);

    const ascendancy: Ascendancy = {
      id: ascInfo.name,
      name: ascInfo.name.replace(/_/g, ' '),
      nameRu: ascInfo.nameRu,
      class: ascInfo.class,
      nodes: [],
      description: '',
    };

    // Описание
    const descMeta = $('meta[name="description"]').attr('content');
    if (descMeta) {
      ascendancy.description = descMeta;
    }

    // Ноды из ссылок
    $('a[href*="/ru/"]').each((_, el) => {
      const $el = $(el);
      const href = $el.attr('href');

      if (href && href.includes('/ru/')) {
        const nodeId = href.split('/ru/')[1];
        if (nodeId && !ascendancy.nodes.includes(nodeId) &&
            !nodeId.includes('Ascend') && nodeId.length > 2) {
          ascendancy.nodes.push(nodeId);
        }
      }
    });

    return ascendancy;
  } catch (error) {
    console.error(`Error parsing ascendancy ${ascInfo.name}:`, error);
    return null;
  }
}

export async function parseAllPassives(): Promise<PassiveTree> {
  const nodes: PassiveNode[] = [];
  const classes: CharacterClass[] = [];
  const ascendancies: Ascendancy[] = [];

  const queue = new PQueue({ concurrency: 10, interval: 100, intervalCap: 10 });

  // Парсим пассивные умения
  for (const category of PASSIVE_CATEGORIES) {
    console.log(`\nParsing passives: ${category.path}`);

    const passiveLinks = await getPassiveLinks(category.path, category.type);
    console.log(`Found ${passiveLinks.length} passives`);

    if (passiveLinks.length === 0) continue;

    const progress = new ProgressLogger(category.path, passiveLinks.length);

    const tasks = passiveLinks.map(passiveLink =>
      queue.add(async () => {
        const node = await parsePassivePage(passiveLink.url, passiveLink);
        if (node) {
          nodes.push(node);
        }
        progress.increment(passiveLink.nameRu);
      })
    );

    await Promise.all(tasks);
    progress.done();
  }

  // Парсим классы
  console.log('\nParsing classes...');
  const classPromises = CLASS_PATHS.map(classInfo => parseClassPage(classInfo));
  const classResults = await Promise.all(classPromises);
  classResults.forEach(charClass => {
    if (charClass) classes.push(charClass);
  });

  // Парсим восхождения
  console.log('Parsing ascendancies...');
  const ascPromises = ASCENDANCY_LIST.map(ascInfo => parseAscendancyPage(ascInfo));
  const ascResults = await Promise.all(ascPromises);
  ascResults.forEach(asc => {
    if (asc) ascendancies.push(asc);
  });

  const tree: PassiveTree = { nodes, classes, ascendancies };

  await saveJson('passive_tree.json', tree);
  await saveJson('classes.json', classes);
  await saveJson('ascendancies.json', ascendancies);

  console.log(`\nParsed ${nodes.length} passive nodes, ${classes.length} classes, ${ascendancies.length} ascendancies`);

  return tree;
}

// Запуск напрямую
if (import.meta.url === `file://${process.argv[1]}`) {
  parseAllPassives()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
