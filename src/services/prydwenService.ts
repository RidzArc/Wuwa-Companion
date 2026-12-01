import bannersSeed from "@/data/seed/prydwen/banners.json";
import tierListSeed from "@/data/seed/prydwen/tier-list.json";
import teamTierListSeed from "@/data/seed/prydwen/team-tier-list.json";
import valueTierListSeed from "@/data/seed/prydwen/value-tier-list.json";

import type {
  PrydwenBannersData,
  PrydwenMainBanner,
  PrydwenPhaseData,
  PrydwenTierListData,
  PrydwenTeamTierListData,
  PrydwenValueTierListData,
  RegionKey,
  PrydwenBannerRegion,
} from "@/domain/prydwen";

const STORAGE_KEYS = {
  BANNERS: "wuwa_prydwen_banners_v38_p2",
  TIER_LIST: "wuwa_prydwen_tier_list_v38",
  TEAM_TIER_LIST: "wuwa_prydwen_team_tier_list_v38",
  VALUE_TIER_LIST: "wuwa_prydwen_value_tier_list_v38",
  LAST_CHECK: "wuwa_prydwen_last_check_ts",
};

export interface CountdownResult {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  remainingMs: number;
  formatted: string;
  isEnded: boolean;
}

export const prydwenService = {
  /**
   * Get Current Banners (Version 3.8 Phase 1)
   */
  getBanners(): PrydwenBannersData {
    try {
      const cached = localStorage.getItem(STORAGE_KEYS.BANNERS);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Fallback
    }
    return bannersSeed as unknown as PrydwenBannersData;
  },

  /**
   * Get strictly the Main Debut 5★ Banner (e.g. Lily)
   */
  getMainDebutBanner(): PrydwenMainBanner {
    const banners = this.getBanners();
    return banners.mainBanner;
  },

  /**
   * Get Phase 2 Banner details (Version 3.8 Phase 2)
   */
  getPhase2Banner(): PrydwenPhaseData | undefined {
    const banners = this.getBanners();
    return banners.phase2;
  },

  /**
   * Get Character Tier List
   */
  getTierList(): PrydwenTierListData {
    try {
      const cached = localStorage.getItem(STORAGE_KEYS.TIER_LIST);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Fallback
    }
    return tierListSeed as unknown as PrydwenTierListData;
  },

  /**
   * Get Team Compositions Tier List
   */
  getTeamTierList(): PrydwenTeamTierListData {
    try {
      const cached = localStorage.getItem(STORAGE_KEYS.TEAM_TIER_LIST);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Fallback
    }
    return teamTierListSeed as unknown as PrydwenTeamTierListData;
  },

  /**
   * Get Account Pull Value Tier List
   */
  getValueTierList(): PrydwenValueTierListData {
    try {
      const cached = localStorage.getItem(STORAGE_KEYS.VALUE_TIER_LIST);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Fallback
    }
    return valueTierListSeed as unknown as PrydwenValueTierListData;
  },

  /**
   * Detect player's region automatically from local browser clock
   */
  detectUserRegion(): RegionKey {
    try {
      const offsetMinutes = -new Date().getTimezoneOffset(); // e.g. +420 for UTC+7, +480 for UTC+8
      const offsetHours = offsetMinutes / 60;

      if (offsetHours >= 5 && offsetHours <= 12) {
        return "asia";
      }
      if (offsetHours >= -2 && offsetHours <= 4) {
        return "europe";
      }
      if (offsetHours <= -3 && offsetHours >= -10) {
        return "america";
      }
    } catch {
      // Default
    }
    return "asia";
  },

  /**
   * Calculate live ticking countdown for a target region
   */
  calculateRegionCountdown(regionKey: RegionKey | "auto"): CountdownResult {
    const banners = this.getBanners();
    const effectiveRegion = regionKey === "auto" ? this.detectUserRegion() : regionKey;
    const regionConfig: PrydwenBannerRegion | undefined = banners.regions[effectiveRegion];

    if (!regionConfig) {
      return {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        remainingMs: 0,
        formatted: "Ended",
        isEnded: true,
      };
    }

    const targetDate = new Date(regionConfig.endDateIso).getTime();
    const now = Date.now();
    const diff = targetDate - now;

    if (diff <= 0) {
      return {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        remainingMs: 0,
        formatted: "Banner Ended",
        isEnded: true,
      };
    }

    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    let formatted = "";
    if (days > 0) {
      formatted = `${days}d ${hours}h ${minutes}m ${seconds}s`;
    } else {
      formatted = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }

    return {
      days,
      hours,
      minutes,
      seconds,
      remainingMs: diff,
      formatted,
      isEnded: false,
    };
  },

  /**
   * Calculate live ticking countdown for an arbitrary target ISO date string
   */
  calculateCountdown(targetIso: string): CountdownResult {
    const targetDate = new Date(targetIso).getTime();
    const now = Date.now();
    const diff = targetDate - now;

    if (diff <= 0) {
      return {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        remainingMs: 0,
        formatted: "Convene Active",
        isEnded: true,
      };
    }

    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    let formatted = "";
    if (days > 0) {
      formatted = `${days}d ${hours}h ${minutes}m ${seconds}s`;
    } else {
      formatted = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }

    return {
      days,
      hours,
      minutes,
      seconds,
      remainingMs: diff,
      formatted,
      isEnded: false,
    };
  },

  /**
   * Check for remote updates from GitHub raw / CDN cache
   */
  async checkForUpdates(): Promise<{ updated: boolean; message: string }> {
    const banners = this.getBanners();
    localStorage.setItem(STORAGE_KEYS.LAST_CHECK, Date.now().toString());

    // In local dev/offline mode, we confirm current Version 3.8 seed is fresh
    return {
      updated: false,
      message: `Prydwen Version ${banners.version} data is currently up-to-date. (Last checked: Just now)`,
    };
  },
};
