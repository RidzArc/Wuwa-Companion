import { accountDb, type WeaponRecord } from "@/data/db/accountDb";
import type { WeaponInstance } from "@/domain/types";

function toInstance(r: WeaponRecord): WeaponInstance {
  return {
    ...r,
    locked: Boolean(r.locked),
  };
}

function toRecord(inst: WeaponInstance): WeaponRecord {
  return {
    ...inst,
    locked: inst.locked ? 1 : 0,
  };
}

export const weaponsRepo = {
  async getAll(): Promise<WeaponInstance[]> {
    const records = await accountDb.weapons.toArray();
    return records.map(toInstance);
  },

  async getById(id: string): Promise<WeaponInstance | undefined> {
    const record = await accountDb.weapons.get(id);
    return record ? toInstance(record) : undefined;
  },

  async getByResonatorId(resonatorId: string): Promise<WeaponInstance | undefined> {
    const record = await accountDb.weapons
      .filter((w) => w.assignedResonatorId === resonatorId)
      .first();
    return record ? toInstance(record) : undefined;
  },

  async upsert(weapon: WeaponInstance): Promise<void> {
    const record = toRecord({
      ...weapon,
      updatedAt: Date.now(),
    });
    await accountDb.weapons.put(record);
  },

  async deleteWithCheck(id: string): Promise<void> {
    const referencingBuild = await accountDb.builds
      .filter((b) => b.weaponInstanceId === id)
      .first();
    if (referencingBuild) {
      throw new Error(
        `Cannot delete weapon: it is referenced by build preset "${referencingBuild.name}" (${referencingBuild.id}).`
      );
    }
    await accountDb.weapons.delete(id);
  },

  async unassignFromResonator(weaponInstanceId: string): Promise<void> {
    await accountDb.weapons.update(weaponInstanceId, {
      assignedResonatorId: undefined,
      updatedAt: Date.now(),
    });
  },

  async create(weapon: Omit<WeaponInstance, "id" | "createdAt" | "updatedAt">): Promise<WeaponInstance> {
    const now = Date.now();
    const inst: WeaponInstance = {
      ...weapon,
      id: `wp_inst_${Math.random().toString(36).substring(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };
    await this.upsert(inst);
    return inst;
  },

  async assignToResonator(weaponInstanceId: string, resonatorId: string): Promise<void> {
    // Unassign previous weapon held by this resonator
    const prev = await this.getByResonatorId(resonatorId);
    if (prev && prev.id !== weaponInstanceId) {
      await accountDb.weapons.update(prev.id, {
        assignedResonatorId: undefined,
        updatedAt: Date.now(),
      });
    }

    await accountDb.weapons.update(weaponInstanceId, {
      assignedResonatorId: resonatorId,
      updatedAt: Date.now(),
    });
  },
};
