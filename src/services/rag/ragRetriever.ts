import type { ResonatorInstance, CharacterCatalogItem, UserProfile } from "@/domain/types";
import { getKBChunks } from "./kbChunkAdapter";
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
 * Knowledge entities come from the bundled private wuwa-knowledge RAG export;
 * the live banner schedule and account telemetry stay local. Only chunks whose
 * aliases appear in the query are pulled, keeping token consumption low.
 */
export function retrieveKnowledgeContext(
  query: string,
  options: {
    profile?: UserProfile;
    resonators?: ResonatorInstance[];
    catalog?: CharacterCatalogItem[];
  }
): RetrievalResult {
  const { resonators = [], catalog = [] } = options;
  const normQuery = normalizeQuery(query);
  const kbChunks = getKBChunks();
  const bannerChunk = buildBannerChunk();

  const retrievedChunks: KnowledgeChunk[] = [];
  const sources: string[] = [];
  const matchedEntities: string[] = [];

  const catalogMap = new Map(catalog.map((c) => [c.id, c]));

  // 1. MATCH KNOWLEDGE-BASE ENTITIES (resonators builds, weapons, echoes, sets, patches)
  for (const chunk of kbChunks) {
    const isMatched = chunk.aliases.some((alias) => {
      // Word boundaries prevent substrings like "in" matching inside words.
      const regex = new RegExp(`(^|\\s)${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`, "i");
      return regex.test(normQuery);
    });

    if (isMatched) {
      retrievedChunks.push(chunk);
      sources.push(chunk.source);

      // Only resonators feed account telemetry. KB character chunks are split
      // into several sub-chunks, so dedupe the display/telemetry name.
      if (chunk.type === "character" && !matchedEntities.includes(chunk.entityName)) {
        matchedEntities.push(chunk.entityName);
      }
    }
  }

  // 2. MATCH BANNER / GACHA / LEAKS / UPCOMING ENTITIES
  const isBannerQuery =
    bannerChunk.aliases.some((alias) => {
      const regex = new RegExp(`(^|\\s)${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`, "i");
      return regex.test(normQuery);
    }) || /leak|bocoran|upcoming|selanjutnya|depan|nanti|future|next banner/i.test(normQuery);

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

        accountTelemetryParts.push(
          `[account:resonator:${name.toLowerCase().replace(/[^a-z0-9]/g, "-")}] ${name} | IN-GAME SYNCED (OWNED) | status: verified
### Rover's Account Status: ${name} (OWNED)
- Acquisition: ACQUIRED / OWNED
- Progression: Level ${foundResonator.level} · Sequence S${foundResonator.sequence} · Status: ${foundResonator.buildStatus}${grade}${playerWeap}${echoCost}
- Active Combat Stats: ${statsSummary || "Standard progression"}`
        );
        sources.push(`Player Synced Data: ${name} (Lv. ${foundResonator.level})`);
      } else {
        accountTelemetryParts.push(
          `[account:resonator:${entityName.toLowerCase().replace(/[^a-z0-9]/g, "-")}] ${entityName} | NOT OWNED | status: unacquired
### Rover's Account Status: ${entityName} (NOT ACQUIRED)
- Acquisition: NOT OWNED (Rover has not pulled or unlocked this Resonator yet)
- Guidance: Rover does not currently own ${entityName}. Answer all questions regarding ${entityName}'s kit, recommended weapons, Echo sets, 43311 stats, and combat value using the grounded knowledge chunks above. Respect each chunk's fact_class and record_status: "official" facts are game data, "community_theorycraft" build advice is opinion. If Rover asks whether to pull or prepare for them, provide strategic pulling and team synergy advice based on Rover's other owned Resonators.`
        );
        sources.push(`Roster Status: ${entityName} (Not Owned)`);
      }
    }
  }

  // 4. ROSTER OVERVIEW (Only if asking about full account, roster, or multiple team planning)
  const isRosterQuery =
    /roster|account|akun|karakter gw|my resonators|semua karakter|list|team|tim/i.test(normQuery);

  if (isRosterQuery && matchedEntities.length === 0) {
    const ownedResonators = resonators.filter((r) => r.owned);
    const compactRoster = ownedResonators
      .map((r) => {
        const cat = catalogMap.get(r.characterId);
        const name = cat?.name || r.characterId;
        const grade = r.grade ? ` [${r.grade}]` : "";
        const weap = r.kuroPlayerData?.weapon?.name ? ` (${r.kuroPlayerData.weapon.name})` : "";
        return `${name} (Lv.${r.level} S${r.sequence}${grade}${weap})`;
      })
      .join(", ");

    accountTelemetryParts.push(
      `### Player's Account Roster (${ownedResonators.length} Resonators Synced):
${compactRoster || "No Resonators synced yet."}`
    );
    sources.push("Player Synced Roster Overview");
  }

  // 5. COMPOSE LEAN CONTEXT
  let contextText = "";

  if (retrievedChunks.length > 0 || accountTelemetryParts.length > 0) {
    contextText = `================================================================================
GROUNDED KNOWLEDGE & RELEVANT TACTICAL CONTEXT (RAG RETRIEVAL):
Knowledge source: private wuwa-knowledge bundle. Treat "community_theorycraft"
build chunks as opinion and "official" chunks as game data.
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
