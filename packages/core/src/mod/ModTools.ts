/**
 * Path of Building 2 Web - ModTools
 *
 * Utility functions for creating and manipulating mods.
 * Ported from: src/Modules/ModTools.lua
 */

import {
  Mod,
  ModType,
  ModTag,
  ModFlagValue,
  KeywordFlagValue,
} from './types';

/**
 * Create a new modifier
 *
 * @param name - Modifier name (e.g., 'Damage', 'Life')
 * @param type - Modifier type (BASE, INC, MORE, FLAG, OVERRIDE, LIST)
 * @param value - Modifier value
 * @param source - Source of the modifier
 * @param flags - Mod flags (64-bit)
 * @param keywordFlags - Keyword flags (64-bit)
 * @param tags - Conditional tags
 */
export function createMod(
  name: string,
  type: ModType,
  value: number | boolean | unknown[],
  source?: string,
  flags: ModFlagValue = 0n,
  keywordFlags: KeywordFlagValue = 0n,
  ...tags: ModTag[]
): Mod {
  return {
    name,
    type,
    value,
    flags,
    keywordFlags,
    source,
    tags,
  };
}

/**
 * Shorthand for creating a BASE mod
 */
export function baseMod(
  name: string,
  value: number,
  ...tags: ModTag[]
): Mod {
  return createMod(name, 'BASE', value, undefined, 0n, 0n, ...tags);
}

/**
 * Shorthand for creating an INC mod
 */
export function incMod(
  name: string,
  value: number,
  ...tags: ModTag[]
): Mod {
  return createMod(name, 'INC', value, undefined, 0n, 0n, ...tags);
}

/**
 * Shorthand for creating a MORE mod
 */
export function moreMod(
  name: string,
  value: number,
  ...tags: ModTag[]
): Mod {
  return createMod(name, 'MORE', value, undefined, 0n, 0n, ...tags);
}

/**
 * Shorthand for creating a FLAG mod
 */
export function flagMod(
  name: string,
  ...tags: ModTag[]
): Mod {
  return createMod(name, 'FLAG', true, undefined, 0n, 0n, ...tags);
}

/**
 * Shorthand for creating an OVERRIDE mod
 */
export function overrideMod(
  name: string,
  value: number,
  ...tags: ModTag[]
): Mod {
  return createMod(name, 'OVERRIDE', value, undefined, 0n, 0n, ...tags);
}

/**
 * Shorthand for creating a LIST mod
 */
export function listMod(
  name: string,
  value: unknown,
  ...tags: ModTag[]
): Mod {
  return createMod(name, 'LIST', [value], undefined, 0n, 0n, ...tags);
}

// ============================================================================
// Tag Helpers
// ============================================================================

/**
 * Create a Condition tag
 */
export function condition(varName: string, neg = false): ModTag {
  return {
    type: 'Condition',
    var: varName,
    neg,
  };
}

/**
 * Create an ActorCondition tag
 */
export function actorCondition(
  varName: string,
  actor: 'enemy' | 'parent' | 'player' = 'enemy',
  neg = false
): ModTag {
  return {
    type: 'ActorCondition',
    var: varName,
    actor,
    neg,
  };
}

/**
 * Create a Multiplier tag
 */
export function multiplier(
  varName: string,
  options: {
    div?: number;
    limit?: number;
    limitTotal?: boolean;
    globalLimit?: number;
    globalLimitKey?: string;
  } = {}
): ModTag {
  return {
    type: 'Multiplier',
    var: varName,
    ...options,
  };
}

/**
 * Create a PerStat tag
 */
export function perStat(
  stat: string,
  options: {
    div?: number;
    limit?: number;
    limitTotal?: boolean;
  } = {}
): ModTag {
  return {
    type: 'PerStat',
    stat,
    ...options,
  };
}

/**
 * Create a StatThreshold tag
 */
export function statThreshold(
  stat: string,
  threshold: number,
  upper = false
): ModTag {
  return {
    type: 'StatThreshold',
    stat,
    threshold,
    upper,
  };
}

/**
 * Create a SkillType tag
 */
export function skillType(skillTypeValue: number, neg = false): ModTag {
  return {
    type: 'SkillType',
    skillType: skillTypeValue,
    neg,
  };
}

/**
 * Create a SkillName tag
 */
export function skillName(name: string, neg = false): ModTag {
  return {
    type: 'SkillName',
    skillName: name,
    neg,
  };
}

/**
 * Create a SlotName tag
 */
export function slotName(name: string, neg = false): ModTag {
  return {
    type: 'SlotName',
    slotName: name,
    neg,
  };
}

/**
 * Create a GlobalEffect tag
 */
export function globalEffect(
  effectType: 'Buff' | 'Debuff' | 'Guard' | 'Aura' | 'AuraDebuff' | 'Curse' | 'Link',
  effectName?: string,
  options: {
    effectStackVar?: string;
    effectCond?: string;
    unscalable?: boolean;
  } = {}
): ModTag {
  return {
    type: 'GlobalEffect',
    effectType,
    effectName,
    ...options,
  };
}

/**
 * Create a Limit tag
 */
export function limit(value: number): ModTag {
  return {
    type: 'Limit',
    value,
  };
}

// ============================================================================
// Mod Source Helpers
// ============================================================================

/**
 * Set the source of a mod
 */
export function setSource(mod: Mod, source: string): Mod {
  return {
    ...mod,
    source,
  };
}

/**
 * Set the source slot of a mod
 */
export function setSourceSlot(mod: Mod, slot: string): Mod {
  return {
    ...mod,
    sourceSlot: slot,
  };
}

/**
 * Clone a mod with a new source
 */
export function cloneMod(mod: Mod, newSource?: string): Mod {
  return {
    ...mod,
    source: newSource ?? mod.source,
    tags: [...mod.tags],
  };
}

// ============================================================================
// Mod Value Helpers
// ============================================================================

/**
 * Scale a mod's value by a factor
 */
export function scaleMod(mod: Mod, scale: number): Mod {
  if (typeof mod.value !== 'number') {
    return mod;
  }
  return {
    ...mod,
    value: mod.value * scale,
  };
}

/**
 * Round a mod's value
 */
export function roundMod(mod: Mod, precision = 0): Mod {
  if (typeof mod.value !== 'number') {
    return mod;
  }
  const factor = Math.pow(10, precision);
  return {
    ...mod,
    value: Math.round(mod.value * factor) / factor,
  };
}

// ============================================================================
// Mod Comparison
// ============================================================================

/**
 * Check if two mods are equivalent (same parameters, ignoring value)
 */
export function modsEquivalent(a: Mod, b: Mod): boolean {
  if (a.name !== b.name) return false;
  if (a.type !== b.type) return false;
  if (a.flags !== b.flags) return false;
  if (a.keywordFlags !== b.keywordFlags) return false;
  if (a.tags.length !== b.tags.length) return false;

  for (let i = 0; i < a.tags.length; i++) {
    if (JSON.stringify(a.tags[i]) !== JSON.stringify(b.tags[i])) {
      return false;
    }
  }

  return true;
}

/**
 * Check if two mods are identical (including value)
 */
export function modsIdentical(a: Mod, b: Mod): boolean {
  if (!modsEquivalent(a, b)) return false;
  return a.value === b.value;
}
