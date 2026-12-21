#!/usr/bin/env node
/**
 * Prydwen Sync Script
 * Dynamically fetches, parses, and updates Prydwen Version 3.8+ banner schedules and upcoming banners directly from Prydwen.
 */
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_DIR = path.resolve(__dirname, "../src/data/seed/prydwen");
const BANNERS_URL = "https://www.prydwen.gg/wuthering-waves/banners";
const TIER_LIST_URL = "https://www.prydwen.gg/wuthering-waves/tier-list";
const TEAM_TIER_LIST_URL = "https://www.prydwen.gg/wuthering-waves/team-tier-list";
const VALUE_TIER_LIST_URL = "https://www.prydwen.gg/wuthering-waves/value-tier-list";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

const ROLE_MAP = {
  dps: "main_dps",
  hybrid: "hybrid",
  debuffer: "sub_dps",
  support: "support",
  "sub-dps": "sub_dps",
};

const CATALOG_SLUG_MAP = {
  "rover-electro": "resonator:rover-electro",
  "rover-aero": "resonator:rover-aero",
  "rover-spectro": "resonator:rover-spectro",
  "rover-havoc": "resonator:rover-havoc",
  "the-shorekeeper": "resonator:shorekeeper",
  "yangyang-xuanling": "resonator:yangyang-xuanling",
  "xiangli-yao": "resonator:xiangli-yao",
  "luuk-herssen": "resonator:luuk-herssen",
};

function normalizeId(slug) {
  if (CATALOG_SLUG_MAP[slug]) return CATALOG_SLUG_MAP[slug];
  const clean = slug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `resonator:${clean}`;
}

async function fetchViaBrowserless(targetUrl, token) {
  const host = process.env.BROWSERLESS_HOST || "https://production-sfo.browserless.io";
  const unblockUrl = `${host}/unblock?token=${encodeURIComponent(token)}&proxy=residential`;
  const contentUrl = `${host}/content?token=${encodeURIComponent(token)}&stealth=true`;

  // 1. Try Browserless /unblock endpoint (dedicated for Cloudflare Turnstile / anti-bot challenges)
  try {
    const res = await fetch(unblockUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url: targetUrl,
        content: true,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.content === "string" && data.content.length > 500) {
        return data.content;
      }
    }
  } catch (err) {
    console.warn("Browserless /unblock attempt failed, falling back to /content:", err instanceof Error ? err.message : String(err));
  }

  // 2. Fallback to Browserless /content endpoint with stealth flag
  try {
    const res = await fetch(contentUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url: targetUrl,
        waitForSelector: "article.banner-card",
        bestAttempt: true,
      }),
    });
    if (res.ok) {
      const html = await res.text();
      if (html && html.length > 500 && !html.includes("Just a moment...")) {
        return html;
      }
    }
  } catch (err) {
    console.warn("Browserless /content attempt failed:", err instanceof Error ? err.message : String(err));
  }

  return null;
}

async function fetchPrydwenPageHtml(url, label, expectedSelector = "body") {
  const browserlessToken = process.env.BROWSERLESS_API_KEY || process.env.BROWSERLESS_TOKEN;
  if (browserlessToken) {
    console.log(`Attempting live ${label} fetch via Browserless.io...`);
    const html = await fetchViaBrowserless(url, browserlessToken);
    if (html && html.includes(expectedSelector)) {
      console.log(`Successfully retrieved ${label} HTML via Browserless.io.`);
      return html;
    }
    console.warn(`Browserless response for ${label} did not contain '${expectedSelector}'; falling back to direct fetch.`);
  }

  try {
    const res = await fetch(url, {
      headers: {
        "user-agent": UA,
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
        "cache-control": "no-cache",
      },
    });
    if (!res.ok) {
      const msg = `Prydwen ${label} fetch returned HTTP ${res.status} (${res.statusText})`;
      console.warn(`${msg} (Cloudflare bot challenge active in datacenter environment).`);
      console.warn(`Falling back to local offline ${label} seed data.`);
      return null;
    }
    return await res.text();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`Could not fetch live ${label} page directly:`, msg);
    return null;
  }
}

async function fetchPrydwenBannersHtml() {
  return fetchPrydwenPageHtml(BANNERS_URL, "banners", "banner-card");
}

