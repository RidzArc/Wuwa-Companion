import tagSeed from "@/data/seed/tag-catalog.json";
import type { KnowledgeChunk } from "./rag/types";

/**
 * Adapter for the TAG (SoraichCore/tag) static character dataset.
 *
 * TAG is a community-maintained catalog used here as the fallback / not-owned
 * data source (base stats by level, signature weapon, profile, lore, artwork)
 * and as a RAG source. Owned/synced characters keep using official Kuro guide
 * and Kuro account data. TAG has no skill-level recommendations.
 */
export interface TagStatRow {
  level: number;
  maxLevel: number;
  ascension: number;
  hp: number;
  atk: number;
  def: number;
}

export interface TagCharacterRecord {
  slug: string;
  status: string | null;
  name: string | null;
  rarity: number | null;
  element: string | null;
  weaponType: string | null;
  weaponName: string | null;
  weaponImage: string | null;
  stats: TagStatRow[];
  roleTags: string[];
  lore: {
    Introduction: string | null;
    Personality: string | null;
    CharacterStories: { title: string | null; unlock: string | null; story: string | null }[];
  };
  gender: string | null;
  birthplace: string | null;
  nation: string | null;
  releaseDate: string | null;
  assets: {
    HeadIcon: string | null;
    FullBody: string | null;
    Banner: string | null;
    AltBanner: string | null;
    CardPortrait: string | null;
  };
}

interface TagSeed {
  source: string;
  sourceUrl: string;
  indexUpdatedAt: string | null;
  syncedAt: string;
  fetchedCharacters: number;
  characters: Record<string, TagCharacterRecord>;
}

const seed = tagSeed as TagSeed;

const NAME_ALIASES: Record<string, string> = {
  "resonator:the-shorekeeper": "shorekeeper",
  "resonator:yangyang-xuanling": "yangyang xuanling",
  "resonator:xiangli-yao": "xiangli yao",
  "resonator:luuk-herssen": "luuk herssen",
  "resonator:lucille": "lucielle",
  "lucille": "lucielle",
};

