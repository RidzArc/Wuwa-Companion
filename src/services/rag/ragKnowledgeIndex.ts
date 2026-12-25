import { prydwenService } from "@/services/prydwenService";
import type { KnowledgeChunk } from "./types";
import type { PrydwenPhaseData, PrydwenPhaseWeaponBanners } from "@/domain/prydwen";

/**
 * The live banner schedule is not part of the knowledge base bundle — it is
 * community/Prydwen-tracked schedule data and stays local. All resonator,
 * weapon, Echo, Sonata, build and patch facts now come from the bundled
 * private wuwa-knowledge RAG export (see ./kbChunkAdapter).
 */
let cachedBannerChunk: KnowledgeChunk | null = null;
let cachedBannerKey = "";

function formatWeaponPhase(label: string, phase: PrydwenPhaseData | undefined, wp: PrydwenPhaseWeaponBanners | undefined): string {
  if (!phase || !wp) return `- **${label}:** Weapon convene details pending.`;
  const reruns = wp.rerunWeapons
    .map((w) => `${w.name} (5★ ${w.type}${w.featuredForResonator ? ` for ${w.featuredForResonator}` : ""})`)
    .join(", ");
  const fourStars = wp.fourStars.map((w) => `${w.name} (${w.type})`).join(", ");
  return `- **${label} (${phase.startDate} – ${phase.endDate}):**
  * Featured 5★ Weapon: ${wp.featuredWeapon.name} (5★ ${wp.featuredWeapon.type}${wp.featuredWeapon.featuredForResonator ? `, signature weapon for ${wp.featuredWeapon.featuredForResonator}` : ""})
  * Rerun 5★ Weapons: ${reruns || "None"}
  * 4★ Rate-Up Weapons: ${fourStars || "None"}`;
}

function formatPhaseSection(phase: PrydwenPhaseData | undefined, heading: string): string {
  if (!phase) return "";
  const reruns = phase.rerunBanners
    .map(
      (r) =>
        `- **Rerun 5★: ${r.name}** (${r.title} · 5★ ${r.element} ${r.weaponType})\n  * Artwork: ${r.image || r.fallbackImage}\n  * Signature Weapon: ${r.signatureWeapon.name} (5★ ${r.signatureWeapon.type})`
    )
    .join("\n");
  const fourStars = phase.fourStars.map((r) => `${r.name} (4★ ${r.element} ${r.weaponType})`).join(", ");
  return `### ${heading} (Version ${phase.version} ${phase.phase}: ${phase.startDate} – ${phase.endDate})
- **Featured 5★ Resonator:** ${phase.mainBanner.name} (${phase.mainBanner.title} · 5★ ${phase.mainBanner.element} ${phase.mainBanner.weaponType})
  * Artwork: ${phase.mainBanner.image || phase.mainBanner.fallbackImage}
  * Signature Weapon: ${phase.mainBanner.signatureWeapon.name} (5★ ${phase.mainBanner.signatureWeapon.type})
  * Overview: ${phase.mainBanner.briefDescription || "Official Prydwen banner listing."}
${reruns}
- **Featured 4★ Rate-Up Resonators:** ${fourStars || "None"}
- **Notice:** ${phase.announcementNotice}`;
}

/**
 * Builds standard KnowledgeChunk for the live Banner schedule (derived from Prydwen seed/service).
 */