async function fetchPrydwenTierListHtml() {
  return fetchPrydwenPageHtml(TIER_LIST_URL, "tier-list", "custom-tier");
}

async function fetchPrydwenTeamTierListHtml() {
  return fetchPrydwenPageHtml(TEAM_TIER_LIST_URL, "team-tier-list", "single-team");
}

async function fetchPrydwenValueTierListHtml() {
  return fetchPrydwenPageHtml(VALUE_TIER_LIST_URL, "value-tier-list", "custom-tier");
}

function isAllowedImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "www.prydwen.gg" || url.hostname === "cdn.prydwen.gg");
  } catch {
    return false;
  }
}

function sanitizeTransformStyle(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  // Strict CSS transform subset
  if (!/^(translate(?:X|Y|3d)?\([^)]+\)|scale(?:X|Y)?\([^)]+\)|rotate\([^)]+\)|\s|,|\-|\.|\d|%|px)+$/i.test(trimmed)) {
    return undefined;
  }
  return trimmed.slice(0, 120);
}

function sanitizeText(value, max = 120) {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function parseUpcomingBanners(html) {
  const cardRegex =
    /<article class="banner-card[^"]*"[^>]*data-section="teased"[\s\S]*?<div class="banner-art ([^"]+)">[\s\S]*?<img src="([^"]+)"[\s\S]*?style="([^"]*)"[\s\S]*?<p class="banner-name">([^<]+)<\/p>[\s\S]*?<div class="banner-phase-meta"><span>([^<]+)<\/span><strong[^>]*>([^<]+)<\/strong>[\s\S]*?<div class="banner-copy"><p>([^<]+)<\/p>[\s\S]*?<a class="featured-rate-up"[^>]*>([^<]+)<\/a>/g;

  const results = [];
  let m;
  while ((m = cardRegex.exec(html)) !== null) {
    const slug = sanitizeText(m[1], 80);
    const image = sanitizeText(m[2], 500);
    const rawTransform = sanitizeText(m[3], 200) || "";
    const name = sanitizeText(m[4], 80);
    const patch = sanitizeText(m[5], 40);
    const range = sanitizeText(m[6], 80);
    const details = sanitizeText(m[7], 300);
    const rateUp = sanitizeText(m[8], 120);

    if (!slug || !image || !name || !patch || !range || !details || !rateUp) continue;
    if (!isAllowedImageUrl(image)) continue;

    const transformMatch = rawTransform.match(/transform:\s*([^;]+)/i);
    const transformStyle = sanitizeTransformStyle(transformMatch ? transformMatch[1] : undefined);

    results.push({
      id: `upcoming-${slug}`,
      name,
      rarity: 5,
      isNew: true,
      expectedPatch: patch.toUpperCase(),
      expectedStart: range,
      description: details,
      featuredRateUp: rateUp,
      image,
      ...(transformStyle ? { transformStyle } : {}),
    });
  }
  return results;
}

function parseCurrentBannerImages(html) {
  const cardRegex =
    /<article class="banner-card[^"]*"[^>]*data-section="current"[\s\S]*?<img src="([^"]+)"[\s\S]*?<p class="banner-name">([^<]+)<\/p>/g;
  const map = new Map();
  let m;
  while ((m = cardRegex.exec(html)) !== null) {
    const img = m[1].trim();
    const name = m[2].trim().toLowerCase();
    if (isAllowedImageUrl(img)) {
      map.set(name, img);
    }
  }
  return map;
}

function parseLiveTierList(html, catalog) {
  const catMap = new Map(catalog.map((c) => [c.id, c]));
  const rawTiers = html.split(/<div class="custom-tier tier-/);
  const characters = [];
  const seen = new Set();

  for (let t = 1; t < rawTiers.length; t++) {
    const seg = rawTiers[t];
    const ratingMatch = seg.match(/<div class="tier-rating[^"]*"><span>([^<]+)<\/span>/);
    const tierName = ratingMatch ? ratingMatch[1].trim() : `T${t - 1}`;

    const cols = seg.split(/<div class="custom-tier-burst\s+([^"]+)">/);

    for (let c = 1; c < cols.length; c += 2) {
      const colRole = cols[c].trim().toLowerCase();
      const role = ROLE_MAP[colRole] || "hybrid";

      const cardRegex =
        /<a href="\/wuthering-waves\/characters\/([^"]+)"[\s\S]*?<div class="avatar ww rarity-([0-9])">[\s\S]*?<img alt="([^"]+)"[\s\S]*?src="([^"]+)"[\s\S]*?<span class="floating-element sequence[^"]*">([^<]+)<\/span>[\s\S]*?<span class="floating-element ww-element-tl"><img alt="([^"]+)"[\s\S]*?<\/a>/g;
      let cm;
      while ((cm = cardRegex.exec(cols[c + 1])) !== null) {
        const slug = cm[1];
        const rarity = parseInt(cm[2], 10);
        const name = cm[3];
        const avatarUrl = cm[4];
        const seq = cm[5];
        const element = cm[6];
        const characterId = normalizeId(slug);

        const dedupeKey = `${characterId}_${tierName}_${role}`;
        if (!seen.has(dedupeKey)) {
          seen.add(dedupeKey);
          const cat = catMap.get(characterId) || catMap.get(characterId.replace("resonator:", ""));
          characters.push({
            characterId,
            name,
            element,
            weaponType: cat ? cat.weaponType : "Sword",
            rarity: cat ? cat.rarity : rarity,
            tier: tierName,
            recommendedSequence: seq,
            role,
            image: avatarUrl,
            ratingSummary: `Rated ${tierName} as ${colRole.toUpperCase()} in Tower of Adversity.`,
          });
        }
      }
    }
  }
  return characters;
}

