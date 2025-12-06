/**
 * Path of Building 2 Web - ModStore
 *
 * Base class for modifier storage and evaluation.
 * Ported from: src/Classes/ModStore.lua
 *
 * ModStore provides the foundation for all stat calculations in PoB.
 * It handles evaluation of conditional modifiers (tags), hierarchical
 * lookups via parent chain, and all the core query methods (sum, more, flag, etc.)
 */

import {
  Mod,
  ModType,
  ModTag,
  ModConfig,
  ModStoreInterface,
  Actor,
  GlobalLimits,
  hasFlag,
  bor,
} from './types';

export abstract class ModStore implements ModStoreInterface {
  parent?: ModStore;
  actor?: Actor;

  // Local condition and multiplier storage
  protected conditions: Record<string, boolean> = {};
  protected multipliers: Record<string, number> = {};

  constructor(parent?: ModStore) {
    this.parent = parent;
  }

  // ============================================================================
  // Abstract methods - must be implemented by subclasses
  // ============================================================================

  protected abstract iterateMods(
    callback: (mod: Mod) => void,
    ...modNames: string[]
  ): void;

  // ============================================================================
  // Condition & Multiplier Management
  // ============================================================================

  setCondition(name: string, value: boolean): void {
    this.conditions[name] = value;
  }

  getCondition(varName: string, cfg?: ModConfig | null, noMod?: boolean): boolean {
    // Check override first
    if (cfg?.overrideCond?.[varName] !== undefined) {
      return cfg.overrideCond[varName];
    }

    // Check local conditions
    if (this.conditions[varName] !== undefined) {
      return this.conditions[varName];
    }

    // Check parent
    if (this.parent) {
      return this.parent.getCondition(varName, cfg, noMod);
    }

    // Check mods for condition flag
    if (!noMod) {
      return this.flag(cfg ?? null, `Condition:${varName}`);
    }

    return false;
  }

  setMultiplier(name: string, value: number): void {
    this.multipliers[name] = value;
  }

  getMultiplier(varName: string, cfg?: ModConfig | null, noMod?: boolean): number {
    // Check for override
    const override = this.override(cfg ?? null, `Multiplier:${varName}`);
    if (override !== undefined) {
      return override;
    }

    // Sum local + parent + mods
    let total = this.multipliers[varName] ?? 0;

    if (this.parent) {
      total += this.parent.getMultiplier(varName, cfg, true);
    }

    if (!noMod) {
      total += this.sum('BASE', cfg ?? null, `Multiplier:${varName}`);
    }

    return total;
  }

  // ============================================================================
  // Core Query Methods
  // ============================================================================

  sum(type: ModType, cfg: ModConfig | null, ...modNames: string[]): number {
    let total = 0;
    const globalLimits: GlobalLimits = {};

    this.iterateMods((mod) => {
      if (mod.type === type && this.evalMod(mod, cfg, globalLimits)) {
        const value = this.evalModValue(mod, cfg, globalLimits);
        if (typeof value === 'number') {
          total += value;
        }
      }
    }, ...modNames);

    return total;
  }

  more(cfg: ModConfig | null, ...modNames: string[]): number {
    let product = 1;
    const globalLimits: GlobalLimits = {};

    this.iterateMods((mod) => {
      if (mod.type === 'MORE' && this.evalMod(mod, cfg, globalLimits)) {
        const value = this.evalModValue(mod, cfg, globalLimits);
        if (typeof value === 'number') {
          // MORE mods are multiplicative: (1 + value/100)
          product *= 1 + value / 100;
        }
      }
    }, ...modNames);

    return product;
  }

  flag(cfg: ModConfig | null, ...modNames: string[]): boolean {
    let result = false;

    this.iterateMods((mod) => {
      if (mod.type === 'FLAG' && this.evalMod(mod, cfg)) {
        result = true;
      }
    }, ...modNames);

    return result;
  }

  override(cfg: ModConfig | null, ...modNames: string[]): number | undefined {
    let result: number | undefined;

    this.iterateMods((mod) => {
      if (mod.type === 'OVERRIDE' && this.evalMod(mod, cfg)) {
        if (result === undefined && typeof mod.value === 'number') {
          result = mod.value;
        }
      }
    }, ...modNames);

    return result;
  }

