import { nanoid } from "nanoid";
import { accountDb, type BuildRecord } from "@/data/db/accountDb";
import type { BuildPreset } from "@/domain/types";

function toInstance(r: BuildRecord): BuildPreset {
  return {
    ...r,
    isDefault: Boolean(r.isDefault),
  };
}

function toRecord(inst: BuildPreset): BuildRecord {
  return {
    ...inst,
    isDefault: inst.isDefault ? 1 : 0,
  };
}

export const buildsRepo = {
  async getAll(): Promise<BuildPreset[]> {
    const records = await accountDb.builds.toArray();
    return records.map(toInstance);
  },

  async getByResonatorId(resonatorId: string): Promise<BuildPreset[]> {
    const records = await accountDb.builds.where("resonatorId").equals(resonatorId).toArray();
    return records.map(toInstance);
  },

  async getDefaultBuild(resonatorId: string): Promise<BuildPreset | undefined> {
    const record = await accountDb.builds
      .where("resonatorId")
      .equals(resonatorId)
      .and((b) => b.isDefault === 1)
      .first();
    return record ? toInstance(record) : undefined;
  },

  async upsert(build: BuildPreset): Promise<void> {
    const record = toRecord({
      ...build,
      updatedAt: Date.now(),
    });
    await accountDb.builds.put(record);
  },

  async create(build: Omit<BuildPreset, "id" | "createdAt" | "updatedAt">): Promise<BuildPreset> {
    const now = Date.now();
    const full: BuildPreset = {
      ...build,
      id: nanoid(),
      createdAt: now,
      updatedAt: now,
    };
    await accountDb.builds.put(toRecord(full));
    return full;
  },

  async delete(id: string): Promise<void> {
    await accountDb.builds.delete(id);
  },

  async setDefault(buildId: string, resonatorId: string): Promise<void> {
    const siblings = await accountDb.builds
      .where("resonatorId")
      .equals(resonatorId)
      .toArray();

    await accountDb.transaction("rw", accountDb.builds, async () => {
      for (const sibling of siblings) {
        const shouldBeDefault = sibling.id === buildId;
        if (Boolean(sibling.isDefault) !== shouldBeDefault) {
          await accountDb.builds.update(sibling.id, {
            isDefault: shouldBeDefault ? 1 : 0,
            updatedAt: Date.now(),
          });
        }
      }
    });
  },
};
