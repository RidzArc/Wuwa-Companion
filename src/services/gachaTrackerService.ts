import { accountDb, type GachaRecord } from "@/data/db/accountDb";
import type { GachaUrlDetection } from "@/services/conveneLogService";
import { prydwenService } from "@/services/prydwenService";
import { tagCatalogService } from "@/services/tagCatalogService";

export interface GachaPoolConfig {
  id: string;
  poolGroup: "event_character" | "collab_character" | "event_weapon" | "collab_weapon" | "standard_char" | "standard_weapon" | "beginner";
  tag: "EVENT" | "COLLAB" | "STANDARD" | "NOVICE";
  name: string;
  shortName: string;
  category: "character" | "weapon" | "standard" | "beginner";
  featuredName: string;
  featuredTitle?: string;
  featuredRarity: number;
  imageUrl?: string;
  hardPity: number;
  poolTypes: number[]; // Kuro API pool types mapped to this pool group
}

const KNOWN_COLLAB_ENTITIES = new Set(["lucy", "rebecca", "spectral-trigger", "skull-thrasher"]);

/**
 * Accurately determines if a character, weapon, or banner is a Collaboration.
 */
export function isCollabEntity(nameOrId: string, banner?: any): boolean {
  if (banner?.isCollab === true) return true;
  if (typeof banner?.title === "string" && /collab/i.test(banner.title)) return true;
  if (typeof banner?.briefDescription === "string" && /collab/i.test(banner.briefDescription)) return true;

  // Specific check: if TAG catalog marks nation as Night City or crossover tag
  const tagChar = tagCatalogService.getCharacter(nameOrId);
  if (tagChar?.nation && tagChar.nation.toLowerCase() === "night city") return true;

  const clean = nameOrId
    .toLowerCase()
    .replace(/^resonator:/, "")
    .replace(/^weapon:/, "")
    .replace(/[^a-z0-9]/g, "-")
    .trim();

  return KNOWN_COLLAB_ENTITIES.has(clean) || clean.includes("collab");
}

/**
 * Dynamically resolves all banner pools from the Banner Page seed data (banners.json)
 * Updates automatically whenever GitHub Actions syncs banner schedules!
 */
