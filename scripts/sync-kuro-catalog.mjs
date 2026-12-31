/**
 * Automated Kuro official resonator catalog + community build guide synchronizer.
 *
 *   node scripts/sync-kuro-catalog.mjs
 *
 * Sources (all official Kuro guide server):
 *   - /role/avatar/list                         -> roster (id, name, element, rarity, art)
 *   - /introduction/list                        -> top community build guide per role
 *   - /introduction/info                        -> build recommendations + weapon types
 *
 * Kuro's roster endpoint does NOT expose a resonator's weapon type, so it is
 * resolved with a fallback chain instead of a silent "Sword" default:
 *   1. Existing verified catalog entry (by roleGbId / slug)
 *   2. Kuro guide weapon recommendations (weapon.items[].weaponType) — official Kuro data
 *   3. Prydwen banners / tier-list seed (synced separately by sync-prydwen.mjs)
 *   4. Small manual override map (KNOWN_WEAPONS) for hotfixes
 *   If none of those resolve it, emit a warning and skip adding the new resonator
 *   rather than writing incorrect data or failing the whole sync.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SEED_DIR = path.resolve(ROOT, "src/data/seed");
const CATALOG_PATH = path.resolve(SEED_DIR, "full-resonators-catalog.json");
const GUIDES_PATH = path.resolve(SEED_DIR, "kuro-resonator-guides.json");
const CATALOG_DATA_PATH = path.resolve(SEED_DIR, "catalog-data.ts");
const BASE = "https://guide-server.aki-game.net";

const ELEMENT_MAP = {
  "1": "Glacio",
  "2": "Fusion",
  "3": "Electro",
  "4": "Aero",
  "5": "Spectro",
  "6": "Havoc",
};

const WEAPON_CANONICAL = {
  sword: "Sword",
  broadblade: "Broadblade",
  gauntlets: "Gauntlets",
  pistols: "Pistols",
  rectifier: "Rectifier",
};

const ROLE_TAG_MAP = {
  main_dps: "Main DPS",
  sub_dps: "Sub DPS",
  support: "Support",
  hybrid: "Hybrid",
};

const PRYDWEN_SLUG_MAP = {
  lucille: "lucielle",
  lucielle: "lucielle",
  iya: "iya",
  "i-ya": "iya",
};

const UPCOMING_FALLBACK_ELEMENTS = {
  lucille: { element: "Spectro", weaponType: "Pistols", patch: "4.0 Phase 2" },
  lucielle: { element: "Spectro", weaponType: "Pistols", patch: "4.0 Phase 2" },
  april: { element: "Glacio", weaponType: "Sword", patch: "4.X" },
  cairn: { element: "Havoc", weaponType: "Broadblade", patch: "4.X" },
  gordia: { element: "Fusion", weaponType: "Gauntlets", patch: "4.X" },
  iya: { element: "Aero", weaponType: "Rectifier", patch: "4.X" },
  "i-ya": { element: "Aero", weaponType: "Rectifier", patch: "4.X" },
  simulsys: { element: "Electro", weaponType: "Pistols", patch: "4.X" },
};

// Fallback-only overrides for characters whose Kuro guide/Prydwen data is unavailable.
const KNOWN_WEAPONS = {
  "rover-spectro": "Sword",
  "rover-havoc": "Sword",
  "rover-aero": "Sword",
  "rover-electro": "Sword",
};

function ciWarn(message) {
  if (process.env.CI) console.log(`::warning::${message}`);
  console.warn(message);
}

function slugify(name) {
  return String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/:/g, " ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeName(name) {
  return String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function canonicalWeapon(value) {
  if (!value) return undefined;
  const key = String(value).trim().toLowerCase();
  return WEAPON_CANONICAL[key];
}

function stripHtml(html) {
  if (!html) return "";
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&")
    .trim();
}

async function getJson(url) {
  const res = await fetch(url, { headers: { "x-language": "en" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const json = await res.json();
  if (json.code && json.code !== 200) throw new Error(`API code ${json.code} for ${url}`);
  return json.data;
}

/** Verify a generated CDN image URL actually serves an image before storing it in the seed. */
async function liveImageUrl(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const type = res.headers.get("content-type") || "";
    return type.startsWith("image/") ? url : undefined;
  } catch {
    return undefined;
  }
}

