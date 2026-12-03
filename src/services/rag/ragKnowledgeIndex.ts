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
  const activePhaseInfo = prydwenService.getActivePhaseData();
  const currentPhase = activePhaseInfo.currentPhase;
  const isPhase2Active = activePhaseInfo.isPhase2Active;

  const phase1 = prydwenService.getPhase1Data();
  const phase2 = prydwenService.getPhase2Data();

  const phase1RerunDetails = phase1.rerunBanners
    .map(
      (r) =>
        `- **Phase 1 Rerun 5★: ${r.name}** (${r.title} · 5★ ${r.element} ${r.weaponType})\n  * Artwork: ${r.image || r.fallbackImage}\n  * Signature Weapon: ${r.signatureWeapon.name} (5★ ${r.signatureWeapon.type})`
    )
    .join("\n");
  const phase1FourStars = phase1.fourStars.map((r) => `${r.name} (4★ ${r.element} ${r.weaponType})`).join(", ");

  const phase2RerunDetails = phase2
    ? phase2.rerunBanners
        .map(
          (r) =>
            `- **Phase 2 Rerun 5★: ${r.name}** (${r.title} · 5★ ${r.element} ${r.weaponType})\n  * Artwork: ${r.image || r.fallbackImage}\n  * Signature Weapon: ${r.signatureWeapon.name} (5★ ${r.signatureWeapon.type})`
        )
        .join("\n")
    : "";
  const phase2FourStars = phase2
    ? phase2.fourStars.map((r) => `${r.name} (4★ ${r.element} ${r.weaponType})`).join(", ")
    : "Danjin (4★ Havoc Sword), Baizhi (4★ Glacio Rectifier), Yuanwu (4★ Electro Gauntlets)";

  const upcomingBannersList = (banners.upcomingBanners || [])
    .map(
      (u) =>
        `- **${u.name} (5★ Expected)** — Expected: ${u.expectedPatch} (${u.expectedStart})\n  * Artwork: ${u.image}\n  * Overview: ${u.description}\n  * Featured Rate Up: ${u.featuredRateUp}`
    )
    .join("\n");

  const dynamicCharacterNames = [
    phase1.mainBanner.name.toLowerCase(),
    ...phase1.rerunBanners.map((r) => r.name.toLowerCase()),
    ...phase1.fourStars.map((f) => f.name.toLowerCase()),
    ...(phase2 ? [phase2.mainBanner.name.toLowerCase(), ...phase2.rerunBanners.map((r) => r.name.toLowerCase()), ...phase2.fourStars.map((f) => f.name.toLowerCase())] : []),
    ...(banners.upcomingBanners || []).map((u) => u.name.toLowerCase()),
    ...(banners.upcomingPreview?.characters || []).map((c) => c.toLowerCase()),
    "yangyang xuanling",
    "xuanling",
    "suisui",
    "hiyuki",
    "azure oath",
    "firstlight's herald",
    "frostburn",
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
      "starpath",
      "starpath reverb",
      "starpath reverb ii",
      "tideforge",
      "tideforge reverb",
      "tideforge reverb ii",
      "weapon banner",
      "weapon banners",
      "banner weapon",
      "banner senjata",
      "selective banner",
      "camellya",
      "roccia",
      "phoebe",
      "brant",
      "red spring",
      "tragicomedy",
      "luminous hymn",
      "unflickering valor",
      "solsworn ciphers",
      "emerald sentence",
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

  const provenanceHeader = `[banner:v${banners.version.replace('.', '-')}] Prydwen Version ${banners.version} Banner Schedule, Weapon Banners & Reverbs | OFFICIAL & COMMUNITY TRACKED | status: verified | verified in v${banners.version}`;

  const phaseSections = isPhase2Active
    ? `### Currently Active Character Convenes (Version ${currentPhase.version} ${currentPhase.phase}: ${currentPhase.startDate} to ${currentPhase.endDate} — LIVE NOW)
- **Active 5★ Resonator:** ${currentPhase.mainBanner.name} (${currentPhase.mainBanner.title} · 5★ ${currentPhase.mainBanner.element} ${currentPhase.mainBanner.weaponType})
  * Artwork: ${currentPhase.mainBanner.image || currentPhase.mainBanner.fallbackImage}
  * Signature Weapon: ${currentPhase.mainBanner.signatureWeapon.name} (5★ ${currentPhase.mainBanner.signatureWeapon.type})
  * Overview: ${currentPhase.mainBanner.briefDescription}
${phase2RerunDetails}
- **Featured 4★ Rate-Up Resonators:** ${phase2FourStars}
- **Active Period:** ${currentPhase.startDate} to ${currentPhase.endDate}
- **Notice:** ${currentPhase.announcementNotice}

### Previous Phase Convenes (Version ${phase1.version} ${phase1.phase} — Ended ${phase1.endDate})
- **Previous 5★ Resonators:** ${phase1.mainBanner.name} (Debut 5★ ${phase1.mainBanner.element} ${phase1.mainBanner.weaponType}, ${phase1.mainBanner.signatureWeapon.name}), ${phase1.rerunBanners.map((r) => r.name).join(", ")}
${phase1RerunDetails}
- **Previous 4★ Rate-Ups:** ${phase1FourStars}`
    : `### Currently Active Character Convenes (Version ${phase1.version} ${phase1.phase}: ${phase1.startDate} to ${phase1.endDate} — LIVE NOW)
- **Active Debut 5★ Resonator:** ${phase1.mainBanner.name} (${phase1.mainBanner.title} · 5★ ${phase1.mainBanner.element} ${phase1.mainBanner.weaponType})
  * Artwork: ${phase1.mainBanner.image || phase1.mainBanner.fallbackImage}
  * Signature Weapon: ${phase1.mainBanner.signatureWeapon.name} (5★ ${phase1.mainBanner.signatureWeapon.type})
  * Overview: ${phase1.mainBanner.briefDescription}
${phase1RerunDetails}
- **Featured 4★ Rate-Up Resonators:** ${phase1FourStars}
- **Active Period:** ${phase1.startDate} to ${phase1.endDate}
- **Notice:** ${phase1.announcementNotice}

### Next Character Banners (Version ${phase2?.version || "3.8"} ${phase2?.phase || "Phase 2"}: ${phase2?.startDate || "Dec 03"} – ${phase2?.endDate || "Dec 23, 2026"})
- **Phase 2 Featured 5★ Resonator:** ${phase2?.mainBanner.name || "Yangyang Xuanling"} (${phase2?.mainBanner.title || "Succor and Smite"} · 5★ ${phase2?.mainBanner.element || "Havoc"} ${phase2?.mainBanner.weaponType || "Sword"})
  * Artwork: ${phase2?.mainBanner.image || phase2?.mainBanner.fallbackImage}
  * Signature Weapon: ${phase2?.mainBanner.signatureWeapon.name || "Azure Oath"} (5★ ${phase2?.mainBanner.signatureWeapon.type || "Sword"})
  * Overview: ${phase2?.mainBanner.briefDescription || "Limited 5-star Havoc Sword Resonator specializing in Havoc DMG amplification."}
${phase2RerunDetails}
- **Phase 2 Featured 4★ Rate-Up Resonators:** ${phase2FourStars}
- **Phase 2 Active Period:** ${phase2?.startDate || "December 03, 2026"} to ${phase2?.endDate || "December 23, 2026"}
- **Phase 2 Notice:** ${banners.upcomingPreview?.description || phase2?.announcementNotice}`;

  const content = `${provenanceHeader}
${phaseSections}

### Weapon Convenes (Version ${banners.version} Phases 1 & 2)
- **Phase 1 Weapon Convene (${banners.startDate} – ${banners.endDate}):**
  * Featured 5★ Weapon: Lullaby (5★ Pistols, signature weapon for Lily)
  * Rerun 5★ Weapons: Solsworn Ciphers (5★ Gauntlets for Sigrika), Emerald Sentence (5★ Sword for Qiuyuan)
  * 4★ Rate-Up Weapons: Cadenza (Pistols), Celestial Spiral (Gauntlets), Comet Flare (Rectifier)
- **Phase 2 Weapon Convene (${phase2?.startDate || "Dec 03"} – ${phase2?.endDate || "Dec 23"}):**
  * Featured 5★ Weapon: Azure Oath (5★ Sword, signature weapon for Yangyang Xuanling)
  * Rerun 5★ Weapons: Firstlight's Herald (5★ Rectifier for Suisui), Frostburn (5★ Sword for Hiyuki)
  * 4★ Rate-Up Weapons: Commando of Conviction (Sword), Variation (Rectifier), Hollow Mirage (Gauntlets)

### Special Selective Convenes (Patch 3.8 Entirety: Nov 12 – Dec 23, 2026)
- **Starpath Reverb II (Selective 5★ Resonator):** Rover can select either Camellya (5★ Havoc Sword), Roccia (5★ Havoc Gauntlets), Phoebe (5★ Spectro Rectifier), or Brant (5★ Fusion Sword) as their rate-up and swap choice at any time.
- **The Tideforge Reverb II (Selective 5★ Weapon):** Rover can select either Red Spring (5★ Sword for Camellya), Tragicomedy (5★ Gauntlets for Roccia), Luminous Hymn (5★ Rectifier for Phoebe), or Unflickering Valor (5★ Sword for Brant) as their rate-up and swap choice at any time.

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
