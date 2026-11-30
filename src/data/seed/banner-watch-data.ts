import type { ElementType } from "@/domain/types";

export interface FeaturedCharacterBanner {
  id: string;
  characterId: string;
  name: string;
  titleTag: string; // e.g. "NEW · ELECTRO SWORD"
  element: ElementType;
  weaponType: string;
  image: string;
  fallbackImage: string;
  signatureWeapon: {
    name: string;
    icon: string;
    type: string;
    star: number;
  };
}

export interface BannerPhaseSummary {
  id: string;
  version: string;
  phase: string;
  title: string;
  names: string;
  dateRange: string;
  status: "previous" | "current" | "upcoming";
  characters: {
    name: string;
    image: string;
    element: ElementType;
  }[];
}

export interface BannerWatchConfig {
  version: string;
  checkedDate: string;
  currentPhaseTitle: string;
  endsDate: string;
  featuredNotice: string;
  fourStarNotice: string;
  lookingAheadDescription: string;
  sourceNotice: string;
  featuredResonators: FeaturedCharacterBanner[];
  phases: BannerPhaseSummary[];
}

export const CURRENT_BANNER_WATCH: BannerWatchConfig = {
  version: "3.8",
  checkedDate: "November 20",
  currentPhaseTitle: "Phase II featured Resonators",
  endsDate: "December 02",
  featuredNotice: "Suoming, Lucilla and Lynae are featured until December 02 at 11:59, server time. Lily banner labels in older local data were corrected to support/healer.",
  fourStarNotice: "Four-star rate-ups: Lumi, Danjin and Chixia.",
  lookingAheadDescription:
    "Version 3.8 Phase II runs through December 02 at 11:59, server time. Further banner announcements will be added after official confirmation.",
  sourceNotice:
    "Source: Kuro Games' official Version 3.8 update notice. Banner lineups and server-time dates checked November 20. Availability follows each server's rollout.",
  featuredResonators: [
    {
      id: "suoming-banner",
      characterId: "resonator:suoming",
      name: "Suoming",
      titleTag: "NEW · ELECTRO SWORD",
      element: "Electro",
      weaponType: "Sword",
      image: "https://guide-res.aki-game.net/introduction/material/6c8e198aa4a055604c1f15b1e8a05b66/54fd2e32125570d522a2215931905740.png",
      fallbackImage: "https://guide-res.aki-game.net/introduction/material/6c8e198aa4a055604c1f15b1e8a05b66/54fd2e32125570d522a2215931905740.png",
      signatureWeapon: {
        name: "Unspoken Rue",
        icon: "https://guide-res.aki-game.net/introduction/material/12ca6159bb0fd2af924a94d26db3cebb/9b6170b1c831d07bf110e6a4ea3c92e3.png",
        type: "Sword",
        star: 5,
      },
    },
    {
      id: "lucilla-banner",
      characterId: "resonator:lucilla",
      name: "Lucilla",
      titleTag: "RERUN · GLACIO RECTIFIER",
      element: "Glacio",
      weaponType: "Rectifier",
      image: "https://guide-res.aki-game.net/introduction/material/5b6fdcf9c649468d04fdd5a5ec4d7675/77e6b7f90219f64bba05731581f5090f.png",
      fallbackImage: "https://guide-res.aki-game.net/introduction/material/5b6fdcf9c649468d04fdd5a5ec4d7675/77e6b7f90219f64bba05731581f5090f.png",
      signatureWeapon: {
        name: "Freeze Frame",
        icon: "https://guide-res.aki-game.net/introduction/material/057e638f97c51ff0898a0e8b5effed12/688a380a60087a9e3630b3b8e75d330e.png",
        type: "Rectifier",
        star: 5,
      },
    },
    {
      id: "lynae-banner",
      characterId: "resonator:lynae",
      name: "Lynae",
      titleTag: "RERUN · SPECTRO PISTOLS",
      element: "Spectro",
      weaponType: "Pistols",
      image: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/acd70405164cb93b7dffe29fb3f6acb8.png",
      fallbackImage: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/acd70405164cb93b7dffe29fb3f6acb8.png",
      signatureWeapon: {
        name: "Spectrum Blaster",
        icon: "https://guide-res.aki-game.net/introduction/material/6b94b82c68eb83e1d3ad74847a44af79/04490ea39fc3c85aea74fc9dcf1ca20e.png",
        type: "Pistols",
        star: 5,
      },
    },
  ],
  phases: [
    {
      id: "phase-1",
      version: "VERSION 3.8",
      phase: "PREVIOUS PHASE",
      title: "VERSION 3.8 · PREVIOUS PHASE",
      names: "Hsin · Iuno · Chisa",
      dateRange: "Phase I · Ended November 11",
      status: "previous",
      characters: [
        { name: "Hsin", image: "https://guide-res.aki-game.net/introduction/material/7b5a66c0c4ca3336063357e160453fa3/0e707e81e4a7c7b133dbf5c962baeed0.png", element: "Spectro" },
        { name: "Iuno", image: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/0b8b32ec96d68a517072c0d83846be60.png", element: "Aero" },
        { name: "Chisa", image: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/ba81bbe33358b2f73201b58f51df43bb.png", element: "Havoc" },
      ],
    },
    {
      id: "phase-2",
      version: "VERSION 3.8",
      phase: "PHASE II",
      title: "VERSION 3.8 · PHASE II",
      names: "Suoming · Lucilla · Lynae",
      dateRange: "Phase II · Current",
      status: "current",
      characters: [
        { name: "Suoming", image: "https://guide-res.aki-game.net/introduction/material/6c8e198aa4a055604c1f15b1e8a05b66/54fd2e32125570d522a2215931905740.png", element: "Electro" },
        { name: "Lucilla", image: "https://guide-res.aki-game.net/introduction/material/5b6fdcf9c649468d04fdd5a5ec4d7675/77e6b7f90219f64bba05731581f5090f.png", element: "Glacio" },
        { name: "Lynae", image: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/acd70405164cb93b7dffe29fb3f6acb8.png", element: "Spectro" },
      ],
    },
  ],
};
