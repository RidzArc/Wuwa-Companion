import Dexie, { type EntityTable } from "dexie";

export interface CatalogItemRecord {
  id: string; // e.g. "resonator:jinhsi"
  kind: "resonator" | "weapon" | "echo" | "sonata" | "material";
  data: unknown;
  version: string;
  deprecated?: boolean;
  supersededBy?: string;
}

export interface CatalogMetaRecord {
  key: string;
  value: unknown;
}

export interface CatalogSnapshotRecord {
  seq?: number;
  at: number;
  label: string;
  payload: string; // JSON snapshot
}

export class WuwaCatalogDatabase extends Dexie {
  items!: EntityTable<CatalogItemRecord, "id">;
  catalogMeta!: EntityTable<CatalogMetaRecord, "key">;
  snapshots!: EntityTable<CatalogSnapshotRecord, "seq">;

  constructor() {
    super("wuwa-catalog");
    this.version(1).stores({
      items: "id, kind, version",
      catalogMeta: "key",
      snapshots: "++seq, at, label",
    });
  }
}

export const catalogDb = new WuwaCatalogDatabase();
