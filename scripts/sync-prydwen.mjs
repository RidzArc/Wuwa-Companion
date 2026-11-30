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

async function fetchPrydwenBannersHtml() {
  try {
    const res = await fetch(BANNERS_URL, {
      headers: {
        "user-agent": UA,
        accept: "text/html,application/xhtml+xml",
      },
    });
    if (!res.ok) {
      const msg = `Prydwen fetch failed: ${res.status} ${res.statusText}`;
      if (process.env.CI) throw new Error(msg);
      console.warn(msg);
      return null;
    }
    return await res.text();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (process.env.CI) throw new Error(msg);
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
    if (liveUpcoming.length > 0) {
      console.log(`Successfully extracted ${liveUpcoming.length} live upcoming banners from Prydwen.`);
      bannersData.upcomingBanners = liveUpcoming;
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