function key(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const records = Object.values(seed.characters);
const byKey = new Map<string, TagCharacterRecord>();
for (const rec of records) {
  if (rec.name) byKey.set(key(rec.name), rec);
  if (rec.slug) byKey.set(key(rec.slug), rec);
}

function resolve(nameOrId?: string): TagCharacterRecord | undefined {
  if (!nameOrId) return undefined;
  const raw = nameOrId.trim();
  const lower = raw.toLowerCase();
  const clean = lower.replace(/^resonator:/i, "").trim();

  // 1. Direct explicit alias check (e.g. lucille -> lucielle)
  const alias =
    NAME_ALIASES[lower] ||
    NAME_ALIASES[clean] ||
    NAME_ALIASES[`resonator:${clean}`];
  if (alias) {
    const aliased = byKey.get(key(alias));
    if (aliased) return aliased;
  }

  // 2. Direct key / slug match
  const direct = byKey.get(key(clean)) || byKey.get(key(lower));
  if (direct) return direct;

  // 3. Normalized fuzzy / substring match
  const q = key(clean);
  return records.find((r) => {
    const n = key(r.name || "");
    const s = key(r.slug || "");
    return Boolean((n && q && (n.includes(q) || q.includes(n))) || (s && q && (s.includes(q) || q.includes(s))));
  });
}

function hasUrl(value?: string | null): value is string {
  return Boolean(value && /^https?:\/\//i.test(value));
}

const TAG_CDN_PREFIX = "https://cdn.jsdelivr.net/gh/SoraichCore/tag@main/";
const TAG_RAW_PREFIX = "https://raw.githubusercontent.com/SoraichCore/tag/main/";

/** Raw GitHub mirror of a TAG CDN asset, used only if jsDelivr fails to load an image. */
export function toTagMirror(url: string): string {
  return url.startsWith(TAG_CDN_PREFIX) ? `${TAG_RAW_PREFIX}${url.slice(TAG_CDN_PREFIX.length)}` : url;
}

export function isTagCdnUrl(url?: string | null): boolean {
  return Boolean(url && url.startsWith(TAG_CDN_PREFIX));
}

export const tagCatalogService = {
  TAG_SOURCE_URL: seed.sourceUrl,
  TAG_UPDATED_AT: seed.indexUpdatedAt,
  TAG_SYNCED_AT: seed.syncedAt,

  getCharacter(nameOrId?: string): TagCharacterRecord | undefined {
    return resolve(nameOrId);
  },

  /** Best available base stats — max level/ascension for reference (not owned). */
  getMaxStats(nameOrId?: string): TagStatRow | undefined {
    const rec = resolve(nameOrId);
    if (!rec?.stats?.length) return undefined;
    const maxAsc = Math.max(...rec.stats.map((s) => s.ascension));
    const maxLvl = Math.max(...rec.stats.map((s) => s.level));
    return rec.stats.find((s) => s.level === maxLvl && s.ascension === maxAsc) ||
      rec.stats.find((s) => s.level === maxLvl) ||
      rec.stats[rec.stats.length - 1];
  },

  /** Exact stat row for a player's synced level/ascension, if TAG has it. */
  getStatsAt(nameOrId: string | undefined, level: number, ascension: number): TagStatRow | undefined {
    const rec = resolve(nameOrId);
    if (!rec?.stats?.length) return undefined;
    return rec.stats.find((s) => s.level === level && s.ascension === ascension);
  },

  getAsset(nameOrId: string | undefined, kind: keyof TagCharacterRecord["assets"]): string | undefined {
    const url = resolve(nameOrId)?.assets?.[kind];
    return hasUrl(url) ? url : undefined;
  },

  /** First available TAG asset from the given priority order. */
  getFirstAsset(
    nameOrId: string | undefined,
    kinds: (keyof TagCharacterRecord["assets"])[],
    primary = true
  ): string | undefined {
    for (const kind of kinds) {
      const url = tagCatalogService.getAsset(nameOrId, kind);
      if (url) return primary ? url : toTagMirror(url);
    }
    return undefined;
  },

  /** True when TAG has at least one usable fact beyond the character name. */
  hasData(rec: TagCharacterRecord | undefined): boolean {
    if (!rec) return false;
    return Boolean(
      rec.stats.length ||
        rec.weaponName ||
        rec.roleTags.length ||
        rec.lore.Introduction ||
        rec.lore.Personality ||
        rec.lore.CharacterStories.length ||
        Object.values(rec.assets).some(hasUrl)
    );
  },
};

const SOURCE_LABEL = "TAG (SoraichCore/tag) — community character catalog, Fandom lore (CC BY-SA)";

function buildTagContent(rec: TagCharacterRecord): string {
  const lines: string[] = [
    `[TAG character record] ${rec.name || rec.slug} | community catalog | status: ${rec.status || "unknown"} | source: TAG`,
  ];

  const profile = [
    rec.rarity ? `${rec.rarity}★` : null,
    rec.element,
    rec.weaponType,
    rec.nation ? `Nation: ${rec.nation}` : null,
    rec.birthplace ? `Birthplace: ${rec.birthplace}` : null,
    rec.gender ? `Gender: ${rec.gender}` : null,
    rec.releaseDate ? `Release: ${rec.releaseDate}` : null,
  ].filter(Boolean);
  lines.push(`Profile: ${profile.join(" · ") || "no data yet"}`);
  lines.push(`Role tags: ${rec.roleTags.length ? rec.roleTags.join(", ") : "no data yet"}`);
  lines.push(`Signature weapon: ${rec.weaponName || "no data yet"}`);

  const maxStats = tagCatalogService.getMaxStats(rec.name || rec.slug);
  lines.push(
    maxStats
      ? `Base stats (Lv. ${maxStats.level} / Asc. ${maxStats.ascension}): HP ${maxStats.hp}, ATK ${maxStats.atk}, DEF ${maxStats.def}`
      : "Base stats: no data yet"
  );

  // Keep RAG chunks lean: full TAG lore is available in the local seed/UI, while
  // retrieval only needs a compact profile summary.
  const excerpt = (text: string | null | undefined, max: number) =>
    text ? (text.length > max ? `${text.slice(0, max).trimEnd()}…` : text) : null;
  if (rec.lore.Introduction) lines.push(`Introduction: ${excerpt(rec.lore.Introduction, 600)}`);
  if (rec.lore.Personality) lines.push(`Personality: ${excerpt(rec.lore.Personality, 400)}`);
  for (const s of rec.lore.CharacterStories.slice(0, 2)) {
    if (s.title || s.story) {
      lines.push(`Character Story — ${s.title || "Untitled"}${s.unlock ? ` (${s.unlock})` : ""}: ${excerpt(s.story, 400) || "no data yet"}`);
    }
  }

  const assets = Object.entries(rec.assets)
    .filter(([, v]) => hasUrl(v))
    .map(([k, v]) => `${k}: ${v}`);
  if (assets.length) lines.push(`Assets: ${assets.join(" | ")}`);

  return lines.join("\n");
}

let cachedTagChunks: KnowledgeChunk[] | null = null;

/** RAG chunks built from TAG records; used as fallback / not-owned character data. */
export function getTagChunks(): KnowledgeChunk[] {
  if (cachedTagChunks) return cachedTagChunks;
  cachedTagChunks = records
    .filter((rec) => tagCatalogService.hasData(rec))
    .map((rec) => {
      const name = rec.name || rec.slug;
      const content = buildTagContent(rec);
      return {
        id: `tag:${rec.slug}#main-0`,
        chunk_id: `tag:${rec.slug}#main-0`,
        kind: "entity",
        type: "character",
        title: `${name} — TAG Character Data`,
        category: "resonator-guide",
        entityName: name,
        aliases: Array.from(new Set([name, key(name), rec.slug, key(rec.slug)].filter(Boolean))),
        fact_class: "community_verified",
        record_status: "verified",
        source: `${SOURCE_LABEL} (${seed.sourceUrl})`,
        source_ids: [`tag:${rec.slug}`],
        content,
        tokensEstimate: Math.ceil(content.length / 4),
      };
    });
  return cachedTagChunks;
}