export function getDynamicGachaPools(): GachaPoolConfig[] {
  const banners = prydwenService.getBanners();
  const pools: GachaPoolConfig[] = [];

  // 1. Featured Resonators (Characters)
  if (banners?.mainBanner) {
    const mb = banners.mainBanner;
    const isMainCollab = isCollabEntity(mb.name, mb);

    pools.push({
      id: `${isMainCollab ? "collab" : "event"}_char_${mb.characterId.replace(/^resonator:/, "")}`,
      poolGroup: isMainCollab ? "collab_character" : "event_character",
      tag: isMainCollab ? "COLLAB" : "EVENT",
      name: `${isMainCollab ? "Collab" : "Featured"} Resonator: ${mb.name}`,
      shortName: `${mb.name} (Debut)`,
      category: "character",
      featuredName: mb.name,
      featuredTitle: isMainCollab ? "Collab Resonator" : "New 5✦ Resonator",
      featuredRarity: 5,
      imageUrl: mb.fallbackImage || mb.image || mb.bannerImage,
      hardPity: 80,
      poolTypes: isMainCollab ? [10] : [1, 2],
    });
  }

  // Reruns and Collabs
  if (Array.isArray(banners?.rerunBanners)) {
    for (const rerun of banners.rerunBanners) {
      const isCollab = isCollabEntity(rerun.name, rerun);

      pools.push({
        id: `${isCollab ? "collab" : "event"}_char_${rerun.characterId.replace(/^resonator:/, "")}`,
        poolGroup: isCollab ? "collab_character" : "event_character",
        tag: isCollab ? "COLLAB" : "EVENT",
        name: `${isCollab ? "Collab" : "Featured"} Resonator: ${rerun.name}`,
        shortName: `${rerun.name} (${isCollab ? "Collab" : "Rerun"})`,
        category: "character",
        featuredName: rerun.name,
        featuredTitle: isCollab ? "Collab Resonator" : "Rerun 5✦ Resonator",
        featuredRarity: 5,
        imageUrl:
          rerun.fallbackImage ||
          rerun.image ||
          tagCatalogService.getAsset(rerun.name, "CardPortrait") ||
          tagCatalogService.getAsset(rerun.name, "HeadIcon"),
        hardPity: 80,
        poolTypes: isCollab ? [10] : [1, 2],
      });
    }
  }

  // 2. Featured Weapons
  if (banners?.mainBanner?.signatureWeapon) {
    const sw = banners.mainBanner.signatureWeapon;
    const isMainCollab = isCollabEntity(banners.mainBanner.name, banners.mainBanner);

    pools.push({
      id: `${isMainCollab ? "collab" : "event"}_weapon_${sw.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
      poolGroup: isMainCollab ? "collab_weapon" : "event_weapon",
      tag: isMainCollab ? "COLLAB" : "EVENT",
      name: `${isMainCollab ? "Collab" : "Featured"} Weapon: ${sw.name}`,
      shortName: sw.name,
      category: "weapon",
      featuredName: sw.name,
      featuredTitle: `Signature: ${banners.mainBanner.name}`,
      featuredRarity: 5,
      imageUrl: sw.icon,
      hardPity: 80,
      poolTypes: isMainCollab ? [12, 13] : [3],
    });
  }

  // Rerun & Collab Weapons
  if (Array.isArray(banners?.rerunBanners)) {
    for (const rerun of banners.rerunBanners) {
      if (rerun.signatureWeapon?.name) {
        const sw = rerun.signatureWeapon;
        const isCollab = isCollabEntity(rerun.name, rerun);

        pools.push({
          id: `${isCollab ? "collab" : "event"}_weapon_${sw.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
          poolGroup: isCollab ? "collab_weapon" : "event_weapon",
          tag: isCollab ? "COLLAB" : "EVENT",
          name: `${isCollab ? "Collab" : "Featured"} Weapon: ${sw.name}`,
          shortName: sw.name,
          category: "weapon",
          featuredName: sw.name,
          featuredTitle: `Signature: ${rerun.name}`,
          featuredRarity: 5,
          imageUrl: sw.icon,
          hardPity: 80,
          poolTypes: isCollab ? [12, 13] : [3],
        });
      }
    }
  }

  // 3. Permanent Standard & Novice Pools
  pools.push(
    {
      id: "standard_char",
      poolGroup: "standard_char",
      tag: "STANDARD",
      name: "Standard Resonator (Tidal Chorus)",
      shortName: "Standard Character",
      category: "standard",
      featuredName: "Verina",
      featuredTitle: "Permanent Resonator",
      featuredRarity: 5,
      imageUrl: tagCatalogService.getAsset("Verina", "CardPortrait") || tagCatalogService.getAsset("Verina", "HeadIcon"),
      hardPity: 80,
      poolTypes: [5],
    },
    {
      id: "standard_weapon",
      poolGroup: "standard_weapon",
      tag: "STANDARD",
      name: "Standard Weapon (Winter Brume)",
      shortName: "Standard Weapon",
      category: "standard",
      featuredName: "Emerald of Genesis",
      featuredTitle: "Permanent Weapon",
      featuredRarity: 5,
      imageUrl: "https://cdn.prydwen.gg/images/wuthering-waves/weapons/21020016.webp",
      hardPity: 80,
      poolTypes: [4],
    },
    {
      id: "beginner_novice",
      poolGroup: "beginner",
      tag: "NOVICE",
      name: "Novice Convene (20% Off)",
      shortName: "Novice Convene",
      category: "beginner",
      featuredName: "Jianxin",
      featuredTitle: "Guaranteed 5✦ within 50",
      featuredRarity: 5,
      imageUrl: tagCatalogService.getAsset("Jianxin", "CardPortrait") || tagCatalogService.getAsset("Jianxin", "HeadIcon"),
      hardPity: 50,
      poolTypes: [6],
    }
  );

  return pools;
}

export const GACHA_POOLS: GachaPoolConfig[] = getDynamicGachaPools();

export interface PoolSummary {
  pool: GachaPoolConfig;
  totalPulls: number;
  pity5: number;
  pity4: number;
  fiveStarCount: number;
  fourStarCount: number;
  win5050Count: number;
  loss5050Count: number;
  avgPity5: number;
  recentFiveStars: GachaRecord[];
  allPulls: GachaRecord[];
}

export interface RawKuroGachaRecord {
  cardPoolType: string | number;
  resourceId: number;
  qualityLevel: number;
  resourceType: "Resonator" | "Weapon" | string;
  name: string;
  count: number;
  time: string;
}

