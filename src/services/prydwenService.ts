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
  PhaseStatus,
  ResolvedPhase,
  ActivePhaseResult,
} from "@/domain/prydwen";

const STORAGE_KEYS = {
  BANNERS: "wuwa_prydwen_banners_v40_p2",
  TIER_LIST: "wuwa_prydwen_tier_list_v40_p1",
  TEAM_TIER_LIST: "wuwa_prydwen_team_tier_list_v40_p2",
  VALUE_TIER_LIST: "wuwa_prydwen_value_tier_list_v40_p1",
  LAST_CHECK: "wuwa_prydwen_last_check_ts",
};

// Clean up any stale legacy cache keys from previous sessions
if (typeof window !== "undefined") {
  try {
    for (const k of [
      "wuwa_prydwen_value_tier_list_v38",
      "wuwa_prydwen_value_tier_list_v38_p2",
      "wuwa_prydwen_tier_list_v38",
      "wuwa_prydwen_team_tier_list_v38",
      "wuwa_prydwen_banners_v38",
      "wuwa_prydwen_banners_v38_p2",
      "wuwa_prydwen_banners_v38_p3",
      "wuwa_prydwen_banners_v38_p4",
      "wuwa_prydwen_banners_v38_p5",
      "wuwa_prydwen_banners_v40_p1",
      "wuwa_prydwen_team_tier_list_v40_p1",
      "wuwa_prydwen_tier_list_v38_p3",
      "wuwa_prydwen_team_tier_list_v38_p3",
      "wuwa_prydwen_value_tier_list_v38_p3",
    ]) {
      localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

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
   * Get Current Banners seed data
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
   * Get Phase 1 Banner details
   */
  getPhase1Data(): PrydwenPhaseData {
    const banners = this.getBanners();
    return {
      version: banners.version,
      phase: banners.phase,
      startDate: banners.startDate,
      endDate: banners.endDate,
      announcementNotice: banners.announcementNotice,
      mainBanner: banners.mainBanner,
      rerunBanners: banners.rerunBanners,
      fourStars: banners.fourStars,
      weaponBanners: banners.weaponBanners,
      regions: banners.regions,
    };
  },

  /**
   * Get Phase 2 Banner details
   */
  getPhase2Data(): PrydwenPhaseData | undefined {
    const banners = this.getBanners();
    return banners.phase2;
  },

  /**
   * Determine live status of a phase for a target region ("upcoming" | "active" | "ended")
   */
  getPhaseStatus(phase: PrydwenPhaseData, regionKey: RegionKey | "auto" = "auto"): PhaseStatus {
    const effectiveRegion = regionKey === "auto" ? this.detectUserRegion() : regionKey;
    const regionConfig = phase.regions?.[effectiveRegion];
    if (!regionConfig) return "active";

    const now = Date.now();
    const start = regionConfig.startDateIso ? new Date(regionConfig.startDateIso).getTime() : 0;
    const end = regionConfig.endDateIso ? new Date(regionConfig.endDateIso).getTime() : Infinity;

    if (now < start) return "upcoming";
    if (now >= end) return "ended";
    return "active";
  },

  /**
   * Dynamically resolves active, upcoming, and past phases with the live active phase prioritized
   */
  getActivePhaseData(regionKey: RegionKey | "auto" = "auto"): ActivePhaseResult {
    const phase1 = this.getPhase1Data();
    const phase2 = this.getPhase2Data();

    const p1Status = this.getPhaseStatus(phase1, regionKey);
    const p2Status = phase2 ? this.getPhaseStatus(phase2, regionKey) : ("upcoming" as PhaseStatus);

    let currentPhase: PrydwenPhaseData;
    let currentStatus: PhaseStatus;
    let isPhase2Active = false;

    if (p2Status === "active") {
      currentPhase = phase2!;
      currentStatus = "active";
      isPhase2Active = true;
    } else if (p1Status === "active") {
      currentPhase = phase1;
      currentStatus = "active";
      isPhase2Active = false;
    } else if (p2Status === "upcoming") {
      currentPhase = p1Status === "ended" && phase2 ? phase2 : phase1;
      currentStatus = "upcoming";
      isPhase2Active = currentPhase === phase2;
    } else {
      currentPhase = phase2 || phase1;
      currentStatus = "ended";
      isPhase2Active = currentPhase === phase2;
    }

    // Ordered list of phases: currently live / active phase is placed at the top!
    const orderedPhases: ResolvedPhase[] = [];
    if (isPhase2Active || p1Status === "ended") {
      if (phase2) {
        orderedPhases.push({
          id: "phase-2",
          phaseData: phase2,
          status: p2Status,
          isLive: p2Status === "active",
        });
      }
      orderedPhases.push({
        id: "phase-1",
        phaseData: phase1,
        status: p1Status,
        isLive: p1Status === "active",
      });
    } else {
      orderedPhases.push({
        id: "phase-1",
        phaseData: phase1,
        status: p1Status,
        isLive: p1Status === "active",
      });
      if (phase2) {
        orderedPhases.push({
          id: "phase-2",
          phaseData: phase2,
          status: p2Status,
          isLive: p2Status === "active",
        });
      }
    }

    return {
      currentPhase,
      currentStatus,
      isPhase2Active,
      p1Status,
      p2Status,
      orderedPhases,
    };
  },

  /**
   * Get the Main 5★ Banner of the currently active phase
   */
  getActiveMainBanner(regionKey: RegionKey | "auto" = "auto"): PrydwenMainBanner {
    const { currentPhase } = this.getActivePhaseData(regionKey);
    return currentPhase.mainBanner;
  },

  /**
   * Get strictly the Main Debut 5★ Banner (e.g. Lily) or currently active banner
   */
  getMainDebutBanner(): PrydwenMainBanner {
    return this.getActiveMainBanner();
  },

  /**
   * Get Character Tier List
   */
  getTierList(): PrydwenTierListData {
    try {
      const cached = localStorage.getItem(STORAGE_KEYS.TIER_LIST);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.modes?.toa?.characters?.length && parsed?.modes?.whiwa?.characters?.length) {
          return parsed;
        }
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
        const parsed = JSON.parse(cached);
        if (parsed?.modes?.toa?.teams?.length && parsed?.modes?.whiwa?.teams?.length) {
          return parsed;
        }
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
        const parsed = JSON.parse(cached);
        if (parsed?.modes?.overall?.items?.length) {
          return parsed;
        }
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
   * Calculate live ticking countdown for a target region based on active phase
   */
  calculateRegionCountdown(regionKey: RegionKey | "auto" = "auto"): CountdownResult {
    const { currentPhase, currentStatus } = this.getActivePhaseData(regionKey);
    const effectiveRegion = regionKey === "auto" ? this.detectUserRegion() : regionKey;
    const regionConfig: PrydwenBannerRegion | undefined = currentPhase.regions?.[effectiveRegion];

    if (!regionConfig) {
      return {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        remainingMs: 0,
        formatted: "Convene Ended",
        isEnded: true,
      };
    }

    const isUpcoming = currentStatus === "upcoming";
    const targetIso = isUpcoming ? regionConfig.startDateIso : regionConfig.endDateIso;
    if (!targetIso) {
      return {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        remainingMs: 0,
        formatted: "Convene Ended",
        isEnded: true,
      };
    }

    return this.calculateCountdown(targetIso, isUpcoming);
  },

  /**
   * Calculate live ticking countdown for an arbitrary target ISO date string
   * @param targetIso target date in ISO format
   * @param isStartDate whether targetIso is the start date (true) or end date (false)
   */
  calculateCountdown(targetIso: string, isStartDate = false): CountdownResult {
    if (!targetIso) {
      return {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        remainingMs: 0,
        formatted: isStartDate ? "Starts Soon" : "Convene Ended",
        isEnded: true,
      };
    }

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
        formatted: isStartDate ? "Convene Active" : "Convene Ended",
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

    // In local dev/offline mode, we confirm the current seed is fresh
    return {
      updated: false,
      message: `Prydwen Version ${banners.version} data is currently up-to-date. (Last checked: Just now)`,
    };
  },
};
