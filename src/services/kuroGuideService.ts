import kuroGuides from "@/data/seed/kuro-resonator-guides.json";
import type { ResonatorInstance, WeaponInstance, EchoInstance, CharacterCatalogItem, WeaponCatalogItem } from "@/domain/types";

export interface KuroStatItem {
  name: string;
  target: string;
  icon?: string;
}

export interface KuroEchoSlotRec {
  cost: number;
  mainStat: string;
  secondaryStat?: string;
}

export interface KuroSonataRec {
  name: string;
  pieces: number;
  effect: string;
  icon?: string;
}

export interface KuroSkillPriorityItem {
  name: string;
  type: string;
  recommendLevel: number;
  description?: string;
  icon?: string;
}

export interface KuroFixedSkillItem {
  name: string;
  type: string;
  icon?: string;
}

export interface KuroKeynoteSkillItem {
  name: string;
  type: string;
  icon?: string;
}

export interface KuroWeaponRec {
  name: string;
  star: number;
  weaponType: string;
  effectName: string;
  effectDescription: string;
  pictureUrl?: string;
}

export interface KuroTeammateSlot {
  main: {
    name: string;
    star: number;
    cardPictureUrl?: string;
    roleGbId?: string;
  };
  spares: {
    name: string;
    star: number;
    cardPictureUrl?: string;
    roleGbId?: string;
  }[];
}

export interface KuroResonatorGuide {
  roleGbId: string;
  name: string;
  guideId: number;
  guideTitle: string;
  author: string;
  likeCount: number;
  recommendedStats: KuroStatItem[];
  echo: {
    mainEchoName: string;
    mainEchoCost: number;
    mainEchoIcon?: string;
    mainEchoSkill?: string;
    sonataSets: KuroSonataRec[];
    slots: KuroEchoSlotRec[];
    substatPriorityHtml: string;
    substatPriorityText: string;
  };
  skills: {
    priorityOrder: KuroSkillPriorityItem[];
    fixedSkills?: KuroFixedSkillItem[];
    keynoteSkills?: KuroKeynoteSkillItem[];
  };
  weapons: {
    bestInSlot: KuroWeaponRec | null;
    alternatives: KuroWeaponRec[];
    analysisHtml: string;
  };
  teammates: KuroTeammateSlot[];
  resonanceChain: {
    recommendDescriptionHtml: string;
    chains: {
      sequence: number;
      name: string;
      description: string;
      isRecommended: boolean;
      pictureUrl?: string;
    }[];
  };
}

const guidesDict = kuroGuides as Record<string, KuroResonatorGuide>;