export function buildBannerChunk(): KnowledgeChunk {
  const banners = prydwenService.getBanners();
  const activePhaseInfo = prydwenService.getActivePhaseData();
  const currentPhase = activePhaseInfo.currentPhase;
  const isPhase2Active = activePhaseInfo.isPhase2Active;

  const phase1 = prydwenService.getPhase1Data();
  const phase2 = prydwenService.getPhase2Data();
  const cacheKey = `${banners.version}|${phase1.mainBanner.name}|${phase2?.mainBanner.name || ""}|${isPhase2Active}|${Boolean(banners.starpathReverb || banners.tideforgeReverb)}`;
  if (cachedBannerChunk && cachedBannerKey === cacheKey) {
    return cachedBannerChunk;
  }

  const upcomingBannersList = (banners.upcomingBanners || [])
    .map(
      (u) =>
        `- **${u.name} (5★ Expected)** — Expected: ${u.expectedPatch} (${u.expectedStart})\n  * Artwork: ${u.image}\n  * Overview: ${u.description}\n  * Featured Rate Up: ${u.featuredRateUp}`
    )
    .join("\n");

  const dynamicCharacterNames = [
    ...[phase1, phase2].filter(Boolean).flatMap((p) => [
      (p as PrydwenPhaseData).mainBanner.name.toLowerCase(),
      ...(p as PrydwenPhaseData).rerunBanners.map((r) => r.name.toLowerCase()),
      ...(p as PrydwenPhaseData).fourStars.map((f) => f.name.toLowerCase()),
    ]),
    ...(banners.upcomingBanners || []).map((u) => u.name.toLowerCase()),
    ...(banners.starpathReverb?.items || []).map((i) => i.name.toLowerCase()),
    ...(banners.tideforgeReverb?.items || []).map((i) => i.name.toLowerCase()),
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
      "phase 1",
      "phase 2",
      "phase ii",
      "second banner",
      "banner kedua",
      ...(banners.starpathReverb || banners.tideforgeReverb
        ? ["selective banner", "selective convene", "starpath", "tideforge"]
        : []),
      "weapon banner",
      "weapon banners",
      "banner weapon",
      "banner senjata",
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

  const provenanceHeader = `[banner:v${banners.version.replace(".", "-")}] Prydwen Version ${banners.version} Banner Schedule & Weapon Convenes | OFFICIAL & COMMUNITY TRACKED | status: verified | verified in v${banners.version}`;

  const activeHeading = "Currently Active Character Convenes";
  const otherPhase = isPhase2Active ? phase1 : phase2;
  const otherHeading = isPhase2Active
    ? `Previous Phase Convenes`
    : `Next Character Banners`;

  const phaseSections = `${formatPhaseSection(currentPhase, activeHeading)}

${otherPhase ? formatPhaseSection(otherPhase, otherHeading) : ""}`.trim();

  const reverbs = [banners.starpathReverb, banners.tideforgeReverb].filter(Boolean);
  const reverbSection = reverbs.length
    ? `\n### Special Selective Convenes (Version ${banners.version})\n${reverbs
        .map((r) => {
          const b = r as NonNullable<typeof r>;
          const items = b.items
            .map((i) => `${i.name}${"signatureWeaponName" in i && i.signatureWeaponName ? ` (signature: ${i.signatureWeaponName})` : ""}`)
            .join(", ");
          return `- **${b.name} (${b.title}):** ${b.duration}\n  * Selectable: ${items}\n  * ${b.description}`;
        })
        .join("\n")}`
    : "";

  const content = `${provenanceHeader}
${phaseSections}

### Weapon Convenes (Version ${banners.version} Phases 1 & 2)
${formatWeaponPhase(`Phase 1 Weapon Convene`, phase1, phase1.weaponBanners)}
${formatWeaponPhase(`Phase 2 Weapon Convene`, phase2, phase2?.weaponBanners)}${reverbSection}

### Teased & Upcoming Banners (Tracked Expected Releases / Leaks from Prydwen)
${upcomingBannersList || "- No teased upcoming banners announced yet."}
*(Note: Expected release dates and lineup are tracked by community/Prydwen and subject to official confirmation by Kuro Games).*`;

  cachedBannerKey = cacheKey;
  cachedBannerChunk = {
    id: `banner:v${banners.version.replace(".", "-")}#main-0`,
    chunk_id: `banner:v${banners.version.replace(".", "-")}#main-0`,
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
    source_ids: [`src:prydwen-banner-v${banners.version.replace(".", "-")}`],
    content,
    tokensEstimate: Math.ceil(content.length / 4),
  };

  return cachedBannerChunk;
}
