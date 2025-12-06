/**
 * Path of Building 2 Web - Passive Tree Types
 *
 * Type definitions for the passive skill tree data structure.
 * Based on GGG's tree.json format.
 */

// ============================================================================
// Tree Data Structures (from tree.json)
// ============================================================================

export interface TreeData {
  /** Asset name to file mappings */
  assets: Record<string, string[]>;

  /** Minimum Y coordinate of the tree */
  min_y: number;

  /** Maximum Y coordinate of the tree */
  max_y: number;

  /** Minimum X coordinate of the tree */
  min_x: number;

  /** Maximum X coordinate of the tree */
  max_x: number;

  /** Node groups (clusters of nodes) */
  groups: (TreeGroup | null)[];

  /** All nodes in the tree, keyed by node ID */
  nodes: Record<string, TreeNode>;

  /** Orbit radii for positioning */
  constants: TreeConstants;

  /** Class starting positions */
  classes: TreeClass[];

  /** Extra images (decorative) */
  extraImages?: Record<string, TreeExtraImage>;

  /** Jewel slots */
  jewelSlots?: number[];

  /** DDS texture coordinates */
  ddsCoords?: Record<string, DDSCoords>;
}

export interface TreeConstants {
  /** Radius for each orbit level (0-9) */
  orbitRadii: number[];

  /** Angles for each node position in each orbit */
  orbitAnglesByOrbit?: number[][];

  /** Number of skill positions per orbit */
  skillsPerOrbit: number[];

  /** Base character attributes */
  characterAttributes?: Record<string, number>;
}

export interface TreeGroup {
  /** X position of the group */
  x: number;

  /** Y position of the group */
  y: number;

  /** Node IDs in this group */
  nodes: number[];

  /** Orbit indices present in this group */
  orbits: number[];

  /** Optional background image data */
  background?: {
    image: string;
    isHalfImage?: boolean;
    offsetX?: number;
    offsetY?: number;
  };

  /** Ascendancy name (if this is an ascendancy group) */
  ascendancyName?: string;
}

export interface TreeNode {
  /** Node ID (skill) */
  skill: number;

  /** Display name */
  name: string;

  /** Icon asset name */
  icon: string;

  /** Stat descriptions */
  stats: string[];

  /** Group index this node belongs to */
  group: number;

  /** Orbit number (0-9) */
  orbit: number;

  /** Index within the orbit */
  orbitIndex: number;

  /** Connected node IDs */
  out?: number[];

  /** Incoming connections */
  in?: number[];

  /** Is this a jewel socket? */
  isJewelSocket?: boolean;

  /** Expansion jewel data */
  expansionJewel?: {
    size: number;  // 1 = Small, 2 = Large
    index: number;
    proxy: number;
    parent?: number;
  };

  /** Is this a notable? */
  isNotable?: boolean;

  /** Is this a keystone? */
  isKeystone?: boolean;

  /** Is this a mastery? */
  isMastery?: boolean;

  /** Mastery effects */
  masteryEffects?: MasteryEffect[];

  /** Is this a multiple choice node? */
  isMultipleChoice?: boolean;

  /** Multiple choice options */
  isMultipleChoiceOption?: boolean;

  /** Classes that can start from this node */
  classStartIndex?: number;

  /** Ascendancy name (if this is an ascendancy node) */
  ascendancyName?: string;

  /** Is this an ascendancy start node? */
  isAscendancyStart?: boolean;

  /** Flavour text */
  flavourText?: string[];

  /** Reminder text */
  reminderText?: string[];

  /** Recipe for cluster jewels */
  recipe?: number[];

  /** Granted strength */
  grantedStrength?: number;

  /** Granted dexterity */
  grantedDexterity?: number;

  /** Granted intelligence */
  grantedIntelligence?: number;

  /** Granted passive skill points */
  grantedPassivePoints?: number;

  /** Active effect image */
  activeEffectImage?: string;

  /** Inactive icon */
  inactiveIcon?: string;

  /** Active icon */
  activeIcon?: string;
}

export interface MasteryEffect {
  /** Effect ID */
  effect: number;