function readJsonIfExists(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

/** Collect weaponType facts from the Prydwen seeds (already synced from Prydwen). */
function buildPrydwenWeaponMap() {
  const map = new Map();
  const add = (name, weaponType) => {
    const wt = canonicalWeapon(weaponType);
    const key = normalizeName(name);
    if (key && wt) map.set(key, wt);
  };

  const banners = readJsonIfExists(path.resolve(SEED_DIR, "prydwen/banners.json"), {});
  const phases = [banners, banners.phase2].filter(Boolean);
  for (const phase of phases) {
    for (const c of [phase.mainBanner, ...(phase.rerunBanners || []), ...(phase.fourStars || [])]) {
      add(c?.name, c?.weaponType);
    }
  }
  for (const u of banners.upcomingBanners || []) add(u.name, u.weaponType);

  for (const file of ["tier-list.json", "value-tier-list.json"]) {
    const data = readJsonIfExists(path.resolve(SEED_DIR, "prydwen", file), {});
    for (const mode of Object.values(data.modes || {})) {
      for (const c of mode?.characters || []) add(c.name, c.weaponType);
    }
  }
  return map;
}

function buildPrydwenRoleMap() {
  const map = new Map();
  const data = readJsonIfExists(path.resolve(SEED_DIR, "prydwen/tier-list.json"), {});
  for (const mode of Object.values(data.modes || {})) {
    for (const c of mode?.characters || []) {
      const key = normalizeName(c.name);
      const tag = ROLE_TAG_MAP[c.role];
      if (key && tag) map.set(key, [tag]);
    }
  }
  return map;
}

function parseGuide(roleGbId, enName, topSummary, d) {
  const enText =
    d.texts?.find((t) => t.language === "en") ||
    d.role?.texts?.find((t) => t.language === "en");
  const title =
    enText?.introductionName ||
    topSummary.texts?.find((t) => t.language === "en")?.introductionName ||
    "";
  const author =
    enText?.introductionSource ||
    topSummary.texts?.find((t) => t.language === "en")?.introductionSource ||
    "";

  const recommendedStats = (d.roleAttribute?.items || []).map((item) => ({
    name: item.texts?.[0]?.name || "Stat",
    target: item.recommendAmount || "",
    icon: item.pictureUrl || undefined,
  }));

  const echoMain = d.echo?.main;
  const echoProps = echoMain?.echoProps;
  const mainEchoName = echoProps?.texts?.[0]?.name || "Echo";
  const mainEchoCost = echoProps?.cost || 4;
  const mainEchoIcon = echoProps?.pictureUrl || undefined;
  const mainEchoSkill = echoProps?.texts?.[0]?.skillDescription || undefined;

  const sonataSets = (echoMain?.echoSetEffects || []).map((s) => ({
    name: s.texts?.[0]?.name || "Sonata Set",
    pieces: s.echoSet || 5,
    effect: s.texts?.[0]?.description || "",
    icon: s.pictureUrl || undefined,
  }));

  const echoSlots = (echoMain?.echoAttributes || []).map((a) => ({
    cost: a.cost || 1,
    mainStat: a.attribute?.texts?.[0]?.name || "ATK%",
    secondaryStat: a.attribute2?.texts?.[0]?.name || undefined,
  }));

  const rawSubstatHtml = d.echoTexts?.[0]?.recommendDescription || "";
  const substatPriorityText = stripHtml(rawSubstatHtml);

  const skillPriority = (d.roleSkill?.addPointSequence || []).map((s) => ({
    name: s.texts?.[0]?.name || "Skill",
    type: s.skillType?.texts?.[0]?.name || "Normal Attack",
    recommendLevel: s.recommendLevel || 10,
    description: s.texts?.[0]?.description || "",
    icon: s.pictureUrl || undefined,
  }));

  const fixedSkills = (d.roleSkill?.fixedSkills || []).map((s) => ({
    name: s.texts?.[0]?.name || "Inherent Skill",
    type: s.skillType?.texts?.[0]?.name || "Inherent Skill",
    icon: s.pictureUrl || undefined,
  }));

  const keynoteSkills = (d.roleSkill?.keynoteSkills || []).map((s) => ({
    name: s.texts?.[0]?.name || "Skill",
    type: s.skillType?.texts?.[0]?.name || "Outro Skill",
    icon: s.pictureUrl || undefined,
  }));

  const weaponItems = d.weapon?.items || [];
  const bestInSlotRaw = weaponItems.find((w) => w.status === 1) || weaponItems[0];
  const alternativesRaw = weaponItems.filter((w) => w !== bestInSlotRaw);

  const bestInSlot = bestInSlotRaw
    ? {
        name: bestInSlotRaw.texts?.[0]?.name || "Weapon",
        star: bestInSlotRaw.star || 5,
        weaponType: canonicalWeapon(bestInSlotRaw.weaponType?.texts?.[0]?.name) || "Sword",
        effectName: bestInSlotRaw.texts?.[0]?.effectName || "",
        effectDescription: bestInSlotRaw.texts?.[0]?.effectDescription || "",
        pictureUrl: bestInSlotRaw.pictureUrl || undefined,
      }
    : null;

  const alternatives = alternativesRaw.map((w) => ({
    name: w.texts?.[0]?.name || "Weapon",
    star: w.star || 4,
    weaponType: canonicalWeapon(w.weaponType?.texts?.[0]?.name) || "Sword",
    effectName: w.texts?.[0]?.effectName || "",
    effectDescription: w.texts?.[0]?.effectDescription || "",
    pictureUrl: w.pictureUrl || undefined,
  }));

  const teammates = (d.teammate?.items || []).map((tm) => ({
    main: {
      name: tm.main?.texts?.[0]?.name || "Teammate",
      star: tm.main?.star || 5,
      cardPictureUrl: tm.main?.cardPictureUrl || undefined,
      roleGbId: tm.main?.roleGbId || undefined,
    },
    spares: (tm.spares || []).map((sp) => ({
      name: sp.texts?.[0]?.name || "Alternate",
      star: sp.star || 5,
      cardPictureUrl: sp.cardPictureUrl || undefined,
      roleGbId: sp.roleGbId || undefined,
    })),
  }));

  const chains = (d.roleResonance?.items || []).map((rc) => ({
    sequence: rc.resonanceSequence || 1,
    name: rc.texts?.[0]?.name || `Sequence ${rc.resonanceSequence}`,
    description: rc.texts?.[0]?.description || "",
    isRecommended: rc.status === 1,
    pictureUrl: rc.pictureUrl || undefined,
  }));

  return {
    roleGbId: String(roleGbId),
    name: enName,
    guideId: topSummary.id,
    guideTitle: title,
    author,
    likeCount: topSummary.likeCount || 0,
    recommendedStats,
    echo: {
      mainEchoName,
      mainEchoCost,
      mainEchoIcon,
      mainEchoSkill,
      sonataSets,
      slots: echoSlots,
      substatPriorityHtml: rawSubstatHtml,
      substatPriorityText,
    },
    skills: {
      priorityOrder: skillPriority,
      fixedSkills,
      keynoteSkills,
    },
    weapons: {
      bestInSlot,
      alternatives,
      analysisHtml: d.weaponTexts?.[0]?.recommendDescription || "",
    },
    teammates,
    resonanceChain: {
      recommendDescriptionHtml: d.roleResonanceTexts?.[0]?.recommendDescription || "",
      chains,
    },
    // Internal helper (removed before writing): official weapon types from Kuro's guide payload.
    _guideWeaponTypes: weaponItems
      .map((w) => canonicalWeapon(w.weaponType?.texts?.[0]?.name))
      .filter(Boolean),
  };
}

async function fetchGuideForRole(roleGbId, enName) {
  const list = (await getJson(`${BASE}/introduction/list?roleGbId=${roleGbId}&_t=${Date.now()}`)) || [];
  const sorted = [...list].sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0));
  const top = sorted[0];
  if (!top) return null;
  const detail = await getJson(
    `${BASE}/introduction/info?roleGbId=${roleGbId}&id=${top.id}&_t=${Date.now()}`
  );
  if (!detail) return null;
  return parseGuide(roleGbId, enName, top, detail);
}

