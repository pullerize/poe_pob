/**
 * Path of Building 2 Web - Mod System Types
 *
 * Ported from:
 * - src/Classes/ModStore.lua
 * - src/Classes/ModDB.lua
 * - src/Classes/ModList.lua
 * - src/Data/Global.lua
 */

// ============================================================================
// Mod Types (equivalent to Lua ModType)
// ============================================================================

export type ModType = 'BASE' | 'INC' | 'MORE' | 'FLAG' | 'OVERRIDE' | 'LIST';

// ============================================================================
// Mod Flags (64-bit flags from Global.lua)
// Using BigInt for 64-bit support
// ============================================================================

export const ModFlag = {
  // Weapon types
  Axe:        1n << 0n,
  Bow:        1n << 1n,
  Claw:       1n << 2n,
  Dagger:     1n << 3n,
  Mace:       1n << 4n,
  Staff:      1n << 5n,
  Sword:      1n << 6n,
  Wand:       1n << 7n,
  Unarmed:    1n << 8n,
  Crossbow:   1n << 9n,
  Flail:      1n << 10n,
  Spear:      1n << 11n,
  Quarterstaff: 1n << 12n,
  Trap:       1n << 13n,

  // Weapon classes
  Melee:      1n << 16n,
  Ranged:     1n << 17n,
  Weapon:     1n << 18n,
  Weapon1H:   1n << 19n,
  Weapon2H:   1n << 20n,
  WeaponMelee: 1n << 21n,
  WeaponRanged: 1n << 22n,

  // Attack types
  Attack:     1n << 24n,
  Spell:      1n << 25n,
  Hit:        1n << 26n,
  Ailment:    1n << 27n,

  // Damage types
  Cast:       1n << 28n,
  Brand:      1n << 29n,
  Totem:      1n << 30n,
  Mine:       1n << 31n,

  // Minion
  Minion:     1n << 32n,

  // DoT types
  Dot:        1n << 33n,
  Bleed:      1n << 34n,
  Poison:     1n << 35n,
  Ignite:     1n << 36n,

  // Area
  Area:       1n << 40n,
  Projectile: 1n << 41n,
  Chaining:   1n << 42n,

  // Duration
  Duration:   1n << 44n,
} as const;

export type ModFlagValue = bigint;

// ============================================================================
// Keyword Flags (from Global.lua KeywordFlag)
// ============================================================================

export const KeywordFlag = {
  // Damage types
  Physical:   1n << 0n,
  Lightning:  1n << 1n,
  Cold:       1n << 2n,
  Fire:       1n << 3n,
  Chaos:      1n << 4n,
  Elemental:  1n << 5n,  // Lightning | Cold | Fire

  // Attack types
  Attack:     1n << 8n,
  Spell:      1n << 9n,

  // Sources
  Aura:       1n << 12n,
  Curse:      1n << 13n,
  Warcry:     1n << 14n,
  Stance:     1n << 15n,
  Hex:        1n << 16n,
  Mark:       1n << 17n,

  // Minion types
  Minion:     1n << 20n,
  Totem:      1n << 21n,
  Trap:       1n << 22n,
  Mine:       1n << 23n,

  // Misc
  Movement:   1n << 24n,
  Vaal:       1n << 25n,
  Nova:       1n << 26n,
  Slam:       1n << 27n,
  Strike:     1n << 28n,
  Travel:     1n << 29n,

  // Combined flags
  MatchAll:   1n << 63n,  // All keyword flags must match
} as const;

export type KeywordFlagValue = bigint;

// ============================================================================
// Mod Tags - Conditional modifiers
// ============================================================================

export type ModTagType =
  | 'Condition'
  | 'ActorCondition'
  | 'Multiplier'
  | 'MultiplierThreshold'
  | 'PerStat'
  | 'PercentStat'
  | 'StatThreshold'
  | 'DistanceRamp'
  | 'Limit'
  | 'SkillType'
  | 'SkillName'
  | 'SkillId'
  | 'SkillPart'
  | 'SlotName'
  | 'ModFlagOr'
  | 'KeywordFlagAnd'
  | 'GlobalEffect'
  | 'SocketedIn'
  | 'ItemCondition'
  | 'MonsterTag';