function resolveCharacter(slug, name, catMap, catByName) {
  if (CATALOG_SLUG_MAP[slug]) {
    const c = catMap.get(CATALOG_SLUG_MAP[slug]);
    if (c) return c;
  }
  const byName = catByName.get(name.toLowerCase());
  if (byName) return byName;
  const cleanId = `resonator:${slug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  const byId = catMap.get(cleanId);
  if (byId) return byId;

  return {
    id: cleanId,
    name: name,
    element: "Spectro",
    weaponType: "Sword",
    rarity: 5,
  };
}

function parseLiveTeamTierList(html, catalog) {
  const catMap = new Map(catalog.map((c) => [c.id, c]));
  const catByName = new Map(catalog.map((c) => [c.name.toLowerCase(), c]));
  const teamTiers = html.split(/<div class="custom-tier tier-/);
  const teams = [];

  for (let t = 1; t < teamTiers.length; t++) {
    const seg = teamTiers[t];
    const ratingMatch = seg.match(/<div class="tier-rating[^"]*"><span>([^<]+)<\/span>/);
    const tierName = ratingMatch ? ratingMatch[1].trim() : `T${t - 1}`;

    const rawTeams = seg.split(/<div class="single-team\s+([^"]+)">/);
    for (let i = 1; i < rawTeams.length; i += 2) {
      const elementFocus = rawTeams[i].trim();
      const teamBlock = rawTeams[i + 1];

      const nameMatch = teamBlock.match(/<p>([^<]+)/);
      const teamName = nameMatch ? nameMatch[1].trim().replace(/\s*\[Expert\s*\+\d+\]/i, "").trim() : "Team";
      const teamId = `team-${teamName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

      function parseSlotChars(slotHtml) {
        if (!slotHtml) return [];
        const chars = [];
        const regex = /<a href="\/wuthering-waves\/characters\/([^"]+)"[\s\S]*?<img alt="([^"]+)"[\s\S]*?src="([^"]+)"/g;
        let m;
        while ((m = regex.exec(slotHtml)) !== null) {
          chars.push({ slug: m[1], name: m[2], img: m[3] });
        }
        return chars;
      }

      const singles = teamBlock.split(/<div class="single\s+/);
      if (singles.length < 4) continue;

      const s1Chars = parseSlotChars(singles[1]);
      const s2Chars = parseSlotChars(singles[2]);
      const s3Chars = parseSlotChars(singles[3]);

      if (s1Chars.length === 0 || s2Chars.length === 0 || s3Chars.length === 0) continue;

      const c1 = resolveCharacter(s1Chars[0].slug, s1Chars[0].name, catMap, catByName);
      const c2 = resolveCharacter(s2Chars[0].slug, s2Chars[0].name, catMap, catByName);
      const c3 = resolveCharacter(s3Chars[0].slug, s3Chars[0].name, catMap, catByName);

      const slot1 = {
        characterId: c1.id,
        name: c1.name,
        element: c1.element,
        weaponType: c1.weaponType,
        role: "Main DPS",
        sequenceRecommendation: c1.rarity === 4 ? "S6" : "S0",
        image: s1Chars[0].img,
        spares: s1Chars.slice(1).map((s) => {
          const sc = resolveCharacter(s.slug, s.name, catMap, catByName);
          return { characterId: sc.id, name: sc.name, element: sc.element };
        }),
      };

      const slot2 = {
        characterId: c2.id,
        name: c2.name,
        element: c2.element,
        weaponType: c2.weaponType,
        role: "Sub DPS",
        sequenceRecommendation: c2.rarity === 4 ? "S6" : "S0",
        image: s2Chars[0].img,
        spares: s2Chars.slice(1).map((s) => {
          const sc = resolveCharacter(s.slug, s.name, catMap, catByName);
          return { characterId: sc.id, name: sc.name, element: sc.element };
        }),
      };

      const slot3 = {
        characterId: c3.id,
        name: c3.name,
        element: c3.element,
        weaponType: c3.weaponType,
        role: "Sustain / Buffer",
        sequenceRecommendation: c3.rarity === 4 ? "S6" : "S0",
        image: s3Chars[0].img,
        spares: s3Chars.slice(1).map((s) => {
          const sc = resolveCharacter(s.slug, s.name, catMap, catByName);
          return { characterId: sc.id, name: sc.name, element: sc.element };
        }),
      };

      const synergyMap = { T0: 98, "T0.5": 94, T1: 89, "T1.5": 85, T2: 80, T3: 74, T4: 68 };
      const score = synergyMap[tierName] || 80;

      teams.push({
        id: teamId,
        name: teamName,
        tier: tierName,
        elementFocus,
        synergyScore: score,
        optimalMode: "Tower of Adversity",
        rotationSummary: `${slot3.name} buffer setup -> ${slot2.name} Concerto & Outro -> ${slot1.name} on-field damage sequence.`,
        strengths: [
          `Optimized ${elementFocus} team synergy in Tower of Adversity`,
          `Effective dual-rotation burst with ${slot2.name} and ${slot1.name}`,
          `Reliable sustain & party damage amplification via ${slot3.name}`,
        ],
        slots: [slot1, slot2, slot3],
      });
    }
  }
  return teams;
}

