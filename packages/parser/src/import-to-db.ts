import { PrismaClient } from '@prisma/client';
import fsExtra from 'fs-extra';
import * as path from 'path';
import type { Poe2Database, SkillGem, BaseItem, UniqueItem, ItemModifier, PassiveTree } from './types/index.js';

const prisma = new PrismaClient();
const DATA_DIR = path.join(import.meta.dirname, '..', 'data');

async function loadJsonFile<T>(filename: string): Promise<T | null> {
  const filepath = path.join(DATA_DIR, filename);
  if (await fsExtra.pathExists(filepath)) {
    return fsExtra.readJson(filepath);
  }
  return null;
}

// Helper to convert arrays to JSON strings for SQLite
function toJsonString(arr: unknown[] | undefined | null): string {
  return JSON.stringify(arr || []);
}

// Helper to validate and sanitize integer values
function safeInt(value: unknown, defaultValue: number = 1): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return defaultValue;
  }
  // Clamp to safe integer range
  const clamped = Math.round(value);
  if (clamped < -2147483648 || clamped > 2147483647) {
    return defaultValue;
  }
  return clamped;
}

// Helper to validate gem/item data
function isValidGem(gem: SkillGem): boolean {
  // Skip items that are clearly not gems (navigation/menu items)
  if (!gem.id || gem.id.includes('PoE2DB') || gem.id.includes('Patreon') || gem.id.includes('Edit')) {
    return false;
  }
  if (gem.name.includes('poedb') || gem.name.includes('Privacy')) {
    return false;
  }
  return true;
}

function isValidBaseItem(item: BaseItem): boolean {
  if (!item.id || item.id.includes('PoE2DB') || item.id.includes('Patreon') || item.id.includes('Edit')) {
    return false;
  }
  return true;
}

async function importSkillGems(gems: SkillGem[]) {
  const validGems = gems.filter(isValidGem);
  console.log(`Importing ${validGems.length} skill gems (filtered from ${gems.length})...`);

  let imported = 0;
  for (const gem of validGems) {
    try {
      await prisma.skillGem.upsert({
        where: { id: gem.id },
        create: {
          id: gem.id,
          name: gem.name,
          nameRu: gem.nameRu,
          type: gem.type,
          tags: toJsonString(gem.tags),
          damageTypes: toJsonString(gem.damageTypes),
          requiredLevel: safeInt(gem.requiredLevel, 1),
          requiredStr: gem.requiredStr ? safeInt(gem.requiredStr) : null,
          requiredDex: gem.requiredDex ? safeInt(gem.requiredDex) : null,
          requiredInt: gem.requiredInt ? safeInt(gem.requiredInt) : null,
          spirit: gem.spirit ? safeInt(gem.spirit) : null,
          description: gem.description,
          stats: toJsonString(gem.stats),
          qualityStats: gem.qualityStats ? JSON.stringify(gem.qualityStats) : null,
          levels: gem.levels ? JSON.stringify(gem.levels) : null,
          iconUrl: gem.iconUrl,
        },
        update: {
          name: gem.name,
          nameRu: gem.nameRu,
          type: gem.type,
          tags: toJsonString(gem.tags),
          damageTypes: toJsonString(gem.damageTypes),
          requiredLevel: safeInt(gem.requiredLevel, 1),
          requiredStr: gem.requiredStr ? safeInt(gem.requiredStr) : null,
          requiredDex: gem.requiredDex ? safeInt(gem.requiredDex) : null,
          requiredInt: gem.requiredInt ? safeInt(gem.requiredInt) : null,
          spirit: gem.spirit ? safeInt(gem.spirit) : null,
          description: gem.description,
          stats: toJsonString(gem.stats),
          qualityStats: gem.qualityStats ? JSON.stringify(gem.qualityStats) : null,
          levels: gem.levels ? JSON.stringify(gem.levels) : null,
          iconUrl: gem.iconUrl,
        },
      });
      imported++;
    } catch (error) {
      console.error(`Error importing gem ${gem.id}:`, error);
    }
  }

  console.log(`Imported ${imported} skill gems`);
}