  list(cfg: ModConfig | null, ...modNames: string[]): unknown[] {
    const result: unknown[] = [];

    this.iterateMods((mod) => {
      if (mod.type === 'LIST' && this.evalMod(mod, cfg)) {
        if (Array.isArray(mod.value)) {
          result.push(...mod.value);
        } else {
          result.push(mod.value);
        }
      }
    }, ...modNames);

    return result;
  }

  // ============================================================================
  // Mod Evaluation
  // ============================================================================

  /**
   * Evaluate if a mod should apply given the current configuration.
   * This checks all mod tags (conditions, multipliers, thresholds, etc.)
   */
  protected evalMod(mod: Mod, cfg: ModConfig | null, globalLimits?: GlobalLimits): boolean {
    // Check flag match
    if (cfg?.flags !== undefined && mod.flags !== 0n) {
      if (!hasFlag(cfg.flags, mod.flags)) {
        return false;
      }
    }

    // Check keyword flag match
    if (cfg?.keywordFlags !== undefined && mod.keywordFlags !== 0n) {
      // Default: at least one flag must match (OR)
      const matchAll = hasFlag(mod.keywordFlags, 1n << 63n); // MatchAll flag
      const modKwFlags = mod.keywordFlags & ~(1n << 63n); // Remove MatchAll flag

      if (matchAll) {
        // All flags must match
        if ((cfg.keywordFlags & modKwFlags) !== modKwFlags) {
          return false;
        }
      } else {
        // At least one flag must match
        if ((cfg.keywordFlags & modKwFlags) === 0n) {
          return false;
        }
      }
    }

    // Check source match
    if (cfg?.source !== undefined && mod.source !== undefined) {
      if (mod.source !== cfg.source) {
        return false;
      }
    }

    // Evaluate all tags
    for (const tag of mod.tags) {
      if (!this.evalTag(tag, cfg, globalLimits)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Evaluate a single tag condition
   */
  protected evalTag(tag: ModTag, cfg: ModConfig | null, globalLimits?: GlobalLimits): boolean {
    const negated = tag.neg ?? false;
    let result = true;

    switch (tag.type) {
      case 'Condition': {
        if (tag.varList) {
          // OR list of conditions
          result = tag.varList.some((v) => this.getCondition(v, cfg));
        } else {
          result = this.getCondition(tag.var, cfg);
        }
        break;
      }

      case 'ActorCondition': {
        const actor = tag.actor ?? 'enemy';
        if (actor === 'enemy' && this.actor?.type === 'player') {
          // Check enemy conditions
          // For now, check in config overrides
          result = cfg?.overrideCond?.[tag.var] ?? false;
        } else if (actor === 'parent' && this.actor?.parent) {
          // Check parent actor conditions
          result = this.actor.parent.modDB.getCondition(tag.var, cfg);
        } else {
          result = this.getCondition(tag.var, cfg);
        }
        break;
      }

      case 'Multiplier': {
        // Multiplier tags don't gate the mod, they scale its value
        // So always return true here
        return true;
      }

      case 'MultiplierThreshold': {
        const mult = this.getMultiplier(tag.var, cfg);
        if (tag.upper) {
          result = mult >= tag.threshold;
        } else {
          result = mult >= tag.threshold;
        }
        break;
      }

      case 'PerStat': {
        // PerStat tags scale value, don't gate
        return true;
      }

      case 'StatThreshold': {
        // TODO: Implement stat lookups
        // For now, return true
        return true;
      }

      case 'SkillType': {
        // TODO: Implement skill type checking
        return true;
      }

      case 'SkillName': {
        if (cfg?.skillName) {
          if (tag.skillNameList) {
            result = tag.skillNameList.includes(cfg.skillName);
          } else {
            result = tag.skillName === cfg.skillName;
          }
        } else {
          result = false;
        }
        break;
      }

      case 'SkillPart': {
        if (cfg?.skillPart !== undefined) {
          if (tag.skillPartList) {
            result = tag.skillPartList.includes(cfg.skillPart);
          } else {
            result = tag.skillPart === cfg.skillPart;
          }
        }
        break;
      }

      case 'SlotName': {
        if (cfg?.slotName) {
          if (tag.slotNameList) {
            result = tag.slotNameList.includes(cfg.slotName);
          } else {
            result = tag.slotName === cfg.slotName;
          }
        } else {
          result = false;
        }
        break;
      }

      case 'ModFlagOr': {
        if (cfg?.flags !== undefined) {
          result = (cfg.flags & tag.modFlags) !== 0n;
        } else {
          result = true;
        }
        break;
      }

      case 'KeywordFlagAnd': {
        if (cfg?.keywordFlags !== undefined) {
          result = (cfg.keywordFlags & tag.keywordFlags) === tag.keywordFlags;
        } else {
          result = true;
        }
        break;
      }

      case 'GlobalEffect': {
        // Global effects are always active if conditions are met
        // The effectCond check would happen here
        if (tag.effectCond) {
          result = this.getCondition(tag.effectCond, cfg);
        }
        break;
      }

      case 'Limit':
      case 'DistanceRamp':
      case 'PercentStat':
        // These modify value, don't gate
        return true;

      default:
        // Unknown tag type, pass through
        return true;
    }

    return negated ? !result : result;
  }

  /**
   * Evaluate the final value of a mod, applying all scaling tags
   */
  protected evalModValue(
    mod: Mod,
    cfg: ModConfig | null,
    globalLimits?: GlobalLimits
  ): number | boolean | unknown[] {
    if (typeof mod.value !== 'number') {
      return mod.value;
    }

    let value = mod.value;

    for (const tag of mod.tags) {
      switch (tag.type) {
        case 'Multiplier': {
          const mult = this.getMultiplier(tag.var, cfg);
          const div = tag.div ?? 1;

          if (tag.limitTotal) {
            // Apply limit after multiplication
            const scaled = Math.floor((value * mult) / div);
            if (tag.limit !== undefined) {
              value = Math.min(scaled, tag.limit);
            } else {
              value = scaled;
            }
          } else {
            // Apply limit before multiplication
            const effectiveMult = tag.limit !== undefined ? Math.min(mult, tag.limit) : mult;
            value = Math.floor((value * effectiveMult) / div);
          }

          // Global limit tracking
          if (tag.globalLimit !== undefined && tag.globalLimitKey && globalLimits) {
            const key = tag.globalLimitKey;
            const used = globalLimits[key] ?? 0;
            const remaining = tag.globalLimit - used;
            value = Math.min(value, remaining);
            globalLimits[key] = used + value;
          }
          break;
        }

        case 'PerStat': {
          // TODO: Get stat value from actor
          const stat = cfg?.skillStats?.[tag.stat] ?? 0;
          const div = tag.div ?? 1;

          if (tag.limitTotal) {
            const scaled = Math.floor((value * stat) / div);
            value = tag.limit !== undefined ? Math.min(scaled, tag.limit) : scaled;
          } else {
            const effectiveStat = tag.limit !== undefined ? Math.min(stat, tag.limit) : stat;
            value = Math.floor((value * effectiveStat) / div);
          }
          break;
        }

        case 'PercentStat': {
          const stat = cfg?.skillStats?.[tag.stat] ?? 0;
          value = Math.floor((stat * tag.percent) / 100);
          break;
        }

        case 'Limit': {
          value = Math.min(value, tag.value);
          break;
        }

        case 'DistanceRamp': {
          const dist = cfg?.skillDist ?? 0;
          const ramp = tag.ramp;

          if (ramp.length === 0) break;

          // Find the appropriate ramp segment
          if (dist <= ramp[0][0]) {
            value *= ramp[0][1];
          } else if (dist >= ramp[ramp.length - 1][0]) {
            value *= ramp[ramp.length - 1][1];
          } else {
            // Interpolate between segments
            for (let i = 0; i < ramp.length - 1; i++) {
              if (dist >= ramp[i][0] && dist <= ramp[i + 1][0]) {
                const t = (dist - ramp[i][0]) / (ramp[i + 1][0] - ramp[i][0]);
                const mult = ramp[i][1] + t * (ramp[i + 1][1] - ramp[i][1]);
                value *= mult;
                break;
              }
            }
          }
          break;
        }
      }
    }

    return value;
  }
}
