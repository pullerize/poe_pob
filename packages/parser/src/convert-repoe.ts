/**
 * Convert RePoE data format to our app format
 */
import fs from 'fs-extra';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');

interface RePoEGem {
  base_item: {
    display_name: string;
    id: string;
    release_state: string;
  };
  color: string;
  crafting_level?: number;
  crafting_types?: string[];
  gem_type: 'active' | 'support';
  grants_skills?: string[];
  icon_dds_file?: string;
  recommended_supports?: string[];
  requirement_weights?: {
    dexterity: number;
    intelligence: number;
    strength: number;
  };
  tags?: string[];
}

interface RePoEBaseItem {
  domain?: string;
  drop_level?: number;
  implicits?: string[];
  inventory_height?: number;
  inventory_width?: number;
  inherits_from?: string;
  item_class: string;
  name: string;
  properties?: Record<string, any>;
  release_state?: string;
  tags?: string[];
  visual_identity?: {
    dds_file?: string;
    id?: string;
  };
}

interface RePoEMod {
  adds_tags?: string[];
  domain?: string;
  generation_type?: string;
  generation_weights?: Array<{ tag: string; weight: number }>;
  grants_effects?: Array<{ granted_effect_id: string; level: number }>;
  groups?: string[];
  is_essence_only?: boolean;
  name: string;
  required_level?: number;
  spawn_weights?: Array<{ tag: string; weight: number }>;
  stats?: Array<{ id: string; max: number; min: number }>;
  type?: string;
}

async function convertGems() {
  console.log('Converting gems...');

  const gemsData = await fs.readJson(path.join(DATA_DIR, 'skill_gems_repoe.json')) as Record<string, RePoEGem>;

  // Load skills data for damage/stats info
  let skillsData: Record<string, any> = {};
  try {
    skillsData = await fs.readJson(path.join(DATA_DIR, 'skills_repoe.json'));
    console.log('  Loaded skills data with', Object.keys(skillsData).length, 'skills');
  } catch (e) {
    console.log('  Warning: skills_repoe.json not found, skipping skill stats');
  }

  const skillGems: any[] = [];
  const supportGems: any[] = [];

  for (const [id, gem] of Object.entries(gemsData)) {
    if (gem.base_item.release_state !== 'released') continue;
    // Skip DNT (Do Not Translate) and UNUSED gems
    if (gem.base_item.display_name.includes('DNT') || gem.base_item.display_name.includes('UNUSED')) continue;

    // Try to find skill data from grants_skills
    let skillData: any = null;
    if (gem.grants_skills && gem.grants_skills.length > 0) {
      // Try each granted skill to find one with data
      for (const grantedSkill of gem.grants_skills) {
        if (skillsData[grantedSkill]) {
          skillData = skillsData[grantedSkill];
          break;
        }
      }
    }

    // Extract damage/stats from skill data
    let description = '';
    let castTime: number | undefined;
    let critChance: number | undefined;
    let manaCost: number | undefined;
    let damageInfo: any = {};
    let levelStats: any = {};

    if (skillData) {
      // Get description
      description = skillData.active_skill?.description || '';

      // Cast time in ms -> seconds
      if (skillData.cast_time) {
        castTime = skillData.cast_time / 1000;
      }

      // Get stat sets for damage info
      const statSet = skillData.stat_sets?.[0];
      if (statSet) {
        // Get crit chance from static
        if (statSet.static?.crit_chance) {
          critChance = statSet.static.crit_chance / 100; // e.g., 900 -> 9%
        }

        // Get level 1 and level 20 stats
        const level1 = statSet.per_level?.['1'];
        const level20 = statSet.per_level?.['20'];

        if (level1) {
          // Parse stat_text for damage info
          for (const [key, text] of Object.entries(level1.stat_text || {})) {
            if (key.includes('damage')) {
              damageInfo.level1Text = text;
            }
          }
        }

        if (level20) {
          for (const [key, text] of Object.entries(level20.stat_text || {})) {
            if (key.includes('damage')) {
              damageInfo.level20Text = text;
            }
          }
        }

        // Store all level stats for detailed view
        levelStats = statSet.per_level || {};
      }

      // Get mana cost from per_level
      if (skillData.per_level?.['1']?.costs?.Mana) {
        manaCost = skillData.per_level['1'].costs.Mana;
      }
    }

    const converted = {
      id: id,
      name: gem.base_item.display_name,
      nameRu: gem.base_item.display_name, // No Russian translation from RePoE
      type: gem.gem_type === 'active' ? 'skill' : 'support',
      color: gem.color === 'r' ? 'strength' : gem.color === 'g' ? 'dexterity' : 'intelligence',
      tags: gem.tags || [],
      requiredLevel: gem.crafting_level || 1,
      craftingTypes: gem.crafting_types || [],
      iconUrl: gem.icon_dds_file
        ? `https://web.poecdn.com/image/${gem.icon_dds_file.replace('.dds', '.png').replace('Art/', '')}`
        : undefined,
      // New skill data
      description: description.replace(/\[([^\]|]+)\|?[^\]]*\]/g, '$1').replace(/\[([^\]]+)\]/g, '$1'), // Clean markup
      castTime,
      critChance,
      manaCost,
      damageInfo,
    };

    if (gem.gem_type === 'active') {
      skillGems.push(converted);
    } else {
      supportGems.push(converted);
    }
  }

  // Sort by name
  skillGems.sort((a, b) => a.name.localeCompare(b.name));
  supportGems.sort((a, b) => a.name.localeCompare(b.name));

  await fs.writeJson(path.join(DATA_DIR, 'skill_gems.json'), skillGems, { spaces: 2 });
  await fs.writeJson(path.join(DATA_DIR, 'support_gems.json'), supportGems, { spaces: 2 });

  console.log(`  Skill gems: ${skillGems.length}`);
  console.log(`  Support gems: ${supportGems.length}`);
}