async function importBaseItems(items: BaseItem[]) {
  const validItems = items.filter(isValidBaseItem);
  console.log(`Importing ${validItems.length} base items (filtered from ${items.length})...`);

  let imported = 0;
  for (const item of validItems) {
    try {
      await prisma.baseItem.upsert({
        where: { id: item.id },
        create: {
          id: item.id,
          name: item.name,
          nameRu: item.nameRu,
          type: item.type,
          subType: item.subType,
          requiredLevel: safeInt(item.requiredLevel, 1),
          requiredStr: item.requiredStr ? safeInt(item.requiredStr) : null,
          requiredDex: item.requiredDex ? safeInt(item.requiredDex) : null,
          requiredInt: item.requiredInt ? safeInt(item.requiredInt) : null,
          implicitMods: toJsonString(item.implicitMods),
          properties: JSON.stringify(item.properties || []),
          iconUrl: item.iconUrl,
        },
        update: {
          name: item.name,
          nameRu: item.nameRu,
          type: item.type,
          subType: item.subType,
          requiredLevel: safeInt(item.requiredLevel, 1),
          requiredStr: item.requiredStr ? safeInt(item.requiredStr) : null,
          requiredDex: item.requiredDex ? safeInt(item.requiredDex) : null,
          requiredInt: item.requiredInt ? safeInt(item.requiredInt) : null,
          implicitMods: toJsonString(item.implicitMods),
          properties: JSON.stringify(item.properties || []),
          iconUrl: item.iconUrl,
        },
      });
      imported++;
    } catch (error) {
      console.error(`Error importing base item ${item.id}:`, error);
    }
  }

  console.log(`Imported ${imported} base items`);
}

async function importUniqueItems(items: UniqueItem[]) {
  console.log(`Importing ${items.length} unique items...`);

  let imported = 0;
  for (const item of items) {
    try {
      await prisma.uniqueItem.upsert({
        where: { id: item.id },
        create: {
          id: item.id,
          name: item.name,
          nameRu: item.nameRu,
          type: item.type,
          subType: item.subType,
          baseName: item.baseName || '',
          baseId: item.baseId || '',
          requiredLevel: safeInt(item.requiredLevel, 1),
          requiredStr: item.requiredStr ? safeInt(item.requiredStr) : null,
          requiredDex: item.requiredDex ? safeInt(item.requiredDex) : null,
          requiredInt: item.requiredInt ? safeInt(item.requiredInt) : null,
          implicitMods: toJsonString(item.implicitMods),
          explicitMods: toJsonString(item.explicitMods),
          flavourText: item.flavourText,
          dropSource: item.dropSource,
          iconUrl: item.iconUrl,
        },
        update: {
          name: item.name,
          nameRu: item.nameRu,
          type: item.type,
          subType: item.subType,
          baseName: item.baseName || '',
          baseId: item.baseId || '',
          requiredLevel: safeInt(item.requiredLevel, 1),
          requiredStr: item.requiredStr ? safeInt(item.requiredStr) : null,
          requiredDex: item.requiredDex ? safeInt(item.requiredDex) : null,
          requiredInt: item.requiredInt ? safeInt(item.requiredInt) : null,
          implicitMods: toJsonString(item.implicitMods),
          explicitMods: toJsonString(item.explicitMods),
          flavourText: item.flavourText,
          dropSource: item.dropSource,
          iconUrl: item.iconUrl,
        },
      });
      imported++;
    } catch (error) {
      console.error(`Error importing unique item ${item.id}:`, error);
    }
  }

  console.log(`Imported ${imported} unique items`);
}

async function importModifiers(modifiers: ItemModifier[]) {
  console.log(`Importing ${modifiers.length} modifiers...`);

  let imported = 0;
  for (const mod of modifiers) {
    try {
      await prisma.itemModifier.upsert({
        where: { id: mod.id },
        create: {
          id: mod.id,
          name: mod.name,
          type: mod.type,
          tier: safeInt(mod.tier, 1),
          requiredLevel: safeInt(mod.requiredLevel, 1),
          stats: JSON.stringify(mod.stats || []),
          weight: safeInt(mod.weight, 1000),
          tags: toJsonString(mod.tags),
          applicableTo: toJsonString(mod.applicableTo),
        },
        update: {
          name: mod.name,
          type: mod.type,
          tier: safeInt(mod.tier, 1),
          requiredLevel: safeInt(mod.requiredLevel, 1),
          stats: JSON.stringify(mod.stats || []),
          weight: safeInt(mod.weight, 1000),
          tags: toJsonString(mod.tags),
          applicableTo: toJsonString(mod.applicableTo),
        },
      });
      imported++;
    } catch (error) {
      console.error(`Error importing modifier ${mod.id}:`, error);
    }
  }

  console.log(`Imported ${imported} modifiers`);
}

