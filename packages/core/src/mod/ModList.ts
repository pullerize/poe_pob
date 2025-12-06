/**
 * Path of Building 2 Web - ModList
 *
 * Array-based modifier storage for linear iteration.
 * Ported from: src/Classes/ModList.lua
 *
 * ModList stores mods in a flat array, which is better suited for
 * skill-specific mods or temporary mod collections where you need
 * to iterate all mods rather than look up specific names.
 */

import { Mod, ModListInterface, ModType } from './types';
import { ModStore } from './ModStore';

export class ModList extends ModStore implements ModListInterface {
  /** Flat array of mods */
  mods: Mod[] = [];

  constructor(parent?: ModStore) {
    super(parent);
  }

  // ============================================================================
  // Mod Management
  // ============================================================================

  /**
   * Add a single mod to the list
   */
  addMod(mod: Mod): void {
    this.mods.push(mod);
  }

  /**
   * Add multiple mods to the list
   */
  addList(mods: Mod[]): void {
    this.mods.push(...mods);
  }

  /**
   * Merge a mod with existing mods that have the same parameters.
   * If a matching mod is found, their values are combined.
   * Otherwise, the mod is added as new.
   */
  mergeMod(mod: Mod): void {
    // Look for an existing mod with the same parameters
    for (const existing of this.mods) {
      if (this.compareModParams(existing, mod)) {
        // Merge values
        if (typeof existing.value === 'number' && typeof mod.value === 'number') {
          existing.value += mod.value;
        } else if (Array.isArray(existing.value) && Array.isArray(mod.value)) {
          existing.value.push(...mod.value);
        }
        return;
      }
    }

    // No match found, add as new
    this.mods.push(mod);
  }

  /**
   * Remove a specific mod
   */
  removeMod(mod: Mod): void {
    const index = this.mods.indexOf(mod);
    if (index !== -1) {
      this.mods.splice(index, 1);
    }
  }

  /**
   * Clear all mods
   */
  clear(): void {
    this.mods = [];
    this.conditions = {};
    this.multipliers = {};
  }

  // ============================================================================
  // ModStore Implementation
  // ============================================================================

  protected iterateMods(
    callback: (mod: Mod) => void,
    ...modNames: string[]
  ): void {
    const nameSet = modNames.length > 0 ? new Set(modNames) : null;

    for (const mod of this.mods) {
      if (nameSet === null || nameSet.has(mod.name)) {
        callback(mod);
      }
    }

    // Also iterate parent
    if (this.parent instanceof ModList) {
      this.parent.iterateMods(callback, ...modNames);
    }
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Compare two mods to see if they have the same parameters
   * (excluding value)
   */
  private compareModParams(a: Mod, b: Mod): boolean {
    if (a.name !== b.name) return false;
    if (a.type !== b.type) return false;
    if (a.flags !== b.flags) return false;
    if (a.keywordFlags !== b.keywordFlags) return false;
    if (a.source !== b.source) return false;

    // Compare tags
    if (a.tags.length !== b.tags.length) return false;

    for (let i = 0; i < a.tags.length; i++) {
      const tagA = a.tags[i];
      const tagB = b.tags[i];

      if (tagA.type !== tagB.type) return false;

      // Deep compare tag properties
      const keysA = Object.keys(tagA);
      const keysB = Object.keys(tagB);

      if (keysA.length !== keysB.length) return false;

      for (const key of keysA) {
        if ((tagA as Record<string, unknown>)[key] !== (tagB as Record<string, unknown>)[key]) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * Create a shallow copy of this ModList
   */
  clone(): ModList {
    const list = new ModList(this.parent);
    list.mods = [...this.mods];
    list.conditions = { ...this.conditions };
    list.multipliers = { ...this.multipliers };
    return list;
  }

  /**
   * Get count of mods
   */
  get modCount(): number {
    return this.mods.length;
  }

  /**
   * Filter mods by type
   */
  getModsByType(type: ModType): Mod[] {
    return this.mods.filter((mod) => mod.type === type);
  }

  /**
   * Filter mods by name
   */
  getModsByName(name: string): Mod[] {
    return this.mods.filter((mod) => mod.name === name);
  }

  /**
   * Get all unique mod names in this list
   */
  get modNames(): string[] {
    return [...new Set(this.mods.map((mod) => mod.name))];
  }
}
