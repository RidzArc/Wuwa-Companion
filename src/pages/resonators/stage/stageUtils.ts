import type {
  BuildStatus,
  CharacterCatalogItem,
  ElementType,
  ResonatorInstance,
} from "@/domain/types";
import type { KuroStatItem } from "@/services/kuroGuideService";

export interface RosterEntry {
  catalog: CharacterCatalogItem;
  instance: ResonatorInstance | null;
  isOwned: boolean;
}

export const ELEMENT_COLOR: Record<ElementType, string> = {
  Glacio: "#71c6ff",
  Fusion: "#ff6847",
  Electro: "#c370ff",
  Aero: "#44e29b",
  Spectro: "#ffe072",
  Havoc: "#d559a4",
};

export const RARITY_COLOR: Record<number, string> = {
  5: "#DDBF61",
  4: "#9B7BDB",
};

/** Ordered low -> high, used by the rating track. */
export const BUILD_TRACK: BuildStatus[] = ["In Progress", "Recommended", "Optimized"];

export const STATUS_RANK: Record<string, number> = {
  "In Progress": 0,
  Recommended: 1,
  Optimized: 2,
};

/** How each build status is drawn on cards: colour, pips filled (out of 3) and a short mark. */
export const STATUS_STYLE: Record<string, { color: string; pips: number; mark: string }> = {
  Optimized: { color: "#70C99B", pips: 3, mark: "✦" },
  Recommended: { color: "#DDBF61", pips: 2, mark: "★" },
  "In Progress": { color: "#E5B76D", pips: 1, mark: "◷" },
};

const GRADE_RANK: Record<string, number> = { SS: 6, S: 5, A: 4, B: 3, C: 2, D: 1 };

/**
 * How "optimized" an owned Resonator is. Higher is better, -1 means not owned.
 * Build status dominates, then the official Kuro grade, then favorite / rarity / level.
 */
export function optimizeScore(entry: RosterEntry): number {
  const inst = entry.instance;
  if (!inst || !entry.isOwned) return -1;
  const grade = inst.kuroPlayerData?.grade || inst.grade || "";
  return (
    (STATUS_RANK[inst.buildStatus] ?? 0) * 1000 +
    (GRADE_RANK[grade] ?? 0) * 100 +
    (inst.favorite ? 50 : 0) +
    entry.catalog.rarity * 10 +
    Math.min(inst.level || 0, 90) / 10
  );
}

export function compareByOptimize(a: RosterEntry, b: RosterEntry): number {
  const diff = optimizeScore(b) - optimizeScore(a);
  if (diff !== 0) return diff;
  if (b.catalog.rarity !== a.catalog.rarity) return b.catalog.rarity - a.catalog.rarity;
  return a.catalog.name.localeCompare(b.catalog.name);
}

type CalcStats = Record<string, { value: number; formatted: string }>;

export interface StatRow {
  name: string;
  target: string;
  /** Formatted current value, or null when we have nothing to compare with. */
  current: string | null;
  /** True when the current value meets or beats the recommended target. */
  ok: boolean;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z%]/g, "");

function firstNumber(text: string): number | null {
  const match = text.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  return match ? parseFloat(match[0]) : null;
}

function findStat(calc: CalcStats, token: string): { value: number; formatted: string } | undefined {
  const key = Object.keys(calc).find((k) => norm(k).includes(token));
  return key ? calc[key] : undefined;
}

/** Maps a guide stat name onto one of the calculated stats we actually have. */
function lookupCurrent(name: string, target: string, calc: CalcStats) {
  const n = norm(name);
  const targetIsPercent = target.includes("%");

  if (n.includes("critrate")) return findStat(calc, "critrate");
  if (n.includes("critdmg")) return findStat(calc, "critdmg");
  if (n.includes("energyregen")) return findStat(calc, "energyregen");
  if (n.includes("resonanceskill")) return findStat(calc, "resonanceskill");
  if (n.includes("dmgbonus") || n.includes("attribute")) return findStat(calc, "attribute");

  // Flat ATK / HP / DEF only compare when the target is a flat number too.
  if (!targetIsPercent) {
    if (n.includes("atk")) return findStat(calc, "atk");
    if (n.includes("hp")) return findStat(calc, "hp");
    if (n.includes("def")) return findStat(calc, "def");
  }
  return undefined;
}

export function buildStatRows(
  guideStats: KuroStatItem[] | undefined,
  calc: CalcStats,
  hasPlayerData: boolean
): StatRow[] {
  return (guideStats ?? []).map((stat) => {
    const targetMin = firstNumber(stat.target);
    const current = hasPlayerData ? lookupCurrent(stat.name, stat.target, calc) : undefined;
    const ok = Boolean(current && targetMin !== null && current.value >= targetMin);
    return {
      name: stat.name,
      target: stat.target,
      current: current ? current.formatted : null,
      ok,
    };
  });
}

/** Splits an in-game combo string ("Skill → Liberation → Heavy") into steps. */
export function splitCombo(text: string | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\s*(?:→|->|>|\n)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}
