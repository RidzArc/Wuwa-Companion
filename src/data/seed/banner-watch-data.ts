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
  checkedDate: "December 01",
  currentPhaseTitle: "Phase 1 featured Resonators",
  endsDate: "December 03",
  featuredNotice: "Lily (Debut), Sigrika and Qiuyuan are featured in Phase 1 until December 03 at 11:59, server time.",
  fourStarNotice: "Four-star rate-ups: Sanhua, Mortefi and Yangyang.",
  lookingAheadDescription:
    "Version 3.8 Phase 2 begins December 03, 2026, featuring Yangyang Xuanling, Suisui and Hiyuki with 4★ rate-ups Danjin, Baizhi and Yuanwu.",
  sourceNotice:
    "Source: Prydwen & Kuro Games official Version 3.8 banner schedules. Availability follows each server's rollout.",
  featuredResonators: [
    {
      id: "lily-banner",
      characterId: "resonator:lily",
      name: "Lily",
      titleTag: "NEW DEBUT · SPECTRO PISTOLS",
      element: "Spectro",
      weaponType: "Pistols",
      image: "https://guide-res.aki-game.net/introduction/material/f1ef1026ebbfcfb125c8cfe4b63de8ad/6cc2275c788f35471d114c4b72dfdf4f.png",
      fallbackImage: "https://guide-res.aki-game.net/introduction/material/f1ef1026ebbfcfb125c8cfe4b63de8ad/6cc2275c788f35471d114c4b72dfdf4f.png",
      signatureWeapon: {
        name: "Lullaby",
        icon: "https://guide-res.aki-game.net/introduction/material/6b94b82c68eb83e1d3ad74847a44af79/04490ea39fc3c85aea74fc9dcf1ca20e.png",
        type: "Pistols",
        star: 5,
      },
    },
    {
      id: "sigrika-banner",
      characterId: "resonator:sigrika",
      name: "Sigrika",
      titleTag: "RERUN · GLACIO RECTIFIER",
      element: "Glacio",
      weaponType: "Rectifier",
      image: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/a3b0035d8d82501df8c7f8fd5591fb39.png",
      fallbackImage: "https://guide-res.aki-game.net/introduction/material/43865e670f6c369a47b31994276a5a4f/52f422d633124cf6e287e57dda5cb98f.png",
      signatureWeapon: {
        name: "Cipher Dissolver",
        icon: "https://guide-res.aki-game.net/introduction/material/ad03590323a97804c7ddb800a7ecf1e2/a7174bcea14ad301b0c81e45597ced9d.png",
        type: "Rectifier",
        star: 5,
      },
    },
    {
      id: "qiuyuan-banner",
      characterId: "resonator:qiuyuan",
      name: "Qiuyuan",
      titleTag: "RERUN · AERO SWORD",
      element: "Aero",
      weaponType: "Sword",
      image: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/d5e2a4a3f93538f69107a2ee95222de4.png",
      fallbackImage: "https://guide-res.aki-game.net/introduction/material/49510458d2254a5c31ac68faa3c89e5b/5c55ba3c1d477731d683752375c8c22f.png",
      signatureWeapon: {
        name: "Thousand Blades",
        icon: "https://guide-res.aki-game.net/introduction/material/49510458d2254a5c31ac68faa3c89e5b/c57dd8a05bb1b1ebafa80d13d2584ec6.png",
        type: "Sword",
        star: 5,
      },
    },
  ],
  phases: [
    {
      id: "phase-1",
      version: "VERSION 3.8",
      phase: "PHASE 1",
      title: "VERSION 3.8 · PHASE 1",
      names: "Lily · Sigrika · Qiuyuan",
      dateRange: "Phase 1 · Current (Nov 12 – Dec 03)",
      status: "current",
      characters: [
        { name: "Lily", image: "https://guide-res.aki-game.net/introduction/material/f1ef1026ebbfcfb125c8cfe4b63de8ad/6cc2275c788f35471d114c4b72dfdf4f.png", element: "Spectro" },
        { name: "Sigrika", image: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/a3b0035d8d82501df8c7f8fd5591fb39.png", element: "Glacio" },
        { name: "Qiuyuan", image: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/d5e2a4a3f93538f69107a2ee95222de4.png", element: "Aero" },
      ],
    },
    {
      id: "phase-2",
      version: "VERSION 3.8",
      phase: "PHASE 2",
      title: "VERSION 3.8 · PHASE 2",
      names: "Yangyang Xuanling · Suisui · Hiyuki",
      dateRange: "Phase 2 · Upcoming (Dec 03 – Dec 23)",
      status: "upcoming",
      characters: [
        { name: "Yangyang Xuanling", image: "https://guide-res.aki-game.net/introduction/material/55b3b96fcdfc9942bff4bf963ce2bf96/605b547fe33aa6a8ffd6db8c94e24ada.png", element: "Havoc" },
        { name: "Suisui", image: "https://guide-res.aki-game.net/introduction/material/a86ded28e834a8be7a7a8b74c2ce7bfa/6941a971665e80a206db56b0ad3c59b7.png", element: "Glacio" },
        { name: "Hiyuki", image: "https://guide-res.aki-game.net/introduction/material/96574f5d80c21f91c18c0450608530eb/cca7f28cb5e35e396e2f027394780b9a.png", element: "Glacio" },
      ],
    },
  ],
};
