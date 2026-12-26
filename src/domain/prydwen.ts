import type { ElementType, WeaponType, Rarity } from "./types";

export type PrydwenTier = "T0" | "T0.5" | "T1" | "T1.5" | "T2" | "T3" | "T4";
export type PrydwenValueTier = "T0" | "T0.5" | "T1" | "T1.5" | "T2" | "T3" | "T4" | "SS" | "S" | "A" | "B";
export type PrydwenGameMode = "toa" | "whiwa"; // Tower of Adversity, Whimpering Wastes
export type PrydwenRole = "main_dps" | "sub_dps" | "support" | "hybrid";
export type RegionKey = "asia" | "america" | "europe";

export interface PrydwenBannerRegion {
  startDateIso?: string;
  endDateIso: string;
  utcOffset: string;
  label: string;
}

export interface PrydwenMainBanner {
  characterId: string;
  name: string;
  title: string;
  element: ElementType;
  weaponType: WeaponType;
  rarity: Rarity;
  isDebut: boolean;
  image: string;
  fallbackImage?: string;
  bannerImage?: string;
  signatureWeapon: {
    name: string;
    type: WeaponType;
    rarity: Rarity;
    icon?: string;
  };
  briefDescription?: string;
}

export interface PrydwenRerunBanner {
  characterId: string;
  name: string;
  title: string;
  element: ElementType;
  weaponType: WeaponType;
  rarity: Rarity;
  image: string;
  fallbackImage?: string;
  bannerImage?: string;
  signatureWeapon: {
    name: string;
    type: WeaponType;
    rarity: Rarity;
    icon?: string;
  };
}

export interface PrydwenFourStarRateUp {
  characterId: string;
  name: string;
  element: ElementType;
  weaponType: WeaponType;
  rarity: 4;
  image: string;
}

export interface PrydwenUpcomingBanner {
  id: string;
  name: string;
  rarity: 5;
  isNew: boolean;
  expectedPatch: string;
  expectedStart: string;
  description: string;
  featuredRateUp: string;
  image: string;
  transformStyle?: string;
}

export interface PrydwenWeaponBannerItem {
  weaponId: string;
  name: string;
  type: WeaponType;
  rarity: Rarity;
  icon: string;
  featuredForResonator?: string;
  isDebut?: boolean;
}

export interface PrydwenFourStarWeaponRateUp {
  weaponId: string;
  name: string;
  type: WeaponType;
  rarity: 4;
  icon?: string;
}

export interface PrydwenPhaseWeaponBanners {
  featuredWeapon: PrydwenWeaponBannerItem;
  rerunWeapons: PrydwenWeaponBannerItem[];
  fourStars: PrydwenFourStarWeaponRateUp[];
}

export interface PrydwenSpecialCharacterReverbItem {
  characterId: string;
  name: string;
  element: ElementType;
  weaponType: WeaponType;
  rarity: 5;
  fallbackImage?: string;
  signatureWeaponName?: string;
}

export interface PrydwenSpecialWeaponReverbItem {
  weaponId: string;
  name: string;
  type: WeaponType;
  rarity: 5;
  icon: string;
  signatureForResonator: string;
}

export interface PrydwenSpecialReverbBanner<T> {
  id: string;
  name: string;
  title: string;
  type: "character" | "weapon";
  duration: string;
  description: string;
  bannerImage?: string;
  items: T[];
}

export type PhaseStatus = "active" | "upcoming" | "ended";

export interface ResolvedPhase {
  id: string;
  phaseData: PrydwenPhaseData;
  status: PhaseStatus;
  isLive: boolean;
}

export interface ActivePhaseResult {
  currentPhase: PrydwenPhaseData;
  currentStatus: PhaseStatus;
  isPhase2Active: boolean;
  p1Status: PhaseStatus;
  p2Status: PhaseStatus;
  orderedPhases: ResolvedPhase[];
}