export const gachaTrackerService = {
  /**
   * Fetches official gacha history from Kuro Games GM server API via POST
   */
  async fetchHistoryFromApi(detection: GachaUrlDetection, poolType: number): Promise<RawKuroGachaRecord[]> {
    if (!detection.player_id || !detection.record_id) {
      throw new Error("Missing gacha authentication parameters.");
    }

    const domain = detection.server_area === "cn" ? "https://gmserver-api.aki-game2.com" : "https://gmserver-api.aki-game2.net";
    const endpoint = `${domain}/gacha/record/query`;

    const body = {
      playerId: detection.player_id,
      cardPoolId: detection.server_id || "28",
      cardPoolType: poolType,
      languageCode: "en",
      recordId: detection.record_id,
      serverId: detection.server_id,
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Kuro API returned HTTP ${res.status}`);
    }

    const json = await res.json();
    if (json.code !== 0 && json.code !== 200) {
      return [];
    }

    return (json.data || []) as RawKuroGachaRecord[];
  },

  /**
   * Syncs all pools from Kuro Games API and saves records into local Dexie database
   */
  async syncAllPools(detection: GachaUrlDetection, onProgress?: (msg: string) => void): Promise<number> {
    let totalImported = 0;
    const poolsToScan = [1, 2, 3, 4, 5, 6, 10, 11, 12, 13];

    for (const poolType of poolsToScan) {
      if (onProgress) onProgress(`Fetching history for pool type ${poolType}...`);
      try {
        const records = await this.fetchHistoryFromApi(detection, poolType);
        if (records.length > 0) {
          const inserted = await this.importRawRecords(detection.player_id!, poolType, records);
          totalImported += inserted;
        }
      } catch (err) {
        console.warn(`[GachaTracker] Failed to fetch pool ${poolType}:`, err);
      }
    }

    return totalImported;
  },

  /**
   * Converts raw Kuro responses into content-addressed immutable GachaRecords
   */
  async importRawRecords(playerId: string, cardPoolType: number, rawList: RawKuroGachaRecord[]): Promise<number> {
    const chronological = [...rawList].reverse();
    const timeSeqMap = new Map<string, number>();
    const toInsert: GachaRecord[] = [];

    for (const item of chronological) {
      const currentSeq = (timeSeqMap.get(item.time) || 0) + 1;
      timeSeqMap.set(item.time, currentSeq);

      const id = `${playerId}_${cardPoolType}_${item.time}_${currentSeq}`;

      toInsert.push({
        id,
        playerId,
        cardPoolType,
        resourceId: item.resourceId,
        qualityLevel: item.qualityLevel,
        resourceType: item.resourceType,
        name: item.name,
        count: item.count || 1,
        time: item.time,
        seq: currentSeq,
      });
    }

    await accountDb.gachaRecords.bulkPut(toInsert);
    return toInsert.length;
  },

  /**
   * Calculates pity accurately across the pool group:
   * - Pulls done after the latest 5★
   * - Drop Pity: Tarikan yang dibutuhkan mundur sampai ke permohonan 5★ sebelumnya
   */
  async getPoolSummary(playerId: string | undefined, pool: GachaPoolConfig): Promise<PoolSummary> {
    let records: GachaRecord[] = [];

    if (pool.poolTypes.length === 1) {
      records = await accountDb.gachaRecords
        .where("cardPoolType")
        .equals(pool.poolTypes[0])
        .toArray();
    } else {
      records = await accountDb.gachaRecords
        .filter((r) => pool.poolTypes.includes(r.cardPoolType))
        .toArray();
    }

    if (playerId) {
      records = records.filter((r) => r.playerId === playerId);
    }

    records.sort((a, b) => {
      const timeCmp = a.time.localeCompare(b.time);
      if (timeCmp !== 0) return timeCmp;
      return a.seq - b.seq;
    });

    let currentPity5 = 0;
    let currentPity4 = 0;
    let fiveStarCount = 0;
    let fourStarCount = 0;
    let fiveStarPities: number[] = [];
    const recentFiveStars: GachaRecord[] = [];

    for (const r of records) {
      currentPity5 += 1;
      currentPity4 += 1;

      if (r.qualityLevel === 5) {
        r.pity = currentPity5;
        fiveStarPities.push(currentPity5);
        fiveStarCount += 1;
        recentFiveStars.unshift({ ...r });
        currentPity5 = 0;
      } else if (r.qualityLevel === 4) {
        r.pity = currentPity4;
        fourStarCount += 1;
        currentPity4 = 0;
      }
    }

    const avgPity5 =
      fiveStarPities.length > 0
        ? Math.round((fiveStarPities.reduce((a, b) => a + b, 0) / fiveStarPities.length) * 10) / 10
        : 0;

    const displayPulls = [...records].reverse();

    return {
      pool,
      totalPulls: records.length,
      pity5: currentPity5,
      pity4: currentPity4,
      fiveStarCount,
      fourStarCount,
      win5050Count: 0,
      loss5050Count: 0,
      avgPity5,
      recentFiveStars,
      allPulls: displayPulls,
    };
  },
};
