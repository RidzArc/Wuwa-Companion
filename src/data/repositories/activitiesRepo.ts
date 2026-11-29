import { accountDb } from "@/data/db/accountDb";
import type { ActivityLog } from "@/domain/types";

export const activitiesRepo = {
  async getRecent(limit = 10): Promise<ActivityLog[]> {
    return await accountDb.activities
      .orderBy("at")
      .reverse()
      .limit(limit)
      .toArray();
  },

  async log(activity: Omit<ActivityLog, "at">): Promise<void> {
    await accountDb.activities.add({
      ...activity,
      at: Date.now(),
    });
  },
};