async function convertBaseItems() {
  console.log('Converting base items...');

  const itemsData = await fs.readJson(path.join(DATA_DIR, 'base_items_repoe.json')) as Record<string, RePoEBaseItem>;

  const baseItems: any[] = [];

  // Map item_class to our categories
  const classToType: Record<string, { type: string; subType: string }> = {
    // Weapons
    'Bow': { type: 'weapon', subType: 'Bow' },
    'Crossbow': { type: 'weapon', subType: 'Crossbow' },
    'Claw': { type: 'weapon', subType: 'Claw' },
    'Dagger': { type: 'weapon', subType: 'Dagger' },
    'One Hand Axe': { type: 'weapon', subType: 'One Hand Axe' },
    'One Hand Mace': { type: 'weapon', subType: 'One Hand Mace' },
    'One Hand Sword': { type: 'weapon', subType: 'One Hand Sword' },
    'Sceptre': { type: 'weapon', subType: 'Sceptre' },
    'Staff': { type: 'weapon', subType: 'Staff' },
    'Two Hand Axe': { type: 'weapon', subType: 'Two Hand Axe' },
    'Two Hand Mace': { type: 'weapon', subType: 'Two Hand Mace' },
    'Two Hand Sword': { type: 'weapon', subType: 'Two Hand Sword' },
    'Wand': { type: 'weapon', subType: 'Wand' },
    'Quarterstaff': { type: 'weapon', subType: 'Quarterstaff' },
    'Spear': { type: 'weapon', subType: 'Spear' },
    'Flail': { type: 'weapon', subType: 'Flail' },

    // Armour
    'Body Armour': { type: 'armour', subType: 'Body Armour' },
    'Boots': { type: 'armour', subType: 'Boots' },
    'Gloves': { type: 'armour', subType: 'Gloves' },
    'Helmet': { type: 'armour', subType: 'Helmet' },
    'Shield': { type: 'armour', subType: 'Shield' },
    'Focus': { type: 'armour', subType: 'Focus' },
    'Buckler': { type: 'armour', subType: 'Buckler' },

    // Accessories
    'Amulet': { type: 'accessory', subType: 'Amulet' },
    'Belt': { type: 'accessory', subType: 'Belt' },
    'Ring': { type: 'accessory', subType: 'Ring' },
    'Quiver': { type: 'accessory', subType: 'Quiver' },

    // Other
    'Flask': { type: 'flask', subType: 'Flask' },
    'LifeFlask': { type: 'flask', subType: 'Life Flask' },
    'ManaFlask': { type: 'flask', subType: 'Mana Flask' },
    'Jewel': { type: 'jewel', subType: 'Jewel' },
    'AbyssJewel': { type: 'jewel', subType: 'Abyss Jewel' },
    'Charm': { type: 'charm', subType: 'Charm' },
  };

  for (const [id, item] of Object.entries(itemsData)) {
    if (item.release_state !== 'released') continue;
    // Skip DNT and test items
    if (item.name.includes('DNT') || item.name.includes('UNUSED') || item.name.includes('Test')) continue;

    const typeInfo = classToType[item.item_class];
    if (!typeInfo) continue; // Skip currencies, gems, etc.

    baseItems.push({
      id: id,
      name: item.name,
      nameRu: item.name, // No Russian translation
      type: typeInfo.type,
      subType: typeInfo.subType,
      itemClass: item.item_class,
      requiredLevel: item.drop_level || 1,
      tags: item.tags || [],
      iconUrl: item.visual_identity?.dds_file
        ? `https://web.poecdn.com/image/${item.visual_identity.dds_file.replace('.dds', '.png').replace('Art/', '')}`
        : undefined,
    });
  }

  // Sort by name
  baseItems.sort((a, b) => a.name.localeCompare(b.name));

  await fs.writeJson(path.join(DATA_DIR, 'base_items.json'), baseItems, { spaces: 2 });

  console.log(`  Base items: ${baseItems.length}`);
}

