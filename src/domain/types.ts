export type ElementType = "Glacio" | "Fusion" | "Electro" | "Aero" | "Spectro" | "Havoc";

export type WeaponType = "Broadblade" | "Sword" | "Pistols" | "Gauntlets" | "Rectifier";

export type Rarity = 4 | 5;

export type EchoCost = 1 | 3 | 4;

export type BuildStatus = "In Progress" | "Recommended" | "Optimized";

/**
 * Automatically determines BuildStatus from official / calculated proficiency grade:
 * - Grade S / SS / S+ -> "Optimized"
 * - Grade A / A+ -> "Recommended"
 * - Below Grade A (B, C, D, or unranked) -> "In Progress"
 */
export function getAutoBuildStatus(grade?: string): BuildStatus {
  if (!grade) return "In Progress";
  const clean = grade.trim().toUpperCase();
  if (clean === "SS" || clean === "S" || clean === "S+") {
    return "Optimized";
  }
  if (clean === "A" || clean === "A+") {
    return "Recommended";
  }
  return "In Progress";
}

export type CharacterRole = "Main DPS" | "Sub DPS" | "Support" | "Hybrid";

export type DataSource = "user" | "demo" | "catalog";

// ==========================================
// Catalog Types (Master Game Data)
// ==========================================

export interface CharacterCatalogItem {
  id: string; // e.g. "resonator:jinhsi"
  name: string;
  rarity: Rarity;
  element: ElementType;
  weaponType: WeaponType;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  /**
   * @deprecated Unverified placeholder in the bundled seed (60 of 61 entries are "3.7").
   * Do not present as a debut version. Verified debut versions live in the
   * wuwa-knowledge patch records (e.g. Jinhsi = 1.1 in patch-1-1).
   */
  releasePatch: string;
  roleTags: CharacterRole[];
  roleGbId?: string;
  cardPictureUrl?: string;
  illustrationPictureUrl?: string;
  encoreHeadIcon?: string;
  skillDisplay?: string;
  isUpcoming?: boolean;
}

export interface WeaponCatalogItem {
  id: string; // e.g. "weapon:ages-of-harvest"
  name: string;
  type: WeaponType;
  rarity: Rarity | 3;
  baseAtk: number;
  subStatKey: string;
  subStatValue: string;
  effectName: string;
  effectDescription: string;
}

export interface EchoCatalogItem {
  id: string; // e.g. "echo:mourning-aix"
  name: string;
  cost: EchoCost;
  sonataSetKeys: string[]; // can belong to 1 or 2 sonata sets
  skillDescription?: string;
  icon?: string;
  iconMiddle?: string;
  iconSmall?: string;
}

export interface SonataCatalogItem {
  key: string; // e.g. "sonata:celestial-light"
  name: string;
  twoPieceEffect: string;
  fivePieceEffect: string;
  color: string;
  icon?: string;
}

// ==========================================
// User Account Inventory Types
// ==========================================

export interface ResonatorKuroPlayerData {
  grade?: string;
  weapon?: {
    name: string;
    star: number;
    pictureUrl?: string;
  };
  echo?: {
    mainEchoName: string;
    mainEchoCost: number;
    mainEchoIcon?: string;
    totalCost: number;
    slots: {
      level: number;
      cost: number;
      mainStat: string;
      subStat: string;
      isFinished: boolean;
    }[];
    sonataSets: {
      name: string;
      pieces: number;
      effect: string;
      icon?: string;
    }[];
  };
  stats?: {
    name: string;
    current: string;
    recommended: string;
    isFinished: boolean;
    icon?: string;
  }[];
  skills?: {
    name: string;
    type: string;
    currentLevel: number;
    recommendLevel: number;
    icon?: string;
    description?: string;
  }[];
}

export interface ResonatorInstance {
  id: string; // unique instance ID
  characterId: string; // reference to catalog ID (e.g. "resonator:jinhsi")
  level: number;
  ascension: number;
  sequence: number; // 0 to 6
  forteLevels: {
    normalAttack: number;
    resonanceSkill: number;
    resonanceLiberation: number;
    forteCircuit: number;
    introSkill: number;
  };
  owned: boolean; // stored as 0 | 1 in IndexedDB, boolean in repo
  favorite: boolean;
  priority: number; // 1 (highest) to 5 (lowest)
  buildStatus: BuildStatus;
  grade?: "SS" | "S" | "A" | "B" | "C" | "D";
  kuroPlayerData?: ResonatorKuroPlayerData;
  notes?: string;
  source: DataSource;
  createdAt: number;
  updatedAt: number;
}

export interface WeaponInstance {
  id: string; // unique instance ID
  weaponId: string; // reference to catalog ID (e.g. "weapon:ages-of-harvest")
  level: number;
  ascension: number;
  refinement: number; // 1 to 5
  locked: boolean;
  assignedResonatorId?: string; // which resonator is currently holding it
  notes?: string;
  source: DataSource;
  createdAt: number;
  updatedAt: number;
}

export interface EchoSubStat {
  key: string; // e.g. "Crit. Rate%", "Crit. DMG%", "ATK%", "Energy Regen%"
  value: string;
}

export interface EchoInstance {
  id: string; // unique instance ID
  echoId: string; // reference to catalog ID (e.g. "echo:mourning-aix")
  setKey: string; // sonata set key
  cost: EchoCost;
  mainStatKey: string; // e.g. "Spectro DMG Bonus%", "Crit. Rate%"
  mainStatValue: string;
  level: number; // 0 to 25
  tuningCount: number; // number of unlocked substats (0 to 5)
  substats: EchoSubStat[];
  locked: boolean;
  upgradeCandidate: boolean;
  notes?: string;
  source: DataSource;
  createdAt: number;
  updatedAt: number;
}

export interface BuildPreset {
  id: string;
  resonatorId: string; // references ResonatorInstance.id
  name: string;
  role: CharacterRole;
  weaponInstanceId?: string; // references WeaponInstance.id
  echoSlotIds: (string | null)[]; // exactly 5 slots referencing EchoInstance.id
  targetStats?: Record<string, number>;
  isDefault: boolean;
  notes?: string;
  source?: DataSource;
  createdAt: number;
  updatedAt: number;
}

export interface TeamSlot {
  resonatorId: string | null;
  buildPresetId: string | null;
}

export interface TeamComposition {
  id: string;
  name: string;
  gameMode: string; // "Tower of Adversity", "Overworld", "Illusive Realm"
  purpose: string;
  priority: number;
  slots: [TeamSlot, TeamSlot, TeamSlot]; // Exactly 3 slots
  notes?: string;
  rotationNotes?: string;
  source: DataSource;
  createdAt: number;
  updatedAt: number;
}

export interface UpgradeGoal {
  id: string;
  kind: "resonator_level" | "weapon_level" | "forte_skill" | "echo_tuning";
  targetRefId: string;
  targetValue: number;
  currentValue: number;
  priority: "High" | "Medium" | "Low";
  status: "active" | "completed";
  notes?: string;
  source: DataSource;
}

export interface ActivityLog {
  id?: number;
  at: number;
  type: "resonator_update" | "echo_added" | "build_created" | "team_updated" | "seed_demo";
  entityType: "resonator" | "echo" | "weapon" | "build" | "team" | "system";
  entityId: string;
  summary: string;
  source: DataSource;
}

export interface UserProfile {
  id: "me";
  nickname: string;
  roverGender: "male" | "female";
  uid?: string;
  worldLevel: number;
  unionLevel: number;
  createdAt: number;
}