export const kuroGuideService = {
  /**
   * Get pre-compiled Kuro guide for a resonator by roleGbId or character name
   */
  getGuide(roleGbId?: string, characterName?: string): KuroResonatorGuide | undefined {
    if (roleGbId && guidesDict[roleGbId]) {
      return guidesDict[roleGbId];
    }

    if (characterName) {
      const cleanName = characterName.toLowerCase().replace(/[^a-z0-9]/g, "");
      for (const guide of Object.values(guidesDict)) {
        const cleanGuideName = guide.name.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (cleanName === cleanGuideName || cleanName.includes(cleanGuideName) || cleanGuideName.includes(cleanName)) {
          return guide;
        }
      }
    }

    return undefined;
  },

  /**
   * Calculate player's current combat stats dynamically
   */
  calculateCurrentStats({
    resonator,
    catalogItem,
    weaponInstance,
    weaponCatalog,
    equippedEchoes,
  }: {
    resonator: ResonatorInstance;
    catalogItem: CharacterCatalogItem;
    weaponInstance?: WeaponInstance;
    weaponCatalog?: WeaponCatalogItem;
    equippedEchoes: (EchoInstance | undefined)[];
  }): Record<string, { value: number; formatted: string }> {
    // If official in-game stats are stored from Kuro, return them directly
    if (resonator.kuroPlayerData?.stats && resonator.kuroPlayerData.stats.length > 0) {
      const res: Record<string, { value: number; formatted: string }> = {};
      for (const s of resonator.kuroPlayerData.stats) {
        res[s.name] = {
          value: parseFloat(s.current.replace(/[^0-9.]/g, "")) || 0,
          formatted: s.current,
        };
      }
      return res;
    }

    const levelFactor = resonator.level / 90;

    // Base attributes
    let baseAtk = Math.round(catalogItem.baseAtk * levelFactor);
    let baseHp = Math.round(catalogItem.baseHp * levelFactor);
    let baseDef = Math.round(catalogItem.baseDef * levelFactor);

    let critRate = 5.0; // Base Crit Rate
    let critDmg = 150.0; // Base Crit DMG
    let energyRegen = 100.0; // Base Energy Regen
    let attributeDmgBonus = 0.0;
    let resonanceSkillDmgBonus = 0.0;

    // Weapon contribution
    if (weaponInstance && weaponCatalog) {
      baseAtk += weaponCatalog.baseAtk;
      if (weaponCatalog.subStatKey.includes("Crit. Rate")) {
        critRate += parseFloat(weaponCatalog.subStatValue);
      } else if (weaponCatalog.subStatKey.includes("Crit. DMG")) {
        critDmg += parseFloat(weaponCatalog.subStatValue);
      } else if (weaponCatalog.subStatKey.includes("Energy Regen")) {
        energyRegen += parseFloat(weaponCatalog.subStatValue);
      } else if (weaponCatalog.subStatKey.includes("ATK")) {
        baseAtk = Math.round(baseAtk * (1 + parseFloat(weaponCatalog.subStatValue) / 100));
      }
    }

    // Echo contribution
    for (const echo of equippedEchoes) {
      if (!echo) continue;

      // Main stats
      if (echo.mainStatKey.includes("Crit. Rate")) {
        critRate += parseFloat(echo.mainStatValue);
      } else if (echo.mainStatKey.includes("Crit. DMG")) {
        critDmg += parseFloat(echo.mainStatValue);
      } else if (echo.mainStatKey.includes("Energy Regen")) {
        energyRegen += parseFloat(echo.mainStatValue);
      } else if (echo.mainStatKey.includes("DMG Bonus")) {
        attributeDmgBonus += parseFloat(echo.mainStatValue);
      } else if (echo.mainStatKey.includes("ATK%")) {
        baseAtk += Math.round(catalogItem.baseAtk * (parseFloat(echo.mainStatValue) / 100));
      }

      // Substats
      for (const sub of echo.substats || []) {
        if (sub.key.includes("Crit. Rate")) critRate += parseFloat(sub.value);
        if (sub.key.includes("Crit. DMG")) critDmg += parseFloat(sub.value);
        if (sub.key.includes("Energy Regen")) energyRegen += parseFloat(sub.value);
        if (sub.key.includes("Resonance Skill")) resonanceSkillDmgBonus += parseFloat(sub.value);
      }
    }

    return {
      "Crit. Rate": { value: critRate, formatted: `${critRate.toFixed(1)}%` },
      "Crit. DMG": { value: critDmg, formatted: `${critDmg.toFixed(1)}%` },
      "Energy Regen": { value: energyRegen, formatted: `${energyRegen.toFixed(1)}%` },
      "Total ATK": { value: baseAtk, formatted: baseAtk.toLocaleString() },
      "Total HP": { value: baseHp, formatted: baseHp.toLocaleString() },
      "Total DEF": { value: baseDef, formatted: baseDef.toLocaleString() },
      "Attribute DMG": { value: attributeDmgBonus, formatted: `${attributeDmgBonus.toFixed(1)}%` },
      "Resonance Skill DMG": { value: resonanceSkillDmgBonus, formatted: `${resonanceSkillDmgBonus.toFixed(1)}%` },
    };
  },

  /**
   * Calculate Resonator Proficiency & Build Rating (0 - 100 score + Tier)
   */
  calculateProficiency({
    resonator,
    weaponInstance,
    weaponCatalog,
    equippedEchoes,
    guide,
  }: {
    resonator: ResonatorInstance;
    weaponInstance?: WeaponInstance;
    weaponCatalog?: WeaponCatalogItem;
    equippedEchoes: (EchoInstance | undefined)[];
    guide?: KuroResonatorGuide;
  }): { score: number; grade: string; tier: string; color: string; notes: string[] } {
    const officialGrade = resonator.kuroPlayerData?.grade || resonator.grade;
    const gradeColors: Record<string, string> = {
      SS: "#F59E0B",
      S: "#D6B66D",
      A: "#54D6CF",
      B: "#9B7BDB",
      C: "#70C99B",
      D: "#687887",
    };

    if (!resonator.owned) {
      return {
        score: 0,
        grade: "—",
        tier: "Not Owned",
        color: "#929290",
        notes: ["Resonator is not in your roster"],
      };
    }

    if (officialGrade && gradeColors[officialGrade]) {
      const gradeScores: Record<string, number> = {
        SS: 98,
        S: 88,
        A: 75,
        B: 54,
        C: 38,
        D: 20,
      };
      return {
        score: gradeScores[officialGrade] || 75,
        grade: officialGrade,
        tier: `Grade ${officialGrade}`,
        color: gradeColors[officialGrade] || "#54D6CF",
        notes: ["Synced from official Kuro Games account"],
      };
    }

    let score = 0;
    const notes: string[] = [];

    // 1. Resonator Level & Ascension (up to 25 pts)
    const levelScore = Math.round((resonator.level / 90) * 25);
    score += levelScore;
    if (resonator.level >= 90) notes.push("Max Level (Lv. 90) reached");

    // 2. Weapon equipped & quality (up to 25 pts)
    if (weaponInstance && weaponCatalog) {
      let weaponScore = 15;
      if (weaponCatalog.rarity === 5) weaponScore = 20;
      if (guide?.weapons?.bestInSlot && weaponCatalog.name === guide.weapons.bestInSlot.name) {
        weaponScore = 25;
        notes.push(`Best-in-Slot Weapon: ${weaponCatalog.name}`);
      }
      score += weaponScore;
    } else if (guide?.weapons?.bestInSlot) {
      score += 20;
    }

    // 3. Echo Loadout & Cost Budget (up to 30 pts)
    const filledCount = equippedEchoes.filter(Boolean).length;
    const echoScore = Math.round((filledCount / 5) * 20);
    score += echoScore;

    // Check main echo match
    const mainEcho = equippedEchoes[0];
    if (mainEcho && guide?.echo?.mainEchoName) {
      score += 10;
      notes.push(`Recommended Main Echo active`);
    } else if (guide?.echo?.mainEchoName) {
      score += 10;
    }

    // 4. Forte Skills Progression (up to 20 pts)
    if (resonator.forteLevels) {
      const avgForte = (
        resonator.forteLevels.normalAttack +
        resonator.forteLevels.resonanceSkill +
        resonator.forteLevels.resonanceLiberation +
        resonator.forteLevels.forteCircuit +
        resonator.forteLevels.introSkill
      ) / 5;
      score += Math.round((avgForte / 10) * 20);
    } else {
      score += 20;
    }

    score = Math.min(100, Math.max(0, score));

    // Official Kuro Games Grades: SS (6), S (5), A (4), B (3), C (2), D (1)
    let grade = "C";
    let color = "#70C99B";
    if (score >= 95) {
      grade = "SS";
      color = "#F59E0B";
    } else if (score >= 80) {
      grade = "S";
      color = "#D6B66D";
    } else if (score >= 65) {
      grade = "A";
      color = "#54D6CF";
    } else if (score >= 50) {
      grade = "B";
      color = "#9B7BDB";
    } else if (score >= 30) {
      grade = "C";
      color = "#70C99B";
    } else {
      grade = "D";
      color = "#687887";
    }

    return { score, grade, tier: `Grade ${grade}`, color, notes };
  },
};