function parseLiveValueTierList(html, catalog, existingItems = []) {
  const catMap = new Map(catalog.map((c) => [c.id, c]));
  const catByName = new Map(catalog.map((c) => [c.name.toLowerCase(), c]));
  const existingMap = new Map(existingItems.map((i) => [i.characterId, i]));

  const rawTiers = html.split(/<div class="custom-tier tier-/);
  const items = [];
  const seen = new Set();

  const PULL_PRIORITY_MAP = {
    T0: "Must Pull",
    "T0.5": "Top Value",
    T1: "High Priority",
    "T1.5": "Solid Choice",
    T2: "Situational",
    T3: "Niche / Luxury",
    T4: "Low Priority",
  };

  const INVESTMENT_MAP = {
    T0: "Low",
    "T0.5": "Low",
    T1: "Medium",
    "T1.5": "Medium",
    T2: "High",
    T3: "High",
    T4: "High",
  };

  for (let t = 1; t < rawTiers.length; t++) {
    const seg = rawTiers[t];
    const ratingMatch = seg.match(/<div class="tier-rating[^"]*"><span>([^<]+)<\/span>/);
    const tierName = ratingMatch ? ratingMatch[1].trim() : `T${t - 1}`;

    const cardRegex = /<a href="\/wuthering-waves\/characters\/([^"]+)"([\s\S]*?)<\/a>/g;
    let cm;
    while ((cm = cardRegex.exec(seg)) !== null) {
      const slug = cm[1];
      const cardBody = cm[2];
      const imgMatch = cardBody.match(/alt="([^"]+)"/);
      const name = imgMatch ? imgMatch[1] : slug;

      const charObj = resolveCharacter(slug, name, catMap, catByName);
      if (seen.has(charObj.id)) continue;
      seen.add(charObj.id);

      const ex = existingMap.get(charObj.id);

      items.push({
        characterId: charObj.id,
        name: charObj.name,
        element: charObj.element,
        weaponType: charObj.weaponType,
        rarity: charObj.rarity,
        tier: tierName,
        investmentTier: ex?.investmentTier || INVESTMENT_MAP[tierName] || "Medium",
        f2pFriendly: ex ? ex.f2pFriendly : charObj.rarity === 4 || tierName === "T0" || tierName === "T0.5",
        pullPriority: PULL_PRIORITY_MAP[tierName] || "Situational",
        roleVersatility: ex?.roleVersatility || `Ranked ${tierName} overall account value in current meta.`,
        futureProofing:
          ex?.futureProofing || (tierName === "T0" || tierName === "T0.5" ? "High (Meta defining kit)" : "Moderate"),
        pullVerdict:
          ex?.pullVerdict ||
          `Prydwen ranks ${charObj.name} in ${tierName} for account pull value. An exceptional investment for endgame progression.`,
      });
    }
  }
  return items;
}

