import type { ResonatorInstance, CharacterCatalogItem, UserProfile } from "@/domain/types";
import { getKBChunks } from "./kbChunkAdapter";
import { getTagChunks } from "@/services/tagCatalogService";
import { buildBannerChunk } from "./ragKnowledgeIndex";
import type { RetrievalResult, KnowledgeChunk } from "./types";

/**
 * Normalizes query string for entity token matching
 */
function normalizeQuery(text: string): string {
  return text.toLowerCase().replace(/['".,?!;:()[\]{}]/g, " ");
}

/**
 * Retrieves the most relevant knowledge and account chunks based on user prompt.
 * Knowledge entities come from the bundled private wuwa-knowledge RAG export,
 * with TAG (SoraichCore/tag) as the not-owned/fallback character data source;
 * the live banner schedule and account telemetry stay local. Only chunks whose
 * aliases appear in the query are pulled, keeping token consumption low.
 */
export function retrieveKnowledgeContext(
  query: string,
  options: {
    profile?: UserProfile;
    resonators?: ResonatorInstance[];
    catalog?: CharacterCatalogItem[];
    /** Earlier user messages (oldest first) used to resolve follow-ups like "what about her build?". */
    recentUserMessages?: string[];
  }
): RetrievalResult {
  const { profile, resonators = [], catalog = [], recentUserMessages = [] } = options;
  const normQuery = normalizeQuery(query);
  const kbChunks = getKBChunks();
  const tagChunks = getTagChunks();
  const bannerChunk = buildBannerChunk();

  const retrievedChunks: KnowledgeChunk[] = [];
  const sources: string[] = [];
  const matchedEntities: string[] = [];

  // 1. MATCH KNOWLEDGE-BASE ENTITIES (resonators builds, weapons, echoes, sets, patches)
  // TAG chunks are the not-owned / fallback data source; synced owned Resonators
  // are grounded in official Kuro guides and the player's synced Kuro account data.
  const catalogMap = new Map(catalog.map((c) => [c.id, c]));
  const isEntityOwned = (entityName: string): boolean =>
    resonators.some((r) => {
      if (!r.owned) return false;
      const catName = (catalogMap.get(r.characterId)?.name || r.characterId).toLowerCase();
      const target = entityName.toLowerCase();
      return catName.includes(target) || target.includes(catName);
    });

  const activeTagChunks = tagChunks.filter((c) => !isEntityOwned(c.entityName));

  const matchChunks = (normText: string): KnowledgeChunk[] =>
    [...kbChunks, ...activeTagChunks].filter((chunk) =>
      chunk.aliases.some((alias) => {
        // Word boundaries prevent substrings like "in" matching inside words.
        const regex = new RegExp(`(^|\\s)${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`, "i");
        return regex.test(normText);
      })
    );

  let matched = matchChunks(normQuery);

  // Follow-up fallback: "how about her build?" names nobody, so reuse the
  // entities from the last two user messages instead of answering blind.
  if (matched.length === 0) {
    for (const earlier of [...recentUserMessages].reverse().slice(0, 2)) {
      matched = matchChunks(normalizeQuery(earlier));
      if (matched.length > 0) break;
    }
  }

  for (const chunk of matched) {
    retrievedChunks.push(chunk);
    sources.push(chunk.source);

    // Only resonators feed account telemetry. KB character chunks are split
    // into several sub-chunks, so dedupe the display/telemetry name.
    if (chunk.type === "character" && !matchedEntities.includes(chunk.entityName)) {
      matchedEntities.push(chunk.entityName);
    }
  }

  // 2. MATCH BANNER / GACHA / LEAKS / UPCOMING ENTITIES
  const isBannerQuery =
    bannerChunk.aliases.some((alias) => {
      const regex = new RegExp(`(^|\\s)${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`, "i");
      return regex.test(normQuery);
    }) || /\b(leaks?|bocoran|upcoming|selanjutnya|next banner|banner sekarang|banner saat ini|current banner|rerun)\b/i.test(normQuery);

  if (isBannerQuery) {
    retrievedChunks.push(bannerChunk);
    sources.push(bannerChunk.source);
    matchedEntities.push("Banner Watch & Upcoming Leaks");
  }

  // 3. RETRIEVE ACCOUNT-AWARE TELEMETRY FOR MATCHED RESONATORS
  const accountTelemetryParts: string[] = [];

  if (matchedEntities.length > 0) {
    for (const entityName of matchedEntities) {
      if (entityName.includes("Banner")) continue;

      // Find in player's owned resonators
      const foundResonator = resonators.find((r) => {
        const cat = catalogMap.get(r.characterId);
        const catName = cat?.name?.toLowerCase() || r.characterId.toLowerCase();
        return catName.includes(entityName.toLowerCase()) || entityName.toLowerCase().includes(catName);
      });

      if (foundResonator && foundResonator.owned) {
        const cat = catalogMap.get(foundResonator.characterId);
        const name = cat?.name || entityName;
        const grade = foundResonator.grade ? ` · Grade: ${foundResonator.grade}` : "";
        const playerWeap = foundResonator.kuroPlayerData?.weapon?.name
          ? ` · Weapon: ${foundResonator.kuroPlayerData.weapon.name}`
          : "";
        const echoCost = foundResonator.kuroPlayerData?.echo?.totalCost
          ? ` · Echo Cost: ${foundResonator.kuroPlayerData.echo.totalCost}/12`
          : "";
        const statsSummary = (foundResonator.kuroPlayerData?.stats || [])
          .slice(0, 5)
          .map((s) => `${s.name}: ${s.current}`)
          .join(", ");

        const hasValidLevel = Boolean(
          foundResonator.level &&
          foundResonator.level > 1 &&
          foundResonator.level !== profile?.unionLevel
        );
        const levelProgression = hasValidLevel ? `Level ${foundResonator.level} · ` : "";
        accountTelemetryParts.push(
          `[account:resonator:${name.toLowerCase().replace(/[^a-z0-9]/g, "-")}] ${name} | IN-GAME SYNCED (OWNED) | status: verified
### Rover's Account Status: ${name} (OWNED)
- Acquisition: ACQUIRED / OWNED
- Progression: ${levelProgression}Sequence S${foundResonator.sequence} · Status: ${foundResonator.buildStatus}${grade}${playerWeap}${echoCost}
- Active Combat Stats: ${statsSummary || "Standard progression"}`
        );
        sources.push(`Player Synced Data: ${name}${hasValidLevel ? ` (Lv. ${foundResonator.level})` : ""}`);
      } else {
        accountTelemetryParts.push(
          `[account:resonator:${entityName.toLowerCase().replace(/[^a-z0-9]/g, "-")}] ${entityName} | NOT OWNED | status: unacquired
### Rover's Account Status: ${entityName} (NOT ACQUIRED)
- Acquisition: NOT OWNED (Rover has not pulled or unlocked this Resonator yet)
- Guidance: Rover does not currently own ${entityName}. For this NOT OWNED Resonator, prefer [TAG character record] chunks for base stats, signature weapon, profile, role tags, lore and artwork, and official Kuro / wuwa-knowledge chunks for build, Echo and skill-level guidance (TAG has no skill recommendations). Never invent current skill levels, equipped weapons or combat stats. If Rover asks whether to pull or prepare for them, provide strategic pulling and team synergy advice based on Rover's other owned Resonators.`
        );
        sources.push(`Roster Status: ${entityName} (Not Owned)`);
      }
    }
  }

  // 4. ROSTER OVERVIEW (account / roster / team-planning questions)
  // Word boundaries matter: the old unanchored /tim/ matched inside "optimized".
  // Shown even when a character was named, since team questions need the roster.
  const isRosterQuery =
    /\b(roster|account|akun|my resonators|semua karakter|karakter (gw|gue|ku|aku|saya|yang)|team|teams|tim|party|squad|lineup|komposisi|rekomendasi)\b/i.test(
      normQuery
    );

  if (isRosterQuery) {
    const ownedResonators = resonators.filter((r) => r.owned);
    const compactRoster = ownedResonators
      .map((r) => {
        const cat = catalogMap.get(r.characterId);
        const name = cat?.name || r.characterId;
        const kit = cat ? ` ${cat.element} ${cat.weaponType}` : "";
        const role = cat?.roleTags?.length ? ` ${cat.roleTags.join("/")}` : "";
        const grade = r.grade ? ` [${r.grade}]` : "";
        const weap = r.kuroPlayerData?.weapon?.name ? ` (${r.kuroPlayerData.weapon.name})` : "";
        const hasLvl = Boolean(r.level && r.level > 1 && r.level !== profile?.unionLevel);
        const lvlStr = hasLvl ? `Lv.${r.level} ` : "";
        return `${name} —${kit}${role} — ${lvlStr}S${r.sequence}${grade}${weap}`;
      })
      .join("\n");

    accountTelemetryParts.push(
      `### Player's Account Roster (${ownedResonators.length} Resonators Synced) — name — element weapon role — progress:
${compactRoster || "No Resonators synced yet."}`
    );
    sources.push("Player Synced Roster Overview");
  }

  // 5. COMPOSE LEAN CONTEXT
  let contextText = "";

  if (retrievedChunks.length > 0 || accountTelemetryParts.length > 0) {
    contextText = `================================================================================
GROUNDED KNOWLEDGE & RELEVANT TACTICAL CONTEXT (RAG RETRIEVAL):
Knowledge source: private wuwa-knowledge bundle + TAG (SoraichCore/tag) fallback
character data. Treat "community_theorycraft" build chunks as opinion, "official"
chunks as game data, and "community_verified" TAG chunks as reference data for
not-owned Resonators (TAG has no skill-level recommendations).
================================================================================
${retrievedChunks.map((c) => c.content).join("\n\n")}

${accountTelemetryParts.join("\n\n")}
================================================================================`;
  }

  const tokensEstimate = Math.ceil(contextText.length / 4);

  return {
    contextText,
    sources: Array.from(new Set(sources)), // Dedup sources
    matchedEntities,
    tokensEstimate,
  };
}
