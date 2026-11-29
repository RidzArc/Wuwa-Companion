import Dexie, { type EntityTable } from "dexie";
import type {
  ResonatorInstance,
  WeaponInstance,
  EchoInstance,
  BuildPreset,
  TeamComposition,
  UpgradeGoal,
  ActivityLog,
  UserProfile,
} from "@/domain/types";

// DB Record types with numeric boolean flags for Dexie indexing
export interface ResonatorRecord extends Omit<ResonatorInstance, "owned" | "favorite"> {
  owned: 0 | 1;
  favorite: 0 | 1;
}

export interface WeaponRecord extends Omit<WeaponInstance, "locked"> {
  locked: 0 | 1;
}

export interface EchoRecord extends Omit<EchoInstance, "locked" | "upgradeCandidate"> {
  locked: 0 | 1;
  upgradeCandidate: 0 | 1;
}

export interface BuildRecord extends Omit<BuildPreset, "isDefault"> {
  isDefault: 0 | 1;
}

export interface SettingRecord {
  key: string;
  value: unknown;
}

export interface ImportRecord {
  id: string;
  at: number;
  category: string;
  targetRef?: string;
  captureId?: string;
  status: "accepted" | "rejected" | "pending";
  diffs: unknown[];
  decidedAt?: number;
}

export class WuwaAccountDatabase extends Dexie {
  profile!: EntityTable<UserProfile, "id">;
  resonators!: EntityTable<ResonatorRecord, "id">;
  weapons!: EntityTable<WeaponRecord, "id">;
  echoes!: EntityTable<EchoRecord, "id">;
  builds!: EntityTable<BuildRecord, "id">;
  teams!: EntityTable<TeamComposition, "id">;
  goals!: EntityTable<UpgradeGoal, "id">;
  activities!: EntityTable<ActivityLog, "id">;
  imports!: EntityTable<ImportRecord, "id">;
  settings!: EntityTable<SettingRecord, "key">;

  constructor() {
    super("wuwa-account");
    this.version(1).stores({
      profile: "id",
      resonators: "id, characterId, favorite, owned, priority, buildStatus, source, updatedAt",
      weapons: "id, weaponId, locked, source, updatedAt",
      echoes: "id, echoId, setKey, cost, mainStatKey, locked, upgradeCandidate, level, source, updatedAt",
      builds: "id, resonatorId, isDefault, updatedAt",
      teams: "id, source, updatedAt",
      goals: "id, kind, status, priority, source",
      activities: "++id, at, type, source",
      imports: "id, at, status, category",
      settings: "key",
    });

    this.version(2).stores({
      weapons: "id, weaponId, assignedResonatorId, locked, source, updatedAt",
    });

    this.version(3).stores({
      goals: "id, kind, targetRefId, status, priority, source",
    });
  }
}

export const accountDb = new WuwaAccountDatabase();