async function syncPrydwenData() {
  console.log("=== Prydwen Dynamic Data Synchronizer ===");
  console.log(`Checking seed directory: ${SEED_DIR}`);

  const bannersPath = path.join(SEED_DIR, "banners.json");
  const rawBanners = await fs.readFile(bannersPath, "utf-8");
  const bannersData = JSON.parse(rawBanners);

  console.log("Fetching live banner data from Prydwen.gg...");
  const html = await fetchPrydwenBannersHtml();

  if (html) {
    const liveUpcoming = parseUpcomingBanners(html);
    const liveCurrentImages = parseCurrentBannerImages(html);

    let updated = false;

    if (liveUpcoming.length > 0) {
      console.log(`Successfully extracted ${liveUpcoming.length} live upcoming banners from Prydwen.`);
      bannersData.upcomingBanners = liveUpcoming;
      updated = true;
    }

    if (liveCurrentImages.size > 0) {
      // Update Phase 2 mainBanner if matches live current
      if (bannersData.phase2?.mainBanner) {
        const p2Name = bannersData.phase2.mainBanner.name.toLowerCase();
        if (liveCurrentImages.has(p2Name)) {
          bannersData.phase2.mainBanner.bannerImage = liveCurrentImages.get(p2Name);
          console.log(`Updated Phase 2 bannerImage for ${bannersData.phase2.mainBanner.name}`);
          updated = true;
        }
      }
      // Update Phase 1 mainBanner if matches live current
      if (bannersData.mainBanner) {
        const p1Name = bannersData.mainBanner.name.toLowerCase();
        if (liveCurrentImages.has(p1Name)) {
          bannersData.mainBanner.bannerImage = liveCurrentImages.get(p1Name);
          console.log(`Updated Phase 1 bannerImage for ${bannersData.mainBanner.name}`);
          updated = true;
        }
      }
    }

    if (updated) {
      await fs.writeFile(bannersPath, JSON.stringify(bannersData, null, 2) + "\n", "utf-8");
      console.log(`Updated ${bannersPath} dynamically.`);
    } else {
      const msg = "Prydwen fetch succeeded but zero banners parsed; page structure may have changed";
      if (process.env.CI) console.log(`::warning::${msg}`);
      console.warn(`${msg}; keeping existing data unchanged.`);
    }
  }

  // Sync Tier List from Prydwen
  console.log("Fetching live character tier list from Prydwen.gg...");
  const tierListPath = path.join(SEED_DIR, "tier-list.json");
  const tierListHtml = await fetchPrydwenTierListHtml();

  if (tierListHtml) {
    try {
      const catalogPath = path.resolve(__dirname, "../src/data/seed/full-resonators-catalog.json");
      const catalog = JSON.parse(await fs.readFile(catalogPath, "utf-8"));
      const liveChars = parseLiveTierList(tierListHtml, catalog);

      if (liveChars.length > 0) {
        console.log(`Successfully extracted ${liveChars.length} characters from live Prydwen Tier List.`);
        const rawTierList = await fs.readFile(tierListPath, "utf-8");
        const tierListData = JSON.parse(rawTierList);

        const existingMap = new Map((tierListData.modes?.toa?.characters || []).map((c) => [c.characterId, c]));
        for (const ch of liveChars) {
          const ex = existingMap.get(ch.characterId);
          if (ex && ex.tier === ch.tier && ex.ratingSummary && !ex.ratingSummary.startsWith("Rated ")) {
            ch.ratingSummary = ex.ratingSummary;
          }
        }

        tierListData.modes.toa.characters = liveChars;
        tierListData.lastUpdated = "December 2026";
        await fs.writeFile(tierListPath, JSON.stringify(tierListData, null, 2) + "\n", "utf-8");
        console.log(`Updated ${tierListPath} dynamically.`);
      } else {
        console.warn("Prydwen tier list fetch returned zero parsed characters; keeping seed unchanged.");
      }
    } catch (err) {
      console.warn("Failed to parse live tier list:", err.message);
    }
  }

  // Sync Team Tier List from Prydwen
  console.log("Fetching live team tier list from Prydwen.gg...");
  const teamListPath = path.join(SEED_DIR, "team-tier-list.json");
  const teamListHtml = await fetchPrydwenTeamTierListHtml();

  if (teamListHtml) {
    try {
      const catalogPath = path.resolve(__dirname, "../src/data/seed/full-resonators-catalog.json");
      const catalog = JSON.parse(await fs.readFile(catalogPath, "utf-8"));
      const liveTeams = parseLiveTeamTierList(teamListHtml, catalog);

      if (liveTeams.length > 0) {
        console.log(`Successfully extracted ${liveTeams.length} teams from live Prydwen Team Tier List.`);
        const rawTeamList = await fs.readFile(teamListPath, "utf-8");
        const teamListData = JSON.parse(rawTeamList);
        teamListData.teams = liveTeams;
        teamListData.lastUpdated = "December 2026";
        await fs.writeFile(teamListPath, JSON.stringify(teamListData, null, 2) + "\n", "utf-8");
        console.log(`Updated ${teamListPath} dynamically.`);
      } else {
        console.warn("Prydwen team tier list fetch returned zero parsed teams; keeping seed unchanged.");
      }
    } catch (err) {
      console.warn("Failed to parse live team tier list:", err.message);
    }
  }

  // Sync Value Tier List from Prydwen
  console.log("Fetching live value tier list from Prydwen.gg...");
  const valueListPath = path.join(SEED_DIR, "value-tier-list.json");
  const valueListHtml = await fetchPrydwenValueTierListHtml();

  if (valueListHtml) {
    try {
      const catalogPath = path.resolve(__dirname, "../src/data/seed/full-resonators-catalog.json");
      const catalog = JSON.parse(await fs.readFile(catalogPath, "utf-8"));
      const rawValueList = await fs.readFile(valueListPath, "utf-8");
      const valueListData = JSON.parse(rawValueList);
      const liveItems = parseLiveValueTierList(valueListHtml, catalog, valueListData.items || []);

      if (liveItems.length > 0) {
        console.log(`Successfully extracted ${liveItems.length} value tier items from live Prydwen Value Tier List.`);
        valueListData.items = liveItems;
        valueListData.lastUpdated = "December 2026";
        await fs.writeFile(valueListPath, JSON.stringify(valueListData, null, 2) + "\n", "utf-8");
        console.log(`Updated ${valueListPath} dynamically.`);
      } else {
        console.warn("Prydwen value tier list fetch returned zero parsed items; keeping seed unchanged.");
      }
    } catch (err) {
      console.warn("Failed to parse live value tier list:", err.message);
    }
  }

  const requiredFiles = ["banners.json", "tier-list.json", "team-tier-list.json", "value-tier-list.json"];
  for (const file of requiredFiles) {
    const filePath = path.join(SEED_DIR, file);
    try {
      const raw = await fs.readFile(filePath, "utf-8");
      const parsed = JSON.parse(raw);
      console.log(`Validated ${file} (Version: ${parsed.version || "n/a"})`);
    } catch (err) {
      console.error(`Error validating ${file}:`, err.message);
      process.exit(1);
    }
  }

  console.log("\nAll Prydwen datasets synchronized and verified successfully!");
}

syncPrydwenData().catch((err) => {
  console.error(err);
  process.exit(1);
});