async function importPassiveTree(tree: PassiveTree) {
  console.log(`Importing passive tree...`);

  // Import nodes
  for (const node of tree.nodes) {
    await prisma.passiveNode.upsert({
      where: { id: node.id },
      create: {
        id: node.id,
        name: node.name,
        type: node.type,
        stats: toJsonString(node.stats),
        positionX: node.position.x,
        positionY: node.position.y,
        connections: toJsonString(node.connections),
        ascendancyClass: node.ascendancyClass,
        iconUrl: node.iconUrl,
      },
      update: {
        name: node.name,
        type: node.type,
        stats: toJsonString(node.stats),
        positionX: node.position.x,
        positionY: node.position.y,
        connections: toJsonString(node.connections),
        ascendancyClass: node.ascendancyClass,
        iconUrl: node.iconUrl,
      },
    });
  }

  // Import classes
  for (const cls of tree.classes) {
    await prisma.characterClass.upsert({
      where: { id: cls.id },
      create: {
        id: cls.id,
        name: cls.name,
        nameRu: cls.nameRu,
        baseStr: cls.baseStr,
        baseDex: cls.baseDex,
        baseInt: cls.baseInt,
        startingNode: cls.startingNode,
        ascendancies: toJsonString(cls.ascendancies),
      },
      update: {
        name: cls.name,
        nameRu: cls.nameRu,
        baseStr: cls.baseStr,
        baseDex: cls.baseDex,
        baseInt: cls.baseInt,
        startingNode: cls.startingNode,
        ascendancies: toJsonString(cls.ascendancies),
      },
    });
  }

  // Import ascendancies
  for (const asc of tree.ascendancies) {
    await prisma.ascendancy.upsert({
      where: { id: asc.id },
      create: {
        id: asc.id,
        name: asc.name,
        nameRu: asc.nameRu,
        classId: asc.class,
        nodes: toJsonString(asc.nodes),
        description: asc.description,
      },
      update: {
        name: asc.name,
        nameRu: asc.nameRu,
        classId: asc.class,
        nodes: toJsonString(asc.nodes),
        description: asc.description,
      },
    });
  }

  console.log(`Imported ${tree.nodes.length} nodes, ${tree.classes.length} classes, ${tree.ascendancies.length} ascendancies`);
}

async function main() {
  console.log('='.repeat(60));
  console.log('Importing POE2 data to database');
  console.log('='.repeat(60));

  try {
    // Load and import skill gems
    const skillGems = await loadJsonFile<SkillGem[]>('skill_gems.json');
    if (skillGems) await importSkillGems(skillGems);

    // Load and import support gems
    const supportGems = await loadJsonFile<SkillGem[]>('support_gems.json');
    if (supportGems) await importSkillGems(supportGems);

    // Load and import base items
    const baseItems = await loadJsonFile<BaseItem[]>('base_items.json');
    if (baseItems) await importBaseItems(baseItems);

    // Load and import unique items
    const uniqueItems = await loadJsonFile<UniqueItem[]>('unique_items.json');
    if (uniqueItems) await importUniqueItems(uniqueItems);

    // Load and import modifiers
    const modifiers = await loadJsonFile<ItemModifier[]>('modifiers.json');
    if (modifiers) await importModifiers(modifiers);

    // Load and import passive tree
    const passiveTree = await loadJsonFile<PassiveTree>('passive_tree.json');
    if (passiveTree) await importPassiveTree(passiveTree);

    // Update metadata
    await prisma.gameDataMeta.upsert({
      where: { id: 'current' },
      create: {
        id: 'current',
        version: '1.0.0',
        lastUpdated: new Date(),
        skillGems: skillGems?.length || 0,
        supportGems: supportGems?.length || 0,
        baseItems: baseItems?.length || 0,
        uniqueItems: uniqueItems?.length || 0,
        modifiers: modifiers?.length || 0,
        passiveNodes: passiveTree?.nodes.length || 0,
        classes: passiveTree?.classes.length || 0,
        ascendancies: passiveTree?.ascendancies.length || 0,
      },
      update: {
        version: '1.0.0',
        lastUpdated: new Date(),
        skillGems: skillGems?.length || 0,
        supportGems: supportGems?.length || 0,
        baseItems: baseItems?.length || 0,
        uniqueItems: uniqueItems?.length || 0,
        modifiers: modifiers?.length || 0,
        passiveNodes: passiveTree?.nodes.length || 0,
        classes: passiveTree?.classes.length || 0,
        ascendancies: passiveTree?.ascendancies.length || 0,
      },
    });

    console.log('\n' + '='.repeat(60));
    console.log('IMPORT COMPLETE!');
    console.log('='.repeat(60));

  } catch (error) {
    console.error('Error during import:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
