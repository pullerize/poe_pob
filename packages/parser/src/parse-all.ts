import { parseAllGems } from './parsers/gems.js';
import { parseAllItems } from './parsers/items.js';
import { parseAllModifiers } from './parsers/modifiers.js';
import { parseAllPassives } from './parsers/passives.js';
import { closeBrowser } from './browser.js';
import { saveJson } from './utils.js';
import type { Poe2Database } from './types/index.js';

async function main() {
  console.log('='.repeat(60));
  console.log('PoE2DB Parser - Parsing all data');
  console.log('='.repeat(60));

  const startTime = Date.now();

  try {
    // Парсим камни умений
    console.log('\n[1/4] Parsing Gems...');
    const { skillGems, supportGems } = await parseAllGems();

    // Парсим предметы
    console.log('\n[2/4] Parsing Items...');
    const { baseItems, uniqueItems } = await parseAllItems();

    // Парсим модификаторы
    console.log('\n[3/4] Parsing Modifiers...');
    const modifiers = await parseAllModifiers();

    // Парсим пассивное дерево
    console.log('\n[4/4] Parsing Passive Tree...');
    const passiveTree = await parseAllPassives();

    // Создаём объединённую базу данных
    const database: Poe2Database = {
      version: '1.0.0',
      lastUpdated: new Date().toISOString(),
      skillGems,
      supportGems,
      baseItems,
      uniqueItems,
      modifiers,
      passiveTree,
      monsters: [], // TODO: добавить парсинг монстров
      quests: [], // TODO: добавить парсинг квестов
    };

    await saveJson('poe2_database.json', database);

    const elapsed = ((Date.now() - startTime) / 1000 / 60).toFixed(1);

    console.log('\n' + '='.repeat(60));
    console.log('PARSING COMPLETE!');
    console.log('='.repeat(60));
    console.log(`Total time: ${elapsed} minutes`);
    console.log(`Skill Gems: ${skillGems.length}`);
    console.log(`Support Gems: ${supportGems.length}`);
    console.log(`Base Items: ${baseItems.length}`);
    console.log(`Unique Items: ${uniqueItems.length}`);
    console.log(`Modifiers: ${modifiers.length}`);
    console.log(`Passive Nodes: ${passiveTree.nodes.length}`);
    console.log(`Classes: ${passiveTree.classes.length}`);
    console.log(`Ascendancies: ${passiveTree.ascendancies.length}`);
    console.log('='.repeat(60));

  } catch (error) {
    console.error('Error during parsing:', error);
    throw error;
  } finally {
    await closeBrowser();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
