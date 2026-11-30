import { accountDb, type EchoRecord } from "@/data/db/accountDb";
import type { EchoInstance } from "@/domain/types";

function toInstance(r: EchoRecord): EchoInstance {
  return {
    ...r,
    locked: Boolean(r.locked),
    upgradeCandidate: Boolean(r.upgradeCandidate),
  };
}

function toRecord(inst: EchoInstance): EchoRecord {
  return {
    ...inst,
    locked: inst.locked ? 1 : 0,
    upgradeCandidate: inst.upgradeCandidate ? 1 : 0,
  };
}

export interface EchoInventorySummary {
  total: number;
  equipped: number;
  unused: number;
  locked: number;
  upgradeCandidates: number;
}

export const echoesRepo = {
  async getAll(): Promise<EchoInstance[]> {
    const records = await accountDb.echoes.toArray();
    return records.map(toInstance);
  },

  async getById(id: string): Promise<EchoInstance | undefined> {
    const record = await accountDb.echoes.get(id);
    return record ? toInstance(record) : undefined;
  },

  async getSummary(): Promise<EchoInventorySummary> {
    const [allEchoes, allBuilds] = await Promise.all([
      accountDb.echoes.toArray(),
      accountDb.builds.toArray(),
    ]);

    const equippedEchoIds = new Set<string>();
    for (const build of allBuilds) {
      for (const slotId of build.echoSlotIds) {
        if (slotId) equippedEchoIds.add(slotId);
      }
    }

    let lockedCount = 0;
    let candidateCount = 0;
    let equippedCount = 0;

    for (const echo of allEchoes) {
      if (echo.locked === 1) lockedCount++;
      if (echo.upgradeCandidate === 1) candidateCount++;
      if (equippedEchoIds.has(echo.id)) equippedCount++;
    }

    return {
      total: allEchoes.length,
      equipped: equippedCount,
      unused: allEchoes.length - equippedCount,
      locked: lockedCount,
      upgradeCandidates: candidateCount,
    };
  },

  async create(echo: Omit<EchoInstance, "id" | "createdAt" | "updatedAt">): Promise<EchoInstance> {
    const now = Date.now();
    const inst: EchoInstance = {
      ...echo,
      id: `echo_inst_${Math.random().toString(36).substring(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };
    await this.upsert(inst);
    return inst;
  },

  async upsert(echo: EchoInstance): Promise<void> {
    const record = toRecord({
      ...echo,
      updatedAt: Date.now(),
    });
    await accountDb.echoes.put(record);
  },

  async deleteWithCheck(id: string): Promise<{ success: boolean; buildReferences?: string[] }> {
    // Check if referenced by any build
    const builds = await accountDb.builds.toArray();
    const referencingBuilds = builds.filter((b) => b.echoSlotIds.includes(id));

    if (referencingBuilds.length > 0) {
      return {
        success: false,
        buildReferences: referencingBuilds.map((b) => b.name),
      };
    }

    await accountDb.echoes.delete(id);
    return { success: true };
  },
};
