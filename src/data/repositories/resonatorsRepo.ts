import { accountDb, type ResonatorRecord } from "@/data/db/accountDb";
import { type ResonatorInstance, getAutoBuildStatus } from "@/domain/types";
import { generateId } from "@/lib/id";

function toInstance(r: ResonatorRecord): ResonatorInstance {
  return {
    ...r,
    owned: Boolean(r.owned),
    favorite: Boolean(r.favorite),
  };
}

function toRecord(inst: ResonatorInstance): ResonatorRecord {
  return {
    ...inst,
    owned: inst.owned ? 1 : 0,
    favorite: inst.favorite ? 1 : 0,
  };
}

export const resonatorsRepo = {
  async getAll(): Promise<ResonatorInstance[]> {
    const records = await accountDb.resonators.toArray();
    return records.map(toInstance);
  },

  async getById(id: string): Promise<ResonatorInstance | undefined> {
    const record = await accountDb.resonators.get(id);
    return record ? toInstance(record) : undefined;
  },

  async getByCharacterId(characterId: string): Promise<ResonatorInstance | undefined> {
    const record = await accountDb.resonators.where("characterId").equals(characterId).first();
    return record ? toInstance(record) : undefined;
  },

  async upsert(resonator: ResonatorInstance): Promise<void> {
    const record = toRecord({
      ...resonator,
      updatedAt: Date.now(),
    });
    await accountDb.resonators.put(record);
  },

  async update(id: string, updates: Partial<ResonatorInstance>): Promise<void> {
    const record = await accountDb.resonators.get(id);
    if (!record) return;

    const { owned, favorite, ...rest } = updates;

    const dbUpdates: Partial<ResonatorRecord> = {
      ...rest,
      updatedAt: Date.now(),
    };
    if (typeof owned === "boolean") {
      dbUpdates.owned = owned ? 1 : 0;
    }
    if (typeof favorite === "boolean") {
      dbUpdates.favorite = favorite ? 1 : 0;
    }

    await accountDb.resonators.update(id, dbUpdates);
  },

  async claimOrAdd(
    characterId: string,
    initialOverrides?: Partial<ResonatorInstance>
  ): Promise<ResonatorInstance> {
    const existing = await this.getByCharacterId(characterId);
    if (existing) {
      if (!existing.owned) {
        await this.update(existing.id, { owned: true, ...initialOverrides });
      }
      return (await this.getById(existing.id))!;
    }

    const newInst: ResonatorInstance = {
      id: generateId("res"),
      characterId,
      level: initialOverrides?.level ?? 1,
      ascension: initialOverrides?.ascension ?? 0,
      sequence: initialOverrides?.sequence ?? 0,
      forteLevels: initialOverrides?.forteLevels ?? {
        normalAttack: 1,
        resonanceSkill: 1,
        resonanceLiberation: 1,
        forteCircuit: 1,
        introSkill: 1,
      },
      owned: true,
      favorite: initialOverrides?.favorite ?? false,
      priority: initialOverrides?.priority ?? 3,
      buildStatus: initialOverrides?.buildStatus ?? getAutoBuildStatus(initialOverrides?.grade),
      grade: initialOverrides?.grade,
      kuroPlayerData: initialOverrides?.kuroPlayerData,
      notes: initialOverrides?.notes ?? "",
      source: "user",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await this.upsert(newInst);
    return newInst;
  },

  /**
   * Reconciles buildStatus for all stored resonators based on their proficiency grade:
   * - Grade S / SS / S+ -> "Optimized"
   * - Grade A / A+ -> "Recommended"
   * - Below Grade A (B, C, D or none) -> "In Progress"
   * Cleanses any legacy "Completed" statuses.
   */
  async reconcileAutoBuildStatuses(): Promise<void> {
    const records = await accountDb.resonators.toArray();
    for (const r of records) {
      const grade = r.grade || r.kuroPlayerData?.grade;
      const expectedStatus = getAutoBuildStatus(grade);
      if (r.buildStatus !== expectedStatus) {
        await accountDb.resonators.update(r.id, {
          buildStatus: expectedStatus,
          updatedAt: Date.now(),
        });
      }
    }
  },

  /**
   * Cleanses legacy synced resonators where player.level (account Union Level, e.g. 71)
   * was mistakenly mapped to resonator.level during Kuro sync.
   */
  async reconcileLegacySyncedLevels(): Promise<void> {
    const profile = await accountDb.profile.get("me");
    if (!profile?.unionLevel) return;
    const unionLvl = profile.unionLevel;
    const records = await accountDb.resonators.toArray();
    for (const r of records) {
      if (r.level === unionLvl) {
        await accountDb.resonators.update(r.id, {
          level: 1,
          ascension: 0,
          updatedAt: Date.now(),
        });
      }
    }
  },

  async toggleFavorite(id: string): Promise<void> {
    const record = await accountDb.resonators.get(id);
    if (!record) return;
    const newFav = record.favorite === 1 ? 0 : 1;
    await accountDb.resonators.update(id, {
      favorite: newFav,
      updatedAt: Date.now(),
    });
  },

  async delete(id: string): Promise<void> {
    await this.remove(id);
  },

  async remove(id: string): Promise<void> {
    await accountDb.transaction("rw", [
      accountDb.resonators,
      accountDb.weapons,
      accountDb.builds,
      accountDb.teams,
      accountDb.goals,
    ], async () => {
      // 1. Unassign any weapons currently assigned to this resonator
      const weapons = await accountDb.weapons.filter((w) => w.assignedResonatorId === id).toArray();
      for (const wp of weapons) {
        await accountDb.weapons.update(wp.id, {
          assignedResonatorId: undefined,
          updatedAt: Date.now(),
        });
      }

      // 2. Delete all build presets for this resonator
      const builds = await accountDb.builds.where("resonatorId").equals(id).toArray();
      for (const b of builds) {
        await accountDb.builds.delete(b.id);
      }

      // 3. Clear resonator from any team composition slots
      const teams = await accountDb.teams.toArray();
      for (const team of teams) {
        let changed = false;
        const newSlots = team.slots.map((slot) => {
          if (slot.resonatorId === id) {
            changed = true;
            return { resonatorId: null, buildPresetId: null };
          }
          return slot;
        }) as [import("@/domain/types").TeamSlot, import("@/domain/types").TeamSlot, import("@/domain/types").TeamSlot];

        if (changed) {
          await accountDb.teams.update(team.id, {
            slots: newSlots,
            updatedAt: Date.now(),
          });
        }
      }

      // 4. Delete upgrade goals associated with this resonator
      const goals = await accountDb.goals.filter((g) => g.targetRefId === id).toArray();
      for (const g of goals) {
        await accountDb.goals.delete(g.id);
      }

      // 5. Delete the resonator record itself
      await accountDb.resonators.delete(id);
    });
  },
};
