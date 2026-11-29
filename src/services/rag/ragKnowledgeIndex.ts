import { prydwenService } from "@/services/prydwenService";
import type { KnowledgeChunk } from "./types";

/**
 * The live banner schedule is not part of the knowledge base bundle — it is
 * community/Prydwen-tracked schedule data and stays local. All resonator,
 * weapon, Echo, Sonata, build and patch facts now come from the bundled
 * private wuwa-knowledge RAG export (see ./kbChunkAdapter).
 */
let cachedBannerChunk: KnowledgeChunk | null = null;

/**
 * Builds standard KnowledgeChunk for the live Banner schedule (Prydwen Version 3.8)
 */
export function buildBannerChunk(): KnowledgeChunk {
  if (cachedBannerChunk) {
    return cachedBannerChunk;
  }

  const banners = prydwenService.getBanners();
  const main = banners.mainBanner;
  const rerunDetails = banners.rerunBanners
    .map(
      (r) =>
        `- **Active Rerun 5★: ${r.name}** (${r.title} · 5★ ${r.element} ${r.weaponType})\n  * Signature Weapon: ${r.signatureWeapon.name} (5★ ${r.signatureWeapon.type})\n  * Pull Context: Specialized pick. Recommended if Rover needs a premier ${r.element} carry or sub-DPS.`
    )
    .join("\n");
  const fourStars = banners.fourStars.map((r) => `${r.name} (4★ ${r.element} ${r.weaponType})`).join(", ");

  const upcomingBannersList = (banners.upcomingBanners || [])
    .map(
      (u) =>
        `- **${u.name} (5★ Expected)** — Expected: ${u.expectedPatch} (${u.expectedStart})\n  * Artwork: ${u.image}\n  * Overview: ${u.description}\n  * Featured Rate Up: ${u.featuredRateUp}`
    )
    .join("\n");

  const dynamicCharacterNames = [
    main.name.toLowerCase(),
    ...banners.rerunBanners.map((r) => r.name.toLowerCase()),
    ...banners.fourStars.map((f) => f.name.toLowerCase()),
    ...(banners.upcomingBanners || []).map((u) => u.name.toLowerCase()),
    ...(banners.upcomingPreview?.characters || []).map((c) => c.toLowerCase()),
  ];

  const dynamicAliases = Array.from(
    new Set([
      ...dynamicCharacterNames,
      "banner",
      "banners",
      "gacha",
      "pull",
      "pulls",
      "rate up",
      "rateup",
      "rerun",
      "phase",
      "version",
      "patch",
      "leak",
      "leaks",
      "bocoran",
      "upcoming",
      "next banner",
      "future",
    ])
  );

  const provenanceHeader = `[banner:v${banners.version.replace('.', '-')}] Prydwen Version ${banners.version} Banner Schedule & Upcoming Leaks/Teasers | OFFICIAL & COMMUNITY TRACKED | status: verified | verified in v${banners.version}`;

  const content = `${provenanceHeader}
### Live Wuthering Waves Banner Schedule (Version ${banners.version} ${banners.phase})
- **Active Debut 5★ Resonator:** ${main.name} (${main.title} · 5★ ${main.element} ${main.weaponType})
  * Artwork: ${main.image || main.fallbackImage}
  * Signature Weapon: ${main.signatureWeapon.name} (5★ ${main.signatureWeapon.type})
  * Overview: ${main.briefDescription}
  * Pull Priority: SS-Tier (Top-priority universal Spectro hypercarry)
${rerunDetails}
- **Featured 4★ Rate-Up Resonators:** ${fourStars}
- **Active Period:** ${banners.startDate} to ${banners.endDate}
- **Notice:** ${banners.announcementNotice}

### Teased & Upcoming Banners (Tracked Expected Releases / Leaks from Prydwen)
- **Immediate Next Phase (v${banners.version} Phase 2):** ${banners.upcomingPreview?.description || "Upcoming phase announcements pending."}
- **Upcoming Expected 5★ Resonators (Patch 4.0+ Teased Lineup):**
${upcomingBannersList}
*(Note: Expected release dates and lineup are tracked by community/Prydwen and subject to official confirmation by Kuro Games).*`;

  cachedBannerChunk = {
    id: `banner:v${banners.version.replace('.', '-')}#main-0`,
    chunk_id: `banner:v${banners.version.replace('.', '-')}#main-0`,
    kind: "entity",
    type: "banner",
    title: `Version ${banners.version} Banner Schedule & Upcoming Leaks`,
    category: "banner-watch",
    entityName: "Banner Watch",
    fact_class: "official",
    record_status: "verified",
    last_verified_version: banners.version,
    aliases: dynamicAliases,
    source: `Prydwen & Kuro Version ${banners.version} Banner & Upcoming Tracking`,
    source_ids: [`src:prydwen-banner-v${banners.version.replace('.', '-')}`],
    content,
    tokensEstimate: Math.ceil(content.length / 4),
  };

  return cachedBannerChunk;
}