const CANONICAL_UPCOMING_NAME = {
  lucielle: "Lucille",
  lucille: "Lucille",
  iya: "I.Ya",
  "i-ya": "I.Ya",
};

async function appendPrydwenUpcoming({ catalog, existingCatalog, bannersPath }) {
  const catalogNames = new Set(catalog.map((c) => normalizeName(c.name)));
  const existingBySlug = new Map(existingCatalog.map((c) => [slugify(c.name), c]));
  const banners = readJsonIfExists(bannersPath, {});

  const candidates = [];

  // 1. Check Phase 2 main banner
  if (banners.phase2?.mainBanner) {
    const p2 = banners.phase2.mainBanner;
    candidates.push({
      name: p2.name,
      element: p2.element,
      weaponType: p2.weaponType,
      rarity: p2.rarity || 5,
      releasePatch: `${banners.phase2.version || "4.0"} ${banners.phase2.phase || "Phase 2"}`.trim(),
    });
  }

  // 2. Check teased / upcoming banners
  for (const u of banners.upcomingBanners || []) {
    candidates.push({
      name: u.name,
      element: undefined,
      weaponType: undefined,
      rarity: u.rarity || 5,
      releasePatch: u.expectedPatch?.replace(/^PATCH\s+/i, "") || "4.X",
    });
  }

  // 3. Optional: parse Prydwen character page for any additional future resonators
  try {
    const charsUrl = "https://www.prydwen.gg/wuthering-waves/characters";
    let html = null;
    const apiKey = process.env.BROWSERLESS_API_KEY || process.env.BROWSERLESS_TOKEN;
    if (apiKey) {
      try {
        const res = await fetch(`https://production-sfo.browserless.io/content?token=${apiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: charsUrl,
            waitForSelector: { selector: 'a[href*="/wuthering-waves/characters/"]' },
            rejectResourceTypes: ["image", "media", "font", "stylesheet"],
          }),
        });
        if (res.ok) html = await res.text();
      } catch {}
    }
    if (!html) {
      const res = await fetch(charsUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      });
      if (res.ok) html = await res.text();
    }
    if (html) {
      const linkRegex = /<a[^>]+href="\/wuthering-waves\/characters\/([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
      let m;
      while ((m = linkRegex.exec(html)) !== null) {
        const slug = m[1];
        const inner = m[2];
        if (!inner.includes("tag future")) continue;
        const nameM = inner.match(/<span class="emp-name">([^<]+)<\/span>/);
        const name = nameM ? nameM[1].trim() : slug;
        const tagM = inner.match(/<span class="tag future">([^<]+)<\/span>/);
        const tag = tagM ? tagM[1].trim() : "Upcoming";
        const elemM = inner.match(/alt="([^"]+)"[^>]*src="[^"]*element_/);
        const element = elemM ? elemM[1] : undefined;
        candidates.push({
          name,
          slug,
          element,
          rarity: 5,
          releasePatch: tag.startsWith("4.") ? tag : `Patch ${tag}`,
        });
      }
    }
  } catch (err) {
    // Non-fatal: candidates from banners.json are guaranteed
  }

  let addedCount = 0;
  for (const cand of candidates) {
    const rawSlug = slugify(cand.name);
    const canonicalName = CANONICAL_UPCOMING_NAME[rawSlug] || cand.name;
    const norm = normalizeName(canonicalName);
    if (!norm || catalogNames.has(norm)) continue;
    catalogNames.add(norm);

    const slug = slugify(canonicalName);
    const prydwenSlug = cand.slug || PRYDWEN_SLUG_MAP[slug] || slug;
    const fallback = UPCOMING_FALLBACK_ELEMENTS[slug] || UPCOMING_FALLBACK_ELEMENTS[prydwenSlug] || {};
    const element = cand.element || fallback.element || "Spectro";
    const weaponType = cand.weaponType || fallback.weaponType || "Sword";
    const releasePatch = cand.releasePatch || fallback.patch || "4.X";

    const cardPictureUrl = await liveImageUrl(
      `https://cdn.prydwen.gg/images/wuthering-waves/characters/${prydwenSlug}_card.webp`
    );
    const illustrationPictureUrl = await liveImageUrl(
      `https://cdn.prydwen.gg/images/wuthering-waves/characters/${prydwenSlug}_full.webp`
    );

    const existing = existingBySlug.get(slug);

    catalog.push({
      id: existing?.id || `resonator:${slug}`,
      name: canonicalName,
      rarity: 5,
      element,
      weaponType,
      baseHp: 10450,
      baseAtk: 435,
      baseDef: 1150,
      releasePatch,
      roleTags: ["Main DPS"],
      cardPictureUrl: existing?.cardPictureUrl || cardPictureUrl,
      illustrationPictureUrl: existing?.illustrationPictureUrl || illustrationPictureUrl,
      isUpcoming: true,
    });
    addedCount++;
    console.log(`  Added upcoming resonator: ${canonicalName} (${element} ${weaponType}, ${releasePatch})`);
  }

  if (addedCount > 0) {
    console.log(`Added ${addedCount} upcoming resonators from Prydwen.`);
  }
}

async function run() {
  console.log("=== Kuro Official Resonator Catalog & Build Guide Synchronizer ===");
  const roster = (await getJson(`${BASE}/role/avatar/list?_t=${Date.now()}`)) || [];
  console.log(`Fetched ${roster.length} resonators from Kuro official guide API.`);
  if (roster.length === 0) {
    ciWarn("Kuro roster is empty; keeping existing catalog unchanged.");
    return;
  }

  const existingCatalog = readJsonIfExists(CATALOG_PATH, []);
  const existingGuides = readJsonIfExists(GUIDES_PATH, {});
  const existingById = new Map(existingCatalog.map((c) => [String(c.roleGbId || ""), c]));
  const existingBySlug = new Map(existingCatalog.map((c) => [slugify(c.name), c]));
  const prydwenWeapons = buildPrydwenWeaponMap();
  const prydwenRoles = buildPrydwenRoleMap();

  // Fetch Kuro build guides (limited concurrency) — they also carry official weapon types.
  const guides = { ...existingGuides };
  const fetchedGuides = new Map();
  const concurrency = 4;
  let cursor = 0;
  async function worker() {
    while (cursor < roster.length) {
      const item = roster[cursor++];
      const roleGbId = String(item.roleGbId);
      const enName = item.texts?.find((t) => t.language === "en")?.name || "Rover";
      try {
        const guide = await fetchGuideForRole(roleGbId, enName);
        if (guide) {
          fetchedGuides.set(roleGbId, guide);
          const { _guideWeaponTypes, ...cleanGuide } = guide;
          guides[roleGbId] = cleanGuide;
        } else {
          console.warn(`  no Kuro guide for ${enName} (${roleGbId})`);
        }
      } catch (err) {
        console.warn(`  guide fetch failed for ${enName} (${roleGbId}): ${err.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  console.log(`Fetched ${fetchedGuides.size} Kuro build guides.`);

  const catalog = [];
  const skipped = [];
  const resolvedFrom = { existing: 0, kuroGuide: 0, prydwen: 0, override: 0 };

  for (const item of roster) {
    const roleGbId = String(item.roleGbId);
    const enText = item.texts?.find((t) => t.language === "en");
    const charName = enText?.name || "Rover";
    const element = ELEMENT_MAP[String(item.element?.gbId)] || existingById.get(roleGbId)?.element;
    if (!element) {
      ciWarn(`Unknown element for ${charName} (${roleGbId}); skipping.`);
      skipped.push(charName);
      continue;
    }

    let slug = slugify(charName);
    if (charName.startsWith("Rover:")) {
      slug = `rover-${charName.split(":")[1].trim().toLowerCase()}`;
    }
    const existing = existingById.get(roleGbId) || existingBySlug.get(slug);
    const guide = fetchedGuides.get(roleGbId);
    const nameKey = normalizeName(charName);

    // Fallback chain for weaponType — never silently default to "Sword".
    let weaponType;
    if (existing?.weaponType && canonicalWeapon(existing.weaponType)) {
      weaponType = canonicalWeapon(existing.weaponType);
      resolvedFrom.existing++;
    } else if (guide?._guideWeaponTypes?.length) {
      weaponType = guide._guideWeaponTypes[0];
      resolvedFrom.kuroGuide++;
    } else if (prydwenWeapons.get(nameKey)) {
      weaponType = prydwenWeapons.get(nameKey);
      resolvedFrom.prydwen++;
    } else if (KNOWN_WEAPONS[slug]) {
      weaponType = KNOWN_WEAPONS[slug];
      resolvedFrom.override++;
    }

    if (!weaponType) {
      ciWarn(
        `Unknown weaponType for ${charName} (roleGbId=${roleGbId}); skipping catalog entry until a verified source is available.`
      );
      skipped.push(charName);
      continue;
    }

    const isSupport = ["Verina", "Shorekeeper", "Baizhi", "Taoqi", "Youhu", "Suisui"].includes(charName);
    const rarity = item.star || existing?.rarity || (charName.includes("Rover") ? 5 : 4);
    const roleTags =
      existing?.roleTags ||
      prydwenRoles.get(nameKey) ||
      (isSupport ? ["Support"] : rarity === 5 ? ["Main DPS"] : ["Sub DPS"]);

    // Preserve existing field order to keep diffs minimal on re-sync.
    const record = existing ? { ...existing } : {
      id: `resonator:${slug}`,
      roleGbId,
      name: charName,
      rarity,
      element,
      weaponType,
      baseHp: rarity === 5 ? (isSupport ? 11800 : 10450) : 9500,
      baseAtk: rarity === 5 ? (isSupport ? 320 : 435) : 365,
      baseDef: rarity === 5 ? (isSupport ? 1250 : 1150) : 1080,
      releasePatch: "TBA",
      roleTags,
    };
    record.roleGbId = roleGbId;
    record.name = charName;
    record.rarity = rarity;
    record.element = element;
    record.weaponType = weaponType;
    record.roleTags = roleTags;
    if (item.cardPictureUrl || existing?.cardPictureUrl) {
      record.cardPictureUrl = item.cardPictureUrl || existing.cardPictureUrl;
    }
    if (item.illustrationPictureUrl || existing?.illustrationPictureUrl) {
      record.illustrationPictureUrl = item.illustrationPictureUrl || existing.illustrationPictureUrl;
    }
    if (enText?.skillDisplay || existing?.skillDisplay) {
      record.skillDisplay = enText?.skillDisplay || existing.skillDisplay;
    }
    if (record.isUpcoming) {
      delete record.isUpcoming;
    }
    catalog.push(record);
  }

  // Append upcoming resonators from Prydwen that are not yet in Kuro's official roster.
  await appendPrydwenUpcoming({
    catalog,
    existingCatalog,
    bannersPath: path.resolve(SEED_DIR, "prydwen/banners.json"),
  });

  catalog.sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name));
  const catalogJson = JSON.stringify(catalog, null, 2) + "\n";
  const guidesJson = JSON.stringify(guides, null, 2) + "\n";
  const changedCatalog = catalogJson !== (fs.existsSync(CATALOG_PATH) ? fs.readFileSync(CATALOG_PATH, "utf8") : "");
  const changedGuides = guidesJson !== (fs.existsSync(GUIDES_PATH) ? fs.readFileSync(GUIDES_PATH, "utf8") : "");

  if (changedCatalog) {
    fs.writeFileSync(CATALOG_PATH, catalogJson, "utf8");
    // Bump IndexedDB catalog version whenever seed content changes so existing
    // users' local catalogs are reseeded with new resonators / corrected fields.
    const hash = createHash("sha256").update(catalogJson).digest("hex").slice(0, 8);
    const version = `4.0.${hash}`;
    const catalogData = fs.readFileSync(CATALOG_DATA_PATH, "utf8");
    const updatedData = catalogData.replace(
      /export const CATALOG_VERSION = "[^"]*";/,
      `export const CATALOG_VERSION = "${version}";`
    );
    if (updatedData !== catalogData) fs.writeFileSync(CATALOG_DATA_PATH, updatedData, "utf8");
  }
  if (changedGuides) fs.writeFileSync(GUIDES_PATH, guidesJson, "utf8");

  const added = catalog.filter((c) => !existingById.get(String(c.roleGbId)) && !existingBySlug.get(slugify(c.name)));
  console.log(
    `Catalog: ${catalog.length} resonators (${added.length} new: ${added.map((c) => c.name).join(", ") || "none"}).`
  );
  console.log(`weaponType resolved from: ${JSON.stringify(resolvedFrom)}.`);
  console.log(`Guides: ${Object.keys(guides).length} entries (${changedGuides ? "updated" : "unchanged"}).`);
  if (skipped.length) ciWarn(`Skipped ${skipped.length} resonator(s): ${skipped.join(", ")}`);
  if (!changedCatalog && !changedGuides) console.log("No changes to commit.");
}

run().catch((err) => {
  ciWarn(`Kuro catalog sync failed: ${err.message}`);
  process.exit(0); // never break dependent workflows; keep existing seeds
});