export interface PrydwenPhaseData {
  version: string;
  phase: string;
  startDate: string;
  endDate: string;
  announcementNotice: string;
  mainBanner: PrydwenMainBanner;
  rerunBanners: PrydwenRerunBanner[];
  fourStars: PrydwenFourStarRateUp[];
  weaponBanners?: PrydwenPhaseWeaponBanners;
  regions?: Record<RegionKey, PrydwenBannerRegion>;
}

export interface PrydwenBannersData {
  version: string;
  phase: string;
  startDate: string;
  endDate: string;
  announcementNotice: string;
  mainBanner: PrydwenMainBanner;
  rerunBanners: PrydwenRerunBanner[];
  fourStars: PrydwenFourStarRateUp[];
  weaponBanners?: PrydwenPhaseWeaponBanners;
  regions: Record<RegionKey, PrydwenBannerRegion>;
  upcomingBanners: PrydwenUpcomingBanner[];
  upcomingPreview?: {
    version: string;
    phase: string;
    startDate?: string;
    endDate?: string;
    characters: string[];
    description: string;
  };
  phase2?: PrydwenPhaseData;
  starpathReverb?: PrydwenSpecialReverbBanner<PrydwenSpecialCharacterReverbItem>;
  tideforgeReverb?: PrydwenSpecialReverbBanner<PrydwenSpecialWeaponReverbItem>;
}

export interface PrydwenTierCharacter {
  characterId: string;
  name: string;
  element: ElementType;
  weaponType: WeaponType;
  rarity: Rarity;
  tier: PrydwenTier;
  recommendedSequence: string; // e.g. "S0", "S1", "S6"
  role: PrydwenRole;
  image?: string;
  ratingSummary: string;
}

export interface PrydwenTierListData {
  version: string;
  lastUpdated: string;
  modes: {
    toa: {
      name: string;
      characters: PrydwenTierCharacter[];
    };
    whiwa: {
      name: string;
      characters: PrydwenTierCharacter[];
    };
  };
}

export interface PrydwenTeamSlot {
  characterId: string;
  name: string;
  element: ElementType;
  weaponType: WeaponType;
  role: "Main DPS" | "Sub DPS" | "Sustain / Buffer";
  sequenceRecommendation: string;
  image?: string;
  spares?: {
    characterId: string;
    name: string;
    element: ElementType;
  }[];
}

export interface PrydwenTeamComposition {
  id: string;
  name: string;
  tier: "T0" | "T0.5" | "T1" | "T1.5" | "T2" | "T3" | "T4";
  elementFocus: ElementType;
  slots: [PrydwenTeamSlot, PrydwenTeamSlot, PrydwenTeamSlot];
  synergyScore: number;
  rotationSummary: string;
  strengths: string[];
  optimalMode: string;
}

export type PrydwenTeamMode = "toa" | "whiwa";

export interface PrydwenTeamTierListData {
  version: string;
  lastUpdated: string;
  teams: PrydwenTeamComposition[];
  modes?: {
    toa: {
      name: string;
      teams: PrydwenTeamComposition[];
    };
    whiwa: {
      name: string;
      teams: PrydwenTeamComposition[];
    };
  };
}

export interface PrydwenValueTierItem {
  characterId: string;
  name: string;
  element: ElementType;
  weaponType: WeaponType;
  rarity: Rarity;
  tier: PrydwenValueTier;
  /** Prydwen column (DPS / Hybrid / Support). Older seed data has none; the UI then borrows it from the tier list. */
  role?: PrydwenRole;
  investmentTier: "Low" | "Medium" | "High";
  f2pFriendly: boolean;
  pullPriority: string;
  roleVersatility: string;
  futureProofing: string;
  pullVerdict: string;
}

export type PrydwenValueMode = "overall" | "toa" | "whiwa";

export interface PrydwenValueTierListData {
  version: string;
  lastUpdated: string;
  items?: PrydwenValueTierItem[];
  modes?: {
    overall: {
      name: string;
      items: PrydwenValueTierItem[];
    };
    toa: {
      name: string;
      items: PrydwenValueTierItem[];
    };
    whiwa: {
      name: string;
      items: PrydwenValueTierItem[];
    };
  };
}