export interface ModTagBase {
  type: ModTagType;
  neg?: boolean;  // Negate the condition
}

export interface ConditionTag extends ModTagBase {
  type: 'Condition';
  var: string;  // Condition name (e.g., 'Ignited', 'CritRecently')
  varList?: string[];  // OR list of conditions
}

export interface ActorConditionTag extends ModTagBase {
  type: 'ActorCondition';
  var: string;
  actor?: 'enemy' | 'parent' | 'player';  // Defaults to 'enemy'
}

export interface MultiplierTag extends ModTagBase {
  type: 'Multiplier';
  var: string;  // Multiplier name
  div?: number;  // Division factor
  limit?: number;  // Max value before division
  limitTotal?: boolean;  // Apply limit after multiplication
  globalLimit?: number;
  globalLimitKey?: string;
}

export interface MultiplierThresholdTag extends ModTagBase {
  type: 'MultiplierThreshold';
  var: string;
  threshold: number;
  upper?: boolean;  // True = above threshold, False = below
}

export interface PerStatTag extends ModTagBase {
  type: 'PerStat';
  stat: string;  // Stat name (e.g., 'Str', 'Life')
  div?: number;
  limit?: number;
  limitTotal?: boolean;
  globalLimit?: number;
  globalLimitKey?: string;
}

export interface PercentStatTag extends ModTagBase {
  type: 'PercentStat';
  stat: string;
  percent: number;
}

export interface StatThresholdTag extends ModTagBase {
  type: 'StatThreshold';
  stat: string;
  threshold: number;
  upper?: boolean;
}

export interface DistanceRampTag extends ModTagBase {
  type: 'DistanceRamp';
  ramp: [number, number][];  // [[distance, multiplier], ...]
}

export interface LimitTag extends ModTagBase {
  type: 'Limit';
  value: number;
}

export interface SkillTypeTag extends ModTagBase {
  type: 'SkillType';
  skillType: number;  // SkillType enum value
}

export interface SkillNameTag extends ModTagBase {
  type: 'SkillName';
  skillName: string;
  skillNameList?: string[];
}

export interface SkillIdTag extends ModTagBase {
  type: 'SkillId';
  skillId: string;
}

export interface SkillPartTag extends ModTagBase {
  type: 'SkillPart';
  skillPart: number;
  skillPartList?: number[];
}

export interface SlotNameTag extends ModTagBase {
  type: 'SlotName';
  slotName: string;
  slotNameList?: string[];
}

export interface ModFlagOrTag extends ModTagBase {
  type: 'ModFlagOr';
  modFlags: bigint;
}

export interface KeywordFlagAndTag extends ModTagBase {
  type: 'KeywordFlagAnd';
  keywordFlags: bigint;
}

export interface GlobalEffectTag extends ModTagBase {
  type: 'GlobalEffect';
  effectType: 'Buff' | 'Debuff' | 'Guard' | 'Aura' | 'AuraDebuff' | 'Curse' | 'Link';
  effectName?: string;
  effectStackVar?: string;
  effectCond?: string;
  unscalable?: boolean;
}

export interface SocketedInTag extends ModTagBase {
  type: 'SocketedIn';
  slotName: string;
}

export interface ItemConditionTag extends ModTagBase {
  type: 'ItemCondition';
  var: string;
  varList?: string[];
}

export interface MonsterTagTag extends ModTagBase {
  type: 'MonsterTag';
  tag: string;
}

export type ModTag =
  | ConditionTag
  | ActorConditionTag
  | MultiplierTag
  | MultiplierThresholdTag
  | PerStatTag
  | PercentStatTag
  | StatThresholdTag
  | DistanceRampTag
  | LimitTag
  | SkillTypeTag
  | SkillNameTag
  | SkillIdTag
  | SkillPartTag
  | SlotNameTag
  | ModFlagOrTag
  | KeywordFlagAndTag
  | GlobalEffectTag
  | SocketedInTag
  | ItemConditionTag
  | MonsterTagTag;

// ============================================================================
// Core Mod Structure
// ============================================================================

export interface Mod {
  /** Modifier name (e.g., 'Damage', 'Life', 'Str') */
  name: string;

  /** Modifier type */
  type: ModType;

  /** Modifier value */
  value: number | boolean | unknown[];

