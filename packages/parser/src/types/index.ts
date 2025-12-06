// Типы для камней умений
export interface SkillGem {
  id: string;
  name: string;
  nameRu: string;
  type: 'skill' | 'support';
  tags: string[];
  damageTypes: string[];
  requiredLevel: number;
  requiredStr?: number;
  requiredDex?: number;
  requiredInt?: number;
  spirit?: number;
  description: string;
  stats: GemStat[];
  qualityStats?: QualityStat[];
  levels: GemLevel[];
  iconUrl?: string;
}

export interface GemStat {
  text: string;
  value?: number | string;
}

export interface QualityStat {
  text: string;
  perQuality: number;
}

export interface GemLevel {
  level: number;
  requiredLevel: number;
  mana?: number;
  cooldown?: number;
  damage?: string;
  stats: Record<string, number | string>;
}

// Типы для предметов
export interface BaseItem {
  id: string;
  name: string;
  nameRu: string;
  type: ItemType;
  subType: string;
  requiredLevel: number;
  requiredStr?: number;
  requiredDex?: number;
  requiredInt?: number;
  implicitMods: string[];
  properties: ItemProperty[];
  iconUrl?: string;
}

export type ItemType =
  | 'weapon'
  | 'armour'
  | 'accessory'
  | 'flask'
  | 'jewel'
  | 'charm'
  | 'currency';

export interface ItemProperty {
  name: string;
  values: (string | number)[];
}

export interface UniqueItem extends BaseItem {
  baseName: string;
  baseId: string;
  explicitMods: string[];
  flavourText?: string;
  dropSource?: string;
}

// Типы для модификаторов
export interface ItemModifier {
  id: string;
  name: string;
  type: 'prefix' | 'suffix' | 'implicit' | 'enchant' | 'corrupted';
  tier: number;
  requiredLevel: number;
  stats: ModifierStat[];
  weight: number;
  tags: string[];
  applicableTo: string[];
}

export interface ModifierStat {
  id: string;
  min: number;
  max: number;
  text: string;
}

// Типы для пассивных умений
export interface PassiveNode {
  id: string;
  name: string;
  type: 'normal' | 'notable' | 'keystone' | 'mastery' | 'ascendancy';
  stats: string[];
  position: { x: number; y: number };
  connections: string[];
  ascendancyClass?: string;
  iconUrl?: string;
}

export interface PassiveTree {
  nodes: PassiveNode[];
  classes: CharacterClass[];
  ascendancies: Ascendancy[];
}

// Типы для классов
export interface CharacterClass {
  id: string;
  name: string;
  nameRu: string;
  baseStr: number;
  baseDex: number;
  baseInt: number;
  startingNode: string;
  ascendancies: string[];
}

export interface Ascendancy {
  id: string;
  name: string;
  nameRu: string;
  class: string;
  nodes: string[];
  description: string;
}

// Типы для монстров и боссов
export interface Monster {
  id: string;
  name: string;
  nameRu: string;
  type: 'normal' | 'magic' | 'rare' | 'unique' | 'boss';
  location: string;
  level: number;
  life: number;
  damage: number;
  resistances: Resistances;
  abilities: string[];
  drops: Drop[];
}

export interface Resistances {
  fire: number;
  cold: number;
  lightning: number;
  chaos: number;
  physical?: number;
}

export interface Drop {
  itemId: string;
  chance: number;
}

// Типы для квестов
export interface Quest {
  id: string;
  name: string;
  nameRu: string;
  act: number;
  npc: string;
  rewards: QuestReward[];
  objectives: string[];
}

export interface QuestReward {
  type: 'passive' | 'skill_gem' | 'item' | 'respec';
  id?: string;
  count?: number;
}

// Общий тип для всей базы данных
export interface Poe2Database {
  version: string;
  lastUpdated: string;
  skillGems: SkillGem[];
  supportGems: SkillGem[];
  baseItems: BaseItem[];
  uniqueItems: UniqueItem[];
  modifiers: ItemModifier[];
  passiveTree: PassiveTree;
  monsters: Monster[];
  quests: Quest[];
}
