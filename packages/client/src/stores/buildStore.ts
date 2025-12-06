import { create } from 'zustand';
import type { PoBBuild, PoBSkillGroup, PoBItem } from '../utils/pobImport';

interface BuildState {
  // Build data
  buildName: string;
  className: string;
  ascendancy: string | null;
  level: number;
  passiveNodes: number[];
  buildXml: string | null;
  skills: PoBSkillGroup[];
  items: PoBItem[];
  mainSkillIndex: number;

  // Actions
  loadFromPoBBuild: (build: PoBBuild) => void;
  setBuildName: (name: string) => void;
  setClassName: (name: string) => void;
  setLevel: (level: number) => void;
  reset: () => void;
}

const initialState = {
  buildName: 'New Build',
  className: 'Warrior',
  ascendancy: null,
  level: 1,
  passiveNodes: [],
  buildXml: null,
  skills: [],
  items: [],
  mainSkillIndex: 0,
};

export const useBuildStore = create<BuildState>((set) => ({
  ...initialState,

  loadFromPoBBuild: (build: PoBBuild) => {
    console.log('Store: Loading build', build.className, 'Level', build.level);
    console.log('Store: Skills count', build.skills?.length || 0);
    console.log('Store: Items count', build.items?.length || 0);
    set({
      buildName: build.className ? `Imported ${build.className}` : 'Imported Build',
      className: build.className || 'Warrior',
      ascendancy: build.ascendancy || null,
      level: build.level || 1,
      passiveNodes: build.passiveNodes || [],
      buildXml: build.xml || null,
      skills: build.skills || [],
      items: build.items || [],
      mainSkillIndex: build.mainSkillIndex || 0,
    });
  },

  setBuildName: (name) => set({ buildName: name }),
  setClassName: (name) => set({ className: name }),
  setLevel: (level) => set({ level }),
  reset: () => set(initialState),
}));