  /** 64-bit mod flags */
  flags: bigint;

  /** 64-bit keyword flags */
  keywordFlags: bigint;

  /** Source of the modifier (e.g., 'Item:Ring', 'Tree:12345') */
  source?: string;

  /** Source slot for items */
  sourceSlot?: string;

  /** Conditional tags */
  tags: ModTag[];
}

// ============================================================================
// Mod Configuration (passed during evaluation)
// ============================================================================

export interface ModConfig {
  /** Mod flags to match */
  flags?: bigint;

  /** Keyword flags to match */
  keywordFlags?: bigint;

  /** Source filter */
  source?: string;

  /** Slot name filter */
  slotName?: string;

  /** Skill name filter */
  skillName?: string;

  /** Skill part filter */
  skillPart?: number;

  /** Skill distance for ramp calculations */
  skillDist?: number;

  /** Actor type */
  actor?: 'player' | 'enemy' | 'minion';

  /** Override conditions for evaluation */
  overrideCond?: Record<string, boolean>;

  /** Skill stats for calculations */
  skillStats?: Record<string, number>;
}

// ============================================================================
// Actor Types
// ============================================================================

export type ActorType = 'player' | 'enemy' | 'minion';

export interface Actor {
  type: ActorType;
  modDB: ModDBInterface;
  conditions: Record<string, boolean>;
  multipliers: Record<string, number>;
  mainSkill?: ActiveSkill;
  parent?: Actor;  // For minions, reference to player
}

// ============================================================================
// Active Skill (forward declaration)
// ============================================================================

export interface ActiveSkill {
  activeEffect: {
    grantedEffect: {
      name: string;
      // ... more properties
    };
  };
  skillModList: ModListInterface;
  skillCfg: ModConfig;
  skillTypes: Record<number, boolean>;
  skillFlags: Record<string, boolean>;
  // ... more properties
}

// ============================================================================
// Mod Store Interface (base for ModDB and ModList)
// ============================================================================

export interface ModStoreInterface {
  parent?: ModStoreInterface;
  actor?: Actor;

  /** Sum all mods of given type */
  sum(type: ModType, cfg: ModConfig | null, ...modNames: string[]): number;

  /** Calculate more/less multiplier */
  more(cfg: ModConfig | null, ...modNames: string[]): number;

  /** Check if flag is set */
  flag(cfg: ModConfig | null, ...modNames: string[]): boolean;

  /** Get override value */
  override(cfg: ModConfig | null, ...modNames: string[]): number | undefined;

  /** Get list of mod values */
  list(cfg: ModConfig | null, ...modNames: string[]): unknown[];

  /** Get condition value */
  getCondition(varName: string, cfg?: ModConfig | null): boolean;

  /** Get multiplier value */
  getMultiplier(varName: string, cfg?: ModConfig | null): number;
}

// ============================================================================
// ModDB Interface (name-indexed storage)
// ============================================================================

export interface ModDBInterface extends ModStoreInterface {
  mods: Record<string, Mod[]>;

  addMod(mod: Mod): void;
  addList(mods: Mod[]): void;
  addDB(db: ModDBInterface): void;
  replaceMod(oldMod: Mod, newMod: Mod): void;
  clear(): void;
}

// ============================================================================
// ModList Interface (array storage)
// ============================================================================

export interface ModListInterface extends ModStoreInterface {
  mods: Mod[];

  addMod(mod: Mod): void;
  mergeMod(mod: Mod): void;
  clear(): void;
}

// ============================================================================
// Helper Types
// ============================================================================

/** Result of mod tabulation */
export interface TabulatedMod {
  mod: Mod;
  value: number;
}

/** Global limit tracking during calculation */
export interface GlobalLimits {
  [key: string]: number;
}

// ============================================================================
// Utility Functions Types
// ============================================================================

/** Bitwise OR for bigint */
export function bor(...flags: bigint[]): bigint {
  return flags.reduce((a, b) => a | b, 0n);
}

/** Bitwise AND for bigint */
export function band(...flags: bigint[]): bigint {
  return flags.reduce((a, b) => a & b, ~0n);
}

/** Check if flag is set */
export function hasFlag(value: bigint, flag: bigint): boolean {
  return (value & flag) === flag;
}