  /** Stat descriptions */
  stats: string[];

  /** Reminder text */
  reminderText?: string[];
}

export interface TreeClass {
  /** Class name */
  name: string;

  /** Base strength */
  base_str: number;

  /** Base dexterity */
  base_dex: number;

  /** Base intelligence */
  base_int: number;

  /** Ascendancy classes */
  ascendancies: TreeAscendancy[];
}

export interface TreeAscendancy {
  /** Ascendancy ID */
  id: string;

  /** Ascendancy name */
  name: string;

  /** Flavour text */
  flavourText?: string;

  /** Flavour text bounds */
  flavourTextBounds?: { x: number; y: number; width: number; height: number };

  /** Flavour text colour */
  flavourTextColour?: string;
}

export interface TreeExtraImage {
  /** X position */
  x: number;

  /** Y position */
  y: number;

  /** Image asset name */
  image: string;
}

export interface DDSCoords {
  /** X coordinate in atlas */
  x: number;

  /** Y coordinate in atlas */
  y: number;

  /** Width */
  w: number;

  /** Height */
  h: number;
}

// ============================================================================
// Runtime Types (for PassiveSpec)
// ============================================================================

export type NodeType =
  | 'Normal'
  | 'Notable'
  | 'Keystone'
  | 'Socket'
  | 'Mastery'
  | 'ClassStart'
  | 'AscendClassStart';

export interface ProcessedNode extends TreeNode {
  /** Calculated X position */
  x: number;

  /** Calculated Y position */
  y: number;

  /** Node type */
  type: NodeType;

  /** Reference to group */
  groupData: TreeGroup;

  /** Linked nodes (processed) */
  linked: ProcessedNode[];

  /** Is this node allocated? */
  alloc: boolean;

  /** Allocation mode (0=normal, 1=weapon set 1, 2=weapon set 2) */
  allocMode: number;

  /** Path from start to this node */
  path: ProcessedNode[];

  /** Distance from start */
  pathDist: number;

  /** Nodes that depend on this node */
  depends: ProcessedNode[];

  /** Angle in radians */
  angle: number;

  /** Parsed modifier list */
  modList?: unknown[];  // Will be ModList when integrated

  /** Power values for this node */
  power?: {
    offence: number;
    defence: number;
    dps: number;
  };

  /** Jewels affecting this node through radius */
  intuitiveLeapLikesAffecting: ProcessedNode[];

  /** Selected mastery effect */
  selectedMasteryEffect?: number;
}

export interface ProcessedTree {
  /** Tree version */
  version: string;

  /** All processed nodes */
  nodes: Record<number, ProcessedNode>;

  /** All groups */
  groups: TreeGroup[];

  /** Class data */
  classes: TreeClass[];

  /** Tree bounds */
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };

  /** Orbit constants */
  constants: TreeConstants;

  /** Jewel socket nodes */
  jewelSockets: ProcessedNode[];

  /** Class start nodes */
  classStartNodes: Record<string, ProcessedNode>;
}

// ============================================================================
// Allocation State
// ============================================================================

export interface PassiveSpecState {
  /** Currently selected class index */
  classId: number;

  /** Currently selected ascendancy index */
  ascendClassId: number;

  /** Allocated node IDs */
  allocatedNodes: Set<number>;

  /** Mastery selections: nodeId -> effectId */
  masterySelections: Map<number, number>;

  /** Jewel data: socketId -> itemId */
  jewels: Map<number, string>;

  /** Total allocated points */
  allocatedPoints: number;

  /** Ascendancy points used */
  ascendancyPointsUsed: number;
}

// ============================================================================
// URL Encoding Types (for share codes)
// ============================================================================

export interface TreeURLData {
  /** Tree version */
  version: number;

  /** Class ID */
  classId: number;

  /** Ascendancy ID */
  ascendancyId: number;

  /** Allocated node IDs */
  nodes: number[];

  /** Mastery selections */
  masteries: [number, number][];  // [nodeId, effectId]

  /** Cluster jewel data (if any) */
  clusterJewels?: unknown[];
}
