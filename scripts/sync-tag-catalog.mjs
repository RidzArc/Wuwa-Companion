#!/usr/bin/env node
/**
 * TAG Catalog Synchronizer
 * Fetches the static SoraichCore/tag Wuthering Waves dataset via jsDelivr
 * (with GitHub Raw fallback) and writes a compact, normalized local seed used
 * by the companion UI and RAG as the fallback / not-owned data source.
 */
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, "../src/data/seed/tag-catalog.json");
const CDN_BASE = "https://cdn.jsdelivr.net/gh/SoraichCore/tag@main/wuthering-waves";
const RAW_BASE = "https://raw.githubusercontent.com/SoraichCore/tag/main/wuthering-waves";
const NO_DATA = "no data yet";

async function getJson(url) {
  const res = await fetch(url, { headers: { "user-agent": "wuwa-companion-sync/1.0" } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${url}`);
  return res.json();
}

async function getWithFallback(relPath) {
  try {
    return await getJson(`${CDN_BASE}/${relPath}`);
  } catch (cdnErr) {
    console.warn(`[TAG] jsDelivr miss for ${relPath} (${cdnErr.message}); trying GitHub Raw`);
    return getJson(`${RAW_BASE}/${relPath}`);
  }
}

function valid(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const s = value.trim();
    if (!s || s.toLowerCase() === NO_DATA) return null;
    return s;
  }
  return value;
}

function normalizeCharacter(raw) {
  const loreRaw = raw.lore || {};
  // TAG lore is verbose; keep bounded excerpts so the bundled seed and RAG stay lean.
  const cap = (value, max) => {
    const v = valid(value);
    if (typeof v !== "string") return null;
    return v.length > max ? `${v.slice(0, max).trimEnd()}…` : v;
  };
  const stories = Array.isArray(loreRaw.CharacterStories)
    ? loreRaw.CharacterStories.slice(0, 3).map((s) => ({
        title: valid(s.title),
        unlock: valid(s.unlock),
        story: cap(s.story, 800),
      })).filter((s) => s.title || s.story)
    : [];

  const stats = Array.isArray(raw.stats)
    ? raw.stats
        .map((s) => ({
          level: Number(s.level) || 0,
          maxLevel: Number(s.maxLevel) || 0,
          ascension: Number(s.ascension) || 0,
          hp: Number(s.hp) || 0,
          atk: Number(s.atk) || 0,
          def: Number(s.def) || 0,
        }))
        .filter((s) => s.level > 0)
    : [];

  const roleTags = Array.isArray(raw.roleTags)
    ? raw.roleTags.map(valid).filter(Boolean)
    : [];

  return {
    name: valid(raw.name),
    rarity: typeof raw.rarity === "number" ? raw.rarity : null,
    element: valid(raw.element),
    weaponType: valid(raw.weaponType),
    weaponName: valid(raw.weaponName),
    weaponImage: valid(raw.weaponImage),
    stats,
    roleTags,
    lore: {
      Introduction: cap(loreRaw.Introduction, 1500),
      Personality: cap(loreRaw.Personality, 1000),
      CharacterStories: stories,
    },
    gender: valid(raw.gender),
    birthplace: valid(raw.birthplace),
    nation: valid(raw.nation),
    releaseDate: valid(raw.releaseDate),
    assets: {
      HeadIcon: valid(raw.HeadIcon),
      FullBody: valid(raw.FullBody),
      Banner: valid(raw.Banner),
      AltBanner: valid(raw.AltBanner),
      CardPortrait: valid(raw.CardPortrait),
    },
  };
}

async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        try {
          results[i] = await worker(items[i], i);
        } catch (err) {
          console.warn(`[TAG] failed ${items[i].slug}: ${err.message}`);
          results[i] = null;
        }
      }
    })
  );
  return results;
}

async function sync() {
  console.log("Fetching TAG character index...");
  const index = await getWithFallback("index.json");
  const entries = Array.isArray(index.characters) ? index.characters : [];
  if (entries.length === 0) throw new Error("TAG index returned no characters");

  console.log(`Fetching ${entries.length} TAG character records...`);
  const records = await pool(entries, 8, async (entry) => {
    const raw = await getWithFallback(`character/${entry.slug}.json`);
    const normalized = normalizeCharacter(raw);
    return {
      slug: entry.slug,
      status: valid(entry.status),
      dataUrl: valid(entry.dataUrl),
      ...normalized,
    };
  });

  const characters = {};
  let ok = 0;
  for (const rec of records.filter(Boolean)) {
    const key = String(rec.name || rec.slug).toLowerCase();
    characters[key] = rec;
    ok++;
  }

  const out = {
    source: "SoraichCore/tag",
    sourceUrl: "https://soraichcore.github.io/tag/",
    indexUpdatedAt: valid(index.updatedAt),
    syncedAt: new Date().toISOString(),
    totalCharacters: index.totalCharacters ?? entries.length,
    expectedCharacters: index.expectedCharacters ?? entries.length,
    fetchedCharacters: ok,
    characters,
  };

  await fs.writeFile(OUT_PATH, JSON.stringify(out, null, 2) + "\n", "utf-8");
  console.log(`Wrote ${ok}/${entries.length} TAG records to ${OUT_PATH}`);
  if (ok < entries.length) {
    console.warn(`[TAG] ${entries.length - ok} records could not be fetched; previous seed replaced.`);
  }
}

sync().catch((err) => {
  console.error(err);
  process.exit(1);
});
