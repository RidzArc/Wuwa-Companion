import Dexie, { type EntityTable } from "dexie";

export interface StoredCaptureRecord {
  id: string;
  importedAt: number;
  blob: Blob;
  thumbBlob?: Blob;
  bytes: number;
  category: "resonator" | "weapon" | "echo" | "stats" | "build";
}

export class WuwaCapturesDatabase extends Dexie {
  captures!: EntityTable<StoredCaptureRecord, "id">;

  constructor() {
    super("wuwa-captures");
    this.version(1).stores({
      captures: "id, importedAt, category",
    });
  }
}

export const capturesDb = new WuwaCapturesDatabase();
