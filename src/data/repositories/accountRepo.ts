import { accountDb, type ResonatorRecord, type WeaponRecord, type EchoRecord, type BuildRecord } from "@/data/db/accountDb";
import {
  DEMO_PROFILE,
  DEMO_RESONATORS,
  DEMO_WEAPONS,
  DEMO_ECHOES,
  DEMO_BUILDS,
  DEMO_TEAMS,
  DEMO_GOALS,
  DEMO_ACTIVITIES,
} from "@/data/seed/demo-account";
import type { UserProfile } from "@/domain/types";

export interface AccountStats {
  totalResonators: number;
  builtResonators: number;
  totalEchoes: number;
  totalWeapons: number;
  savedTeams: number;
  activeGoals: number;
  hasDemoData: boolean;
}

export const accountRepo = {
  async getProfile(): Promise<UserProfile | undefined> {
    return await accountDb.profile.get("me");
  },

  async setProfile(profile: UserProfile): Promise<void> {
    await accountDb.profile.put(profile);
  },

  async getAccountStats(): Promise<AccountStats> {
    const [
      resonators,
      echoesCount,
      weaponsCount,
      teamsCount,
      activeGoalsCount,
    ] = await Promise.all([
      accountDb.resonators.toArray(),
      accountDb.echoes.count(),
      accountDb.weapons.count(),
      accountDb.teams.count(),
      accountDb.goals.where("status").equals("active").count(),
    ]);

    const builtResonators = resonators.filter(
      (r) => r.buildStatus === "Recommended" || r.buildStatus === "Optimized"
    ).length;

    return {
      totalResonators: resonators.length,
      builtResonators,
      totalEchoes: echoesCount,
      totalWeapons: weaponsCount,
      savedTeams: teamsCount,
      activeGoals: activeGoalsCount,
      hasDemoData: false,
    };
  },

  async seedDemoAccount(): Promise<void> {
    await accountDb.transaction(
      "rw",
      [
        accountDb.profile,
        accountDb.resonators,
        accountDb.weapons,
        accountDb.echoes,
        accountDb.builds,
        accountDb.teams,
        accountDb.goals,
        accountDb.activities,
      ],
      async () => {
        // Set Profile
        await accountDb.profile.put(DEMO_PROFILE);

        // Resonators
        for (const res of DEMO_RESONATORS) {
          const rec: ResonatorRecord = {
            ...res,
            owned: res.owned ? 1 : 0,
            favorite: res.favorite ? 1 : 0,
          };
          await accountDb.resonators.put(rec);
        }

        // Weapons
        for (const wp of DEMO_WEAPONS) {
          const rec: WeaponRecord = {
            ...wp,
            locked: wp.locked ? 1 : 0,
          };
          await accountDb.weapons.put(rec);
        }

        // Echoes
        for (const echo of DEMO_ECHOES) {
          const rec: EchoRecord = {
            ...echo,
            locked: echo.locked ? 1 : 0,
            upgradeCandidate: echo.upgradeCandidate ? 1 : 0,
          };
          await accountDb.echoes.put(rec);
        }

        // Builds
        for (const build of DEMO_BUILDS) {
          const rec: BuildRecord = {
            ...build,
            isDefault: build.isDefault ? 1 : 0,
          };
          await accountDb.builds.put(rec);
        }

        // Teams
        for (const team of DEMO_TEAMS) {
          await accountDb.teams.put(team);
        }

        // Goals
        for (const goal of DEMO_GOALS) {
          await accountDb.goals.put(goal);
        }

        // Activities
        for (const act of DEMO_ACTIVITIES) {
          await accountDb.activities.add(act);
        }

        // Log seeding activity
        await accountDb.activities.add({
          at: Date.now(),
          type: "seed_demo",
          entityType: "system",
          entityId: "system",
          summary: "Loaded demo account with realistic Resonator and Echo records.",
          source: "demo",
        });
      }
    );
  },

  async clearDemoAccount(): Promise<void> {
    await accountDb.transaction(
      "rw",
      [
        accountDb.resonators,
        accountDb.weapons,
        accountDb.echoes,
        accountDb.builds,
        accountDb.teams,
        accountDb.goals,
        accountDb.activities,
      ],
      async () => {
        await accountDb.resonators.where("source").equals("demo").delete();
        await accountDb.weapons.where("source").equals("demo").delete();
        await accountDb.echoes.where("source").equals("demo").delete();
        await accountDb.builds.filter((b) => b.source === "demo").delete();
        await accountDb.teams.where("source").equals("demo").delete();
        await accountDb.goals.where("source").equals("demo").delete();
        await accountDb.activities.where("source").equals("demo").delete();
      }
    );
  },

  async resetEntireAccount(): Promise<void> {
    await accountDb.transaction(
      "rw",
      [
        accountDb.profile,
        accountDb.resonators,
        accountDb.weapons,
        accountDb.echoes,
        accountDb.builds,
        accountDb.teams,
        accountDb.goals,
        accountDb.activities,
        accountDb.imports,
        accountDb.settings,
      ],
      async () => {
        await accountDb.profile.clear();
        await accountDb.resonators.clear();
        await accountDb.weapons.clear();
        await accountDb.echoes.clear();
        await accountDb.builds.clear();
        await accountDb.teams.clear();
        await accountDb.goals.clear();
        await accountDb.activities.clear();
        await accountDb.imports.clear();
        await accountDb.settings.clear();
      }
    );
  },
};