async function convertMods() {
  console.log('Converting modifiers...');

  const modsData = await fs.readJson(path.join(DATA_DIR, 'mods_repoe.json')) as Record<string, RePoEMod>;

  const modifiers: any[] = [];

  for (const [id, mod] of Object.entries(modsData)) {
    // Skip non-item mods
    if (mod.domain !== 'item' && mod.domain !== 'crafted' && mod.domain !== 'flask') continue;

    // Determine mod type from generation_type
    let modType = 'unknown';
    if (mod.generation_type === 'prefix') modType = 'prefix';
    else if (mod.generation_type === 'suffix') modType = 'suffix';
    else if (mod.generation_type === 'corrupted') modType = 'corrupted';
    else if (mod.generation_type === 'unique') modType = 'unique';
    else continue; // Skip other types

    modifiers.push({
      id: id,
      name: mod.name || id,
      type: modType,
      requiredLevel: mod.required_level || 1,
      tier: 1, // RePoE doesn't have tiers in the same way
      domain: mod.domain,
      groups: mod.groups || [],
      stats: mod.stats || [],
    });
  }

  // Sort by name
  modifiers.sort((a, b) => a.name.localeCompare(b.name));

  await fs.writeJson(path.join(DATA_DIR, 'modifiers.json'), modifiers, { spaces: 2 });

  console.log(`  Modifiers: ${modifiers.length}`);
}

async function createClasses() {
  console.log('Creating classes data...');

  // POE2 classes - hardcoded since they're not in RePoE
  const classes = [
    { id: 'warrior', name: 'Warrior', nameRu: 'Воин', baseStr: 25, baseDex: 14, baseInt: 11, ascendancies: ['titan', 'warbringer'] },
    { id: 'ranger', name: 'Ranger', nameRu: 'Охотница', baseStr: 14, baseDex: 25, baseInt: 11, ascendancies: ['deadeye', 'pathfinder'] },
    { id: 'witch', name: 'Witch', nameRu: 'Ведьма', baseStr: 11, baseDex: 14, baseInt: 25, ascendancies: ['bloodmage', 'infernalist'] },
    { id: 'mercenary', name: 'Mercenary', nameRu: 'Наёмник', baseStr: 18, baseDex: 18, baseInt: 14, ascendancies: ['witchhunter', 'gemling'] },
    { id: 'monk', name: 'Monk', nameRu: 'Монах', baseStr: 14, baseDex: 18, baseInt: 18, ascendancies: ['invoker', 'acolyte'] },
    { id: 'sorceress', name: 'Sorceress', nameRu: 'Волшебница', baseStr: 11, baseDex: 18, baseInt: 21, ascendancies: ['stormweaver', 'chronomancer'] },
  ];

  const ascendancies = [
    { id: 'titan', name: 'Titan', nameRu: 'Титан', classId: 'warrior', description: 'Master of raw strength and devastating slams' },
    { id: 'warbringer', name: 'Warbringer', nameRu: 'Разжигатель войны', classId: 'warrior', description: 'Commander of warcries and battle formations' },
    { id: 'deadeye', name: 'Deadeye', nameRu: 'Меткий глаз', classId: 'ranger', description: 'Precision archer with devastating projectiles' },
    { id: 'pathfinder', name: 'Pathfinder', nameRu: 'Следопыт', classId: 'ranger', description: 'Master of flasks and nature\'s poisons' },
    { id: 'bloodmage', name: 'Blood Mage', nameRu: 'Маг крови', classId: 'witch', description: 'Sacrifices life for devastating dark magic' },
    { id: 'infernalist', name: 'Infernalist', nameRu: 'Инферналист', classId: 'witch', description: 'Commands demonic minions and hellfire' },
    { id: 'witchhunter', name: 'Witchhunter', nameRu: 'Охотник на ведьм', classId: 'mercenary', description: 'Expert crossbow wielder and trap specialist' },
    { id: 'gemling', name: 'Gemling Legionnaire', nameRu: 'Легионер-гемлинг', classId: 'mercenary', description: 'Enhanced warrior with embedded gems' },
    { id: 'invoker', name: 'Invoker', nameRu: 'Призыватель', classId: 'monk', description: 'Channels elemental spirits through martial arts' },
    { id: 'acolyte', name: 'Acolyte of Chayula', nameRu: 'Последователь Чаюлы', classId: 'monk', description: 'Master of darkness and defensive techniques' },
    { id: 'stormweaver', name: 'Stormweaver', nameRu: 'Повелитель бури', classId: 'sorceress', description: 'Commands lightning and elemental storms' },
    { id: 'chronomancer', name: 'Chronomancer', nameRu: 'Хрономант', classId: 'sorceress', description: 'Manipulates time and frozen elements' },
  ];

  await fs.writeJson(path.join(DATA_DIR, 'classes.json'), classes, { spaces: 2 });
  await fs.writeJson(path.join(DATA_DIR, 'ascendancies.json'), ascendancies, { spaces: 2 });

  console.log(`  Classes: ${classes.length}`);
  console.log(`  Ascendancies: ${ascendancies.length}`);
}

async function main() {
  console.log('Converting RePoE data to app format...\n');

  await convertGems();
  await convertBaseItems();
  await convertMods();
  await createClasses();

  console.log('\nDone!');
}

main().catch(console.error);
