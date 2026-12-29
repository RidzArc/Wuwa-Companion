#!/usr/bin/env node
/**
 * Prydwen Sync Script
 * Dynamically fetches, parses, and updates Prydwen live banner schedules and upcoming banners directly from Prydwen.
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
    let transformStyle = sanitizeTransformStyle(transformMatch ? transformMatch[1] : undefined);
    // If the transform is just a raw scale(...) without translate (like Prydwen's broken scale(3.22) on full banners), omit it so full banners don't get cropped
    if (transformStyle && !transformStyle.includes("translate")) {
      transformStyle = undefined;
    }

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
  // Legacy helper kept for compatibility; main rollover uses parseBannerPhaseBlocks.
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

function decodeHtmlEntities(str) {
  if (!str) return str;
  return str
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function slugifyName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeWeaponId(name) {
  return `weapon:${slugifyName(name)}`;
}

function parsePhaseSummary(html, blockName) {
  // blockName: current-character | current-weapon | upcoming-character | upcoming-weapon (aka next)
  const re = new RegExp(
    `data-banner-block="${blockName}"[\\s\\S]*?<div class="phase-summary">[\\s\\S]*?<h3>([^<]+)<\\/h3>[\\s\\S]*?<strong[^>]*data-range-na="([^"]+)"[^>]*data-range-eu="([^"]+)"[^>]*data-range-asia="([^"]+)"[^>]*>([^<]+)<\\/strong>`,
    "i"
  );
  const m = html.match(re);
  if (!m) return null;
  const label = sanitizeText(decodeHtmlEntities(m[1]), 60); // e.g. "Patch 4.0 Phase 1"
  const rangeNa = sanitizeText(decodeHtmlEntities(m[2]), 60);
  const rangeEu = sanitizeText(decodeHtmlEntities(m[3]), 60);
  const rangeAsia = sanitizeText(decodeHtmlEntities(m[4]), 60);
  const rangeDisplay = sanitizeText(decodeHtmlEntities(m[5]), 60);
  const pm = (label || "").match(/Patch\s+([0-9.]+)\s+Phase\s+([0-9]+)/i);
  return {
    label,
    version: pm ? pm[1] : null,
    phaseNum: pm ? pm[2] : null,
    phase: pm ? `Phase ${pm[2]}` : null,
    ranges: { america: rangeNa, europe: rangeEu, asia: rangeAsia },
    rangeDisplay,
  };
}

function parseBannerCards(html, section, category) {
  const cardRe = new RegExp(
    `<article class="banner-card[^"]*"[^>]*data-category="${category}"[^>]*data-section="${section}"[^>]*>[\\s\\S]*?<\\/article>`,
    "g"
  );
  const cards = [];
  let m;
  while ((m = cardRe.exec(html)) !== null) {
    const c = m[0];
    const get = (re, grp = 1) => {
      const mm = c.match(re);
      return mm ? decodeHtmlEntities(mm[grp].trim()) : null;
    };
    const name = get(/<p class="banner-name">([^<]+)<\/p>/);
    if (!name) continue;
    const patch = get(/<div class="banner-phase-meta"><span>([^<]+)<\/span>/);
    const dates = c.match(/data-range-na="([^"]+)"[^>]*data-range-eu="([^"]+)"[^>]*data-range-asia="([^"]+)"/);
    const timer = c.match(/data-start-na="([^"]*)"[^>]*data-start-eu="([^"]*)"[^>]*data-start-asia="([^"]*)"[^>]*data-end-na="([^"]*)"[^>]*data-end-eu="([^"]*)"[^>]*data-end-asia="([^"]*)"/);
    const weaponType = get(/weapon [a-z-]+" title="Weapon: ([^"]+)"/);
    const element = get(/element [a-z-]+" title="Element: ([^"]+)"/);
    const bannerType = get(/<span class="banner-type">([^<]+)<\/span>/) || "rerun";
    const image = get(/<img src="([^"]+)" alt="[^"]*banner art"/);
    const style = get(/style="transform:([^"]+)"/);
    const secondaryBlock = c.match(/Secondary Rate Up<\/span>[\s\S]*?<\/div>/);
    const secondary = secondaryBlock ? [...secondaryBlock[0].matchAll(/<a class="featured-rate-up"[^>]*>([^<]+)<\/a>/g)].map(x => decodeHtmlEntities(x[1].trim())) : [];
    const featured = [...c.matchAll(/Featured Rate Up<\/span>[\s\S]*?<span class="featured-rate-ups-links">([\s\S]*?)<\/span>\s*<\/div>/g)].flatMap(x => [...x[1].matchAll(/<a class="featured-rate-up"[^>]*>([^<]+)<\/a>/g)].map(y => decodeHtmlEntities(y[1].trim())));
    const copyMatch = c.match(/<div class="banner-copy"><p>([\s\S]*?)<\/p><\/div>/);
    const copy = copyMatch ? decodeHtmlEntities(copyMatch[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()) : "";
    const weaponIcon = get(/lightcone-card-image" src="([^"]+)"/);
    cards.push({
      section,
      category,
      name: sanitizeText(name, 80),
      patch: sanitizeText(patch, 60),
      dates: dates ? { america: decodeHtmlEntities(dates[1]), europe: decodeHtmlEntities(dates[2]), asia: decodeHtmlEntities(dates[3]) } : null,
      timer: timer ? {
        start: { america: timer[1], europe: timer[2], asia: timer[3] },
        end: { america: timer[4], europe: timer[5], asia: timer[6] },
      } : null,
      weaponType: weaponType ? sanitizeText(weaponType, 30) : null,
      element: element ? sanitizeText(element, 30) : null,
      bannerType: sanitizeText(bannerType, 20),
      image: image && isAllowedImageUrl(image) ? image : null,
      transformStyle: sanitizeTransformStyle(style ? style.replace(/;$/, "") : null),
      featured,
      secondary,
      copy: sanitizeText(copy, 400) || "",
      weaponIcon: weaponIcon && isAllowedImageUrl(weaponIcon) ? weaponIcon : null,
    });
  }
  return cards;
}

function findCatalogCharacter(catMap, catByName, name) {
  const direct = catByName.get(String(name || "").toLowerCase());
  if (direct) return direct;
  const slug = normalizeId(slugifyName(name));
  return catMap.get(slug) || null;
}

function sanitizeSignatureWeaponName(name) {
  if (!name) return null;
  const clean = sanitizeText(String(name).replace(/[\s]+$/, ""), 80);
  const lower = clean.toLowerCase();
  if (lower === "spectro trigger") return "Spectral Trigger";
  return clean;
}

function extractSignatureWeaponName(copy) {
  if (!copy) return null;
  const m = copy.match(/Signature Weapon\s+([^\.]+?)(?:\.|$)/i);
  if (m) return sanitizeSignatureWeaponName(m[1]);
  return null;
}

function generateAnnouncementNotice({ version, phase, mainBanner, rerunBanners }) {
  const v = version || "Current";
  const p = phase || "Phase 1";
  const names = [mainBanner?.name, ...(rerunBanners || []).map((r) => r.name)].filter(Boolean);
  const featured = names.length ? names.join(", ") : "featured Resonators";
  return `Prydwen Version ${v} ${p}: ${featured} rate-up convenes. Schedules and rates follow Prydwen's live banner tracker.`;
}

function buildCharacterBannerRecord(card, catMap, catByName, existingByName) {
  const cat = findCatalogCharacter(catMap, catByName, card.name);
  const existing = existingByName.get(String(card.name || "").toLowerCase()) || null;
  const characterId = cat?.id || existing?.characterId || normalizeId(slugifyName(card.name));
  const image = card.image || existing?.image || existing?.bannerImage || "";
  const fallbackImage = existing?.fallbackImage || existing?.image || image;
  const bannerImage = card.image || existing?.bannerImage || image;
  const signatureWeaponName = extractSignatureWeaponName(card.copy) || existing?.signatureWeapon?.name || null;
  const signatureWeaponType = existing?.signatureWeapon?.type || card.weaponType || cat?.weaponType || "Sword";
  const signatureWeapon = signatureWeaponName ? {
    name: signatureWeaponName,
    type: signatureWeaponType,
    rarity: 5,
    ...(existing?.signatureWeapon?.icon ? { icon: existing.signatureWeapon.icon } : {}),
  } : existing?.signatureWeapon || undefined;

  const record = {
    characterId,
    name: card.name,
    title: existing?.title || (card.bannerType === "new" ? "New Resonator" : "Featured Resonator"),
    element: card.element || cat?.element || existing?.element || "Spectro",
    weaponType: card.weaponType || cat?.weaponType || existing?.weaponType || "Sword",
    rarity: 5,
    isDebut: card.bannerType === "new",
    image,
    ...(fallbackImage ? { fallbackImage } : {}),
    ...(bannerImage ? { bannerImage } : {}),
    ...(signatureWeapon ? { signatureWeapon } : {}),
    ...(existing?.briefDescription ? { briefDescription: existing.briefDescription } : (card.copy ? { briefDescription: card.copy.slice(0, 180) } : {})),
  };
  return record;
}

function buildWeaponBannerRecord(card, existingByName) {
  const existing = existingByName.get(String(card.name || "").toLowerCase()) || null;
  const icon = card.weaponIcon || existing?.icon || existing?.image || "";
  return {
    weaponId: existing?.weaponId || normalizeWeaponId(card.name),
    name: card.name,
    type: card.weaponType || existing?.type || "Sword",
    rarity: 5,
    ...(icon ? { icon } : {}),
    ...(existing?.featuredForResonator ? { featuredForResonator: existing.featuredForResonator } : {}),
    ...(card.bannerType === "new" ? { isDebut: true } : {}),
  };
}

function buildFourStarRecord(name, catMap, catByName, existingByName) {
  const cat = findCatalogCharacter(catMap, catByName, name);
  const existing = existingByName.get(String(name || "").toLowerCase()) || null;
  if (!cat && !existing) return null;
  return {
    characterId: cat?.id || existing?.characterId || normalizeId(slugifyName(name)),
    name: cat?.name || existing?.name || name,
    element: cat?.element || existing?.element || "Spectro",
    weaponType: cat?.weaponType || existing?.weaponType || "Sword",
    rarity: 4,
    image: existing?.image || cat?.cardPictureUrl || cat?.illustrationPictureUrl || "",
  };
}

function buildFourStarWeaponRecord(name, existingByName) {
  const existing = existingByName.get(String(name || "").toLowerCase()) || null;
  return {
    weaponId: existing?.weaponId || normalizeWeaponId(name),
    name: existing?.name || name,
    type: existing?.type || "Sword",
    rarity: 4,
    ...(existing?.icon ? { icon: existing.icon } : {}),
  };
}

function normalizeRegions(existingRegions, timer) {
  const base = existingRegions || {
    asia: { utcOffset: "+08:00", label: "Asia (UTC+8)" },
    america: { utcOffset: "-05:00", label: "America (UTC-5)" },
    europe: { utcOffset: "+01:00", label: "Europe (UTC+1)" },
  };
  const out = JSON.parse(JSON.stringify(base));
  const map = { asia: "asia", america: "america", europe: "europe" };
  for (const [key, src] of Object.entries(map)) {
    if (!out[key]) out[key] = { utcOffset: key === "asia" ? "+08:00" : key === "america" ? "-05:00" : "+01:00", label: key };
    const startIso = timer?.start?.[src];
    const endIso = timer?.end?.[src];
    if (startIso) out[key].startDateIso = startIso;
    if (endIso) out[key].endDateIso = endIso;
  }
  return out;
}

function buildPhaseData({ phaseSummary, charCards, weaponCards, existingPhase, catalog }) {
  if (!phaseSummary || !charCards || charCards.length === 0) return null;
  const catMap = new Map((catalog || []).map((c) => [c.id, c]));
  const catByName = new Map((catalog || []).map((c) => [String(c.name).toLowerCase(), c]));

  const existingChars = [];
  if (existingPhase?.mainBanner) existingChars.push(existingPhase.mainBanner);
  for (const r of existingPhase?.rerunBanners || []) existingChars.push(r);
  for (const f of existingPhase?.fourStars || []) existingChars.push(f);
  const existingCharByName = new Map(existingChars.map((c) => [String(c.name).toLowerCase(), c]));

  const existingWeapons = [];
  if (existingPhase?.weaponBanners?.featuredWeapon) existingWeapons.push(existingPhase.weaponBanners.featuredWeapon);
  for (const w of existingPhase?.weaponBanners?.rerunWeapons || []) existingWeapons.push(w);
  for (const w of existingPhase?.weaponBanners?.fourStars || []) existingWeapons.push(w);
  const existingWeaponByName = new Map(existingWeapons.map((w) => [String(w.name).toLowerCase(), w]));

  const mainCard = charCards[0];
  const rerunCards = charCards.slice(1);
  const mainBanner = buildCharacterBannerRecord(mainCard, catMap, catByName, existingCharByName);
  const rerunBanners = rerunCards.map((card) => {
    const rec = buildCharacterBannerRecord(card, catMap, catByName, existingCharByName);
    return {
      characterId: rec.characterId,
      name: rec.name,
      title: rec.title,
      element: rec.element,
      weaponType: rec.weaponType,
      rarity: rec.rarity,
      image: rec.image,
      ...(rec.fallbackImage ? { fallbackImage: rec.fallbackImage } : {}),
      ...(rec.bannerImage ? { bannerImage: rec.bannerImage } : {}),
      ...(rec.signatureWeapon ? { signatureWeapon: rec.signatureWeapon } : {}),
    };
  });

  // 4-star rateups: use secondary list from main card (all main phase cards share same 4*s on Prydwen)
  const fourStarNames = mainCard.secondary || [];
  const fourStars = fourStarNames
    .map((n) => buildFourStarRecord(n, catMap, catByName, existingCharByName))
    .filter(Boolean);

  // Weapon banners
  let weaponBanners = existingPhase?.weaponBanners || undefined;
  if (weaponCards && weaponCards.length > 0) {
    const featuredWeapon = buildWeaponBannerRecord(weaponCards[0], existingWeaponByName);
    const featuredFor = charCards.find((ch) => {
      const sig = extractSignatureWeaponName(ch.copy);
      return sig && sig.toLowerCase() === String(featuredWeapon.name).toLowerCase();
    });
    if (featuredFor && !featuredWeapon.featuredForResonator) featuredWeapon.featuredForResonator = featuredFor.name;

    const rerunWeapons = weaponCards.slice(1).map((wc) => {
      const rec = buildWeaponBannerRecord(wc, existingWeaponByName);
      const owner = charCards.find((ch) => {
        const sig = extractSignatureWeaponName(ch.copy);
        return sig && sig.toLowerCase() === String(rec.name).toLowerCase();
      });
      if (owner && !rec.featuredForResonator) rec.featuredForResonator = owner.name;
      return rec;
    });

    weaponBanners = {
      featuredWeapon,
      rerunWeapons,
      fourStars: [],
    };
  }

  // Attach weapon icons & ensure correct signature weapon naming for main & rerun characters
  const allWeapons = [
    weaponBanners?.featuredWeapon,
    ...(weaponBanners?.rerunWeapons || []),
  ].filter(Boolean);
  const weaponIconByName = new Map();
  for (const w of allWeapons) {
    if (w.name && w.icon) {
      weaponIconByName.set(w.name.toLowerCase(), w.icon);
    }
  }

  const attachWeaponIcon = (charRecord) => {
    if (!charRecord?.signatureWeapon) return;
    const sigName = sanitizeSignatureWeaponName(charRecord.signatureWeapon.name);
    if (sigName) charRecord.signatureWeapon.name = sigName;
    const icon = weaponIconByName.get((charRecord.signatureWeapon.name || "").toLowerCase());
    if (icon) {
      charRecord.signatureWeapon.icon = icon;
    }
  };

  attachWeaponIcon(mainBanner);
  for (const r of rerunBanners) attachWeaponIcon(r);

  const regions = normalizeRegions(existingPhase?.regions, mainCard.timer);
  const dateText = phaseSummary.rangeDisplay || mainCard?.dates?.asia || existingPhase?.startDate || "";
  const fmtIso = (iso) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString("en-US", { month: "long", day: "2-digit", year: "numeric", timeZone: "UTC" });
  };

  let startDate = existingPhase?.startDate || dateText;
  let endDate = existingPhase?.endDate || dateText;
  const rangeParts = String(dateText).split(/\s+[–-]\s+/);
  if (rangeParts.length === 2) {
    startDate = rangeParts[0].trim();
    endDate = rangeParts[1].trim();
  } else if (/^Expected\s+/i.test(String(dateText))) {
    startDate = String(dateText).replace(/^Expected\s+/i, "").trim();
    const endIso = mainCard?.timer?.end?.asia || mainCard?.timer?.end?.europe || mainCard?.timer?.end?.america;
    endDate = fmtIso(endIso) || existingPhase?.endDate || "TBA";
  } else if (mainCard?.timer?.start?.asia && mainCard?.timer?.end?.asia) {
    startDate = fmtIso(mainCard.timer.start.asia) || startDate;
    endDate = fmtIso(mainCard.timer.end.asia) || endDate;
  }

  return {
    version: phaseSummary.version || existingPhase?.version || "4.0",
    phase: phaseSummary.phase || existingPhase?.phase || "Phase 1",
    startDate,
    endDate,
    announcementNotice: generateAnnouncementNotice({
      version: phaseSummary.version || existingPhase?.version || "4.0",
      phase: phaseSummary.phase || existingPhase?.phase || "Phase 1",
      mainBanner,
      rerunBanners,
    }),
    mainBanner,
    rerunBanners,
    fourStars: fourStars.length > 0 ? fourStars : (existingPhase?.fourStars || []),
    ...(weaponBanners ? { weaponBanners } : {}),
    regions,
  };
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

function parseLiveTeamTierList(html, catalog, existingSeed = null) {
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

  // Check for teamTierRatings in Next.js RSC payload to extract Whimpering Wastes teams as well
  let whiwaTeams = [];
  const marker = '\\"teamTierRatings\\":';
  const start = html.indexOf(marker);
  if (start !== -1) {
    try {
      const jsonStart = start + marker.length;
      let depth = 0;
      let end = jsonStart;
      for (let i = jsonStart; i < html.length; i++) {
        if (html[i] === '[') depth++;
        else if (html[i] === ']') {
          depth--;
          if (depth === 0) { end = i + 1; break; }
        }
      }
      const rawArray = html.substring(jsonStart, end);
      const cleanJson = JSON.parse('"' + rawArray + '"');
      const rawTeams = JSON.parse(cleanJson);
      const TIER_NUM_MAP = { 11: "T0", 10: "T0.5", 9: "T1", 8: "T1.5", 7: "T2", 6: "T3", 5: "T4" };
      const SYNERGY_MAP = { T0: 98, "T0.5": 94, T1: 89, "T1.5": 85, T2: 80, T3: 74, T4: 68 };
      const teamByName = new Map(teams.map((t) => [t.name.toLowerCase(), t]));

      for (const r of rawTeams) {
        if (!r.rating_ww || r.rating_ww < 5) continue;
        const tier = TIER_NUM_MAP[r.rating_ww];
        if (!tier) continue;
        const base = teamByName.get(r.name.toLowerCase());
        if (base) {
          whiwaTeams.push({
            ...base,
            tier,
            synergyScore: SYNERGY_MAP[tier] || 80,
            optimalMode: "Whimpering Wastes",
            strengths: [
              `Optimized ${base.elementFocus} team synergy in Whimpering Wastes`,
              `Effective dual-rotation burst with ${base.slots[1].name} and ${base.slots[0].name}`,
              `Reliable sustain & party damage amplification via ${base.slots[2].name}`,
            ],
          });
        }
      }
    } catch {
      // ignore
    }
  }

  if (whiwaTeams.length === 0 && existingSeed?.modes?.whiwa?.teams?.length) {
    whiwaTeams = existingSeed.modes.whiwa.teams;
  }

  const TIER_SORT = ["T0", "T0.5", "T1", "T1.5", "T2", "T3", "T4"];
  const sortTeams = (list) =>
    [...list].sort((a, b) => {
      const diff = TIER_SORT.indexOf(a.tier) - TIER_SORT.indexOf(b.tier);
      if (diff !== 0) return diff;
      return b.synergyScore - a.synergyScore || a.name.localeCompare(b.name);
    });

  const finalToa = sortTeams(teams);
  const finalWhiwa = sortTeams(whiwaTeams.length > 0 ? whiwaTeams : teams);

  return {
    teams: finalToa,
    modes: {
      toa: {
        name: "Tower of Adversity",
        teams: finalToa,
      },
      whiwa: {
        name: "Whimpering Wastes",
        teams: finalWhiwa,
      },
    },
  };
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
    let updated = false;

    // Load catalog for name/element/weapon resolution (best-effort).
    let catalog = [];
    try {
      const catalogPath = path.resolve(__dirname, "../src/data/seed/full-resonators-catalog.json");
      catalog = JSON.parse(await fs.readFile(catalogPath, "utf-8"));
    } catch (err) {
      console.warn("Could not load resonator catalog for banner sync:", err.message);
    }

    // 1) Patch/phase rollover: parse Current (live) and Next (upcoming) blocks.
    // Prydwen uses data-banner-block="upcoming-character"/"upcoming-weapon" for the "Next" section.
    const currentCharSummary = parsePhaseSummary(html, "current-character");
    const nextCharSummary = parsePhaseSummary(html, "next-character") || parsePhaseSummary(html, "upcoming-character");
    const currentWeaponSummary = parsePhaseSummary(html, "current-weapon");
    const nextWeaponSummary = parsePhaseSummary(html, "next-weapon") || parsePhaseSummary(html, "upcoming-weapon");
    const currentCharCards = parseBannerCards(html, "current", "character");
    const nextCharCards = parseBannerCards(html, "upcoming", "character");
    const currentWeaponCards = parseBannerCards(html, "current", "weapon");
    const nextWeaponCards = parseBannerCards(html, "upcoming", "weapon");

    const existingPhase1 = {
      version: bannersData.version,
      phase: bannersData.phase,
      startDate: bannersData.startDate,
      endDate: bannersData.endDate,
      announcementNotice: bannersData.announcementNotice,
      mainBanner: bannersData.mainBanner,
      rerunBanners: bannersData.rerunBanners,
      fourStars: bannersData.fourStars,
      weaponBanners: bannersData.weaponBanners,
      regions: bannersData.regions,
    };
    const existingPhase2 = bannersData.phase2 || null;

    const livePhase1 = buildPhaseData({
      phaseSummary: currentCharSummary,
      charCards: currentCharCards,
      weaponCards: currentWeaponCards,
      existingPhase: existingPhase1,
      catalog,
    });
    const livePhase2 = buildPhaseData({
      phaseSummary: nextCharSummary,
      charCards: nextCharCards,
      weaponCards: nextWeaponCards,
      existingPhase: existingPhase2,
      catalog,
    });

    if (livePhase1 && livePhase1.mainBanner?.name) {
      const changed = livePhase1.version !== bannersData.version || livePhase1.phase !== bannersData.phase || livePhase1.mainBanner?.name !== bannersData.mainBanner?.name;
      Object.assign(bannersData, {
        version: livePhase1.version,
        phase: livePhase1.phase,
        startDate: livePhase1.startDate,
        endDate: livePhase1.endDate,
        announcementNotice: livePhase1.announcementNotice,
        mainBanner: livePhase1.mainBanner,
        rerunBanners: livePhase1.rerunBanners,
        fourStars: livePhase1.fourStars,
        weaponBanners: livePhase1.weaponBanners,
        regions: livePhase1.regions,
      });
      console.log(`Synced live Phase 1 (${livePhase1.version} ${livePhase1.phase}) main=${livePhase1.mainBanner.name}${changed ? " [ROLLOVER]" : ""}.`);
      updated = true;
    } else {
      console.warn("Could not parse live current banner phase; keeping existing phase 1 data.");
    }

    if (livePhase2 && livePhase2.mainBanner?.name) {
      const prev = bannersData.phase2?.mainBanner?.name;
      bannersData.phase2 = livePhase2;
      console.log(`Synced live Phase 2 (${livePhase2.version} ${livePhase2.phase}) main=${livePhase2.mainBanner.name}${prev !== livePhase2.mainBanner.name ? " [ROLLOVER]" : ""}.`);
      updated = true;
    } else {
      console.warn("Could not parse live next banner phase; keeping existing phase 2 data.");
    }

    // Special selective convenes (Starpath/Tideforge Reverb) were exclusive to Version 3.8 and expired Dec 23, 2026.
    // In Patch 4.0, these are no longer active, so remove them from seed.
    if (bannersData.version && bannersData.version !== "3.8") {
      if (bannersData.starpathReverb) {
        delete bannersData.starpathReverb;
        updated = true;
      }
      if (bannersData.tideforgeReverb) {
        delete bannersData.tideforgeReverb;
        updated = true;
      }
    }

    // 2) Upcoming/teased banners (future patches, data-section="teased").
    const liveUpcoming = parseUpcomingBanners(html);
    if (liveUpcoming.length > 0) {
      console.log(`Successfully extracted ${liveUpcoming.length} teased upcoming banners from Prydwen.`);
      bannersData.upcomingBanners = liveUpcoming;
      updated = true;
    } else {
      console.warn("No teased upcoming banners parsed; keeping existing upcomingBanners.");
    }

    if (updated) {
      await fs.writeFile(bannersPath, JSON.stringify(bannersData, null, 2) + "\n", "utf-8");
      console.log(`Updated ${bannersPath} dynamically.`);
    } else {
      const msg = "Prydwen fetch succeeded but banner data could not be parsed; page structure may have changed";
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
        tierListData.version = bannersData.version;
        tierListData.lastUpdated = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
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
      const rawTeamList = await fs.readFile(teamListPath, "utf-8");
      const existingTeamListData = JSON.parse(rawTeamList);
      const parsedResult = parseLiveTeamTierList(teamListHtml, catalog, existingTeamListData);

      if (parsedResult?.teams?.length > 0) {
        console.log(`Successfully extracted ${parsedResult.teams.length} teams from live Prydwen Team Tier List.`);
        existingTeamListData.teams = parsedResult.teams;
        if (parsedResult.modes) {
          existingTeamListData.modes = parsedResult.modes;
        }
        existingTeamListData.version = bannersData.version;
        existingTeamListData.lastUpdated = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
        await fs.writeFile(teamListPath, JSON.stringify(existingTeamListData, null, 2) + "\n", "utf-8");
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
        valueListData.version = bannersData.version;
        valueListData.lastUpdated = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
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
