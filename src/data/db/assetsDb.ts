import Dexie, { type EntityTable } from "dexie";

export interface StoredAssetRecord {
  key: string; // compound [catalogId + slot]
  catalogId: string;
  slot: "portrait" | "icon" | "cover" | "element";
  kind: "resonator" | "weapon" | "echo" | "element" | "ui";
  blob: Blob;
  mime: string;
  hash: string;
  packId: string;
  width?: number;
  height?: number;
}

export interface AssetPackRecord {
  packId: string;
  name: string;
  packVersion: string;
  mode: "merge" | "replace";
  status: "active" | "previous" | "pending";
  importedAt: number;
  assetCount: number;
}

export interface AssetMetaRecord {
  key: string;
  value: unknown;
}

export class WuwaAssetsDatabase extends Dexie {
  assets!: EntityTable<StoredAssetRecord, "key">;
  packs!: EntityTable<AssetPackRecord, "packId">;
  assetMeta!: EntityTable<AssetMetaRecord, "key">;

  constructor() {
    super("wuwa-assets");
    this.version(1).stores({
      assets: "key, catalogId, packId, hash",
      packs: "packId, status, importedAt",
      assetMeta: "key",
    });
  }
}

export const assetsDb = new WuwaAssetsDatabase();
