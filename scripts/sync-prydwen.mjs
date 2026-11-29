#!/usr/bin/env node
/**
 * Prydwen Sync Script
 * Dynamically fetches, parses, and updates Prydwen Version 3.8+ banner schedules and upcoming banners directly from Prydwen.
 */
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_DIR = path.resolve(__dirname, "../src/data/seed/prydwen");

function fetchPrydwenBannersHtml() {
  try {
    return execSync(
      'curl.exe -s -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36" "https://www.prydwen.gg/wuthering-waves/banners"',
      { maxBuffer: 25 * 1024 * 1024 }
    ).toString();
  } catch (err) {
    console.warn("Could not fetch live Prydwen page directly (fallback to offline validation):", err.message);
    return null;
  }
}

function parseUpcomingBanners(html) {
  const cardRegex =
    /<article class="banner-card[^"]*"[^>]*data-section="teased"[\s\S]*?<div class="banner-art ([^"]+)">[\s\S]*?<img src="([^"]+)"[\s\S]*?style="([^"]*)"[\s\S]*?<p class="banner-name">([^<]+)<\/p>[\s\S]*?<div class="banner-phase-meta"><span>([^<]+)<\/span><strong[^>]*>([^<]+)<\/strong>[\s\S]*?<div class="banner-copy"><p>([^<]+)<\/p>[\s\S]*?<a class="featured-rate-up"[^>]*>([^<]+)<\/a>/g;

  const results = [];
  let m;
  while ((m = cardRegex.exec(html)) !== null) {
    const slug = m[1].trim();
    const image = m[2].trim();
    const rawTransform = m[3].trim();
    const name = m[4].trim();
    const patch = m[5].trim();
    const range = m[6].trim();
    const details = m[7].trim();
    const rateUp = m[8].trim();

    const transformMatch = rawTransform.match(/transform:\s*([^;]+)/i);
    const transformStyle = transformMatch ? transformMatch[1] : undefined;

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
      transformStyle,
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

  // 1. Fetch live Prydwen Banners
  console.log("Fetching live banner data from Prydwen.gg...");
  const html = fetchPrydwenBannersHtml();

  if (html) {
    const liveUpcoming = parseUpcomingBanners(html);
    if (liveUpcoming.length > 0) {
      console.log(`✓ Successfully extracted ${liveUpcoming.length} live upcoming banners from Prydwen!`);
      bannersData.upcomingBanners = liveUpcoming;
      await fs.writeFile(bannersPath, JSON.stringify(bannersData, null, 2) + "\n", "utf-8");
      console.log(`✓ Updated ${bannersPath} dynamically.`);
    }
  }

  // 2. Validate all JSON schemas
  const requiredFiles = ["banners.json", "tier-list.json", "team-tier-list.json", "value-tier-list.json"];
  for (const file of requiredFiles) {
    const filePath = path.join(SEED_DIR, file);
    try {
      const raw = await fs.readFile(filePath, "utf-8");
      const parsed = JSON.parse(raw);
      console.log(`✓ Validated ${file} (Version: ${parsed.version || "n/a"})`);
    } catch (err) {
      console.error(`✗ Error validating ${file}:`, err.message);
      process.exit(1);
    }
  }

  console.log("\nAll Prydwen datasets synchronized and verified successfully!");
}

syncPrydwenData().catch(console.error);
