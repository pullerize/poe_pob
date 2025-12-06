/**
 * Path of Building 2 Web - ModDB
 *
 * Name-indexed modifier storage optimized for fast lookups by mod name.
 * Ported from: src/Classes/ModDB.lua
 *
 * ModDB stores mods in a hash map keyed by mod name, making lookups
 * very fast when you know what mod you're looking for.
 */

import { Mod, ModDBInterface } from './types';
import { ModStore } from './ModStore';

export class ModDB extends ModStore implements ModDBInterface {
  /** Mods indexed by name */
  mods: Record<string, Mod[]> = {};

  constructor(parent?: ModStore) {
    super(parent);
  }

  // ============================================================================
  // Mod Management
  // ============================================================================

  /**
   * Add a single mod to the database
   */
  addMod(mod: Mod): void {
    if (!this.mods[mod.name]) {
      this.mods[mod.name] = [];
    }
    this.mods[mod.name].push(mod);
  }

  /**
   * Add multiple mods to the database
   */
  addList(mods: Mod[]): void {
    for (const mod of mods) {
      this.addMod(mod);
    }
  }

  /**
   * Add all mods from another ModDB
   */
  addDB(db: ModDBInterface): void {
    for (const name in db.mods) {
      if (!this.mods[name]) {
        this.mods[name] = [];
      }
      this.mods[name].push(...db.mods[name]);
    }
  }

  /**
   * Replace an existing mod with a new one
   */
  replaceMod(oldMod: Mod, newMod: Mod): void {
    const mods = this.mods[oldMod.name];
    if (mods) {
      const index = mods.indexOf(oldMod);
      if (index !== -1) {
        mods.splice(index, 1);
      }
    }
    this.addMod(newMod);
  }

  /**
   * Remove a specific mod
   */
  removeMod(mod: Mod): void {
    const mods = this.mods[mod.name];
    if (mods) {
      const index = mods.indexOf(mod);
      if (index !== -1) {
        mods.splice(index, 1);
      }
    }
  }

  /**
   * Clear all mods
   */
  clear(): void {
    this.mods = {};
    this.conditions = {};
    this.multipliers = {};
  }

  /**
   * Check if the database has any mods with the given name
   */
  hasMod(modName: string): boolean {
    return (this.mods[modName]?.length ?? 0) > 0;
  }

  /**
   * Get all mods with a given name
   */
  getMods(modName: string): Mod[] {
    return this.mods[modName] ?? [];
  }

  // ============================================================================
  // ModStore Implementation
  // ============================================================================

  protected iterateMods(
    callback: (mod: Mod) => void,
    ...modNames: string[]
  ): void {
    // If specific mod names are requested, only iterate those
    if (modNames.length > 0) {
      for (const name of modNames) {
        const mods = this.mods[name];
        if (mods) {
          for (const mod of mods) {
            callback(mod);
          }
        }
      }
    } else {
      // Iterate all mods
      for (const name in this.mods) {
        for (const mod of this.mods[name]) {
          callback(mod);
        }
      }
    }

    // Also iterate parent
    if (this.parent instanceof ModDB) {
      this.parent.iterateMods(callback, ...modNames);
    }
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Create a shallow copy of this ModDB
   */
  clone(): ModDB {
    const db = new ModDB(this.parent);
    for (const name in this.mods) {
      db.mods[name] = [...this.mods[name]];
    }
    db.conditions = { ...this.conditions };
    db.multipliers = { ...this.multipliers };
    return db;
  }

  /**
   * Get count of all mods
   */
  get modCount(): number {
    let count = 0;
    for (const name in this.mods) {
      count += this.mods[name].length;
    }
    return count;
  }

  /**
   * Get all unique mod names
   */
  get modNames(): string[] {
    return Object.keys(this.mods);
  }
}
