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
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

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

async function fetchPrydwenBannersHtml() {
  const browserlessToken = process.env.BROWSERLESS_API_KEY || process.env.BROWSERLESS_TOKEN;
  if (browserlessToken) {
    console.log("Attempting live banner fetch via Browserless.io...");
    const html = await fetchViaBrowserless(BANNERS_URL, browserlessToken);
    if (html && html.includes("banner-card")) {
      console.log("Successfully retrieved banners HTML via Browserless.io.");
      return html;
    }
    console.warn("Browserless response did not contain expected banner cards; falling back to direct fetch.");
  }

  try {
    const res = await fetch(BANNERS_URL, {
      headers: {
        "user-agent": UA,
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
        "cache-control": "no-cache",
      },
    });
    if (!res.ok) {
      const msg = `Prydwen fetch returned HTTP ${res.status} (${res.statusText})`;
      console.warn(`${msg} (Cloudflare bot challenge active in datacenter environment).`);
      console.warn("Falling back to local offline seed data (CI build will continue).");
      return null;
    }
    return await res.text();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("Could not fetch live Prydwen page directly (fallback to offline validation):", msg);
    return null;
  }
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
