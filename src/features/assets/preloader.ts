import fullResonators from "@/data/seed/full-resonators-catalog.json";
import fullSonatas from "@/data/seed/full-sonata-catalog.json";
import tierListSeed from "@/data/seed/prydwen/tier-list.json";
import teamTierListSeed from "@/data/seed/prydwen/team-tier-list.json";
import valueTierListSeed from "@/data/seed/prydwen/value-tier-list.json";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import { prydwenService } from "@/services/prydwenService";
import { preloadImages } from "./assetCache";
import { resolveAssetUrl } from "./resolver";
import type { ElementType } from "@/domain/types";

/**
 * Boot-time image loading.
 *
 *  - preloadCritical(): runs behind the loader screen, with a time budget so a slow connection never traps the user.
 *  - startBackgroundPrefetch(): runs after the app is shown, in idle time, for everything else.
 *
 * Echo icons are left out on purpose: there are far too many and they are loaded lazily where they are shown.
 */

const IMAGE_URL = /^https?:\/\/\S+\.(?:png|jpe?g|webp|avif|gif|svg)(?:\?\S*)?$/i;

/** Walks any JSON-like value and collects every string that looks like an image URL. */
function collectImageUrls(value: unknown, out: Set<string>, depth = 0) {
  if (depth > 12 || value == null) return;
  if (typeof value === "string") {
    if (IMAGE_URL.test(value)) out.add(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const v of value) collectImageUrls(v, out, depth + 1);
    return;
  }
  if (typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) collectImageUrls(v, out, depth + 1);
  }
}

function elementIcons(): string[] {
  return Object.values(ELEMENT_REMOTE_ICONS);
}

function resonatorCards(): string[] {
  const urls: string[] = [];
  for (const r of fullResonators as Array<{ cardPictureUrl?: string }>) {
    if (r.cardPictureUrl) urls.push(r.cardPictureUrl);
  }
  return urls;
}

/** Big full-body art shown on the Resonators stage. */
function resonatorStageArt(): string[] {
  const urls: string[] = [];
  for (const r of fullResonators as Array<{ illustrationPictureUrl?: string }>) {
    if (r.illustrationPictureUrl) urls.push(r.illustrationPictureUrl);
  }
  return urls;
}

function bannerImages(): string[] {
  const out = new Set<string>();
  try {
    collectImageUrls(prydwenService.getBanners(), out);
  } catch {
    // seed data is optional for preloading
  }
  return [...out];
}

function tierListImages(): string[] {
  const out = new Set<string>();
  collectImageUrls(tierListSeed, out);
  collectImageUrls(teamTierListSeed, out);
  collectImageUrls(valueTierListSeed, out);
  return [...out];
}

function sonataIcons(): string[] {
  const out: string[] = [];
  for (const s of fullSonatas as Array<{ icon?: string }>) {
    if (s.icon) out.push(s.icon);
  }
  return out;
}

/** Works out (and remembers) the URL of every resonator portrait, so pages mount with it already known. */
async function warmResonatorUrls() {
  await Promise.all(
    (fullResonators as Array<{ id?: string; name?: string; element?: string }>).map((r) =>
      r.id
        ? resolveAssetUrl({
            catalogId: r.id,
            kind: "resonator",
            slot: "portrait",
            name: r.name,
            element: r.element as ElementType | undefined,
          }).catch(() => undefined)
        : Promise.resolve(undefined)
    )
  );
}

export interface PreloadProgress {
  done: number;
  total: number;
}

/**
 * Downloads the images every main page needs. Resolves when they are all in, or when `budgetMs` runs out,
 * whichever comes first (the rest keeps downloading in the background).
 */
export async function preloadCritical(
  onProgress?: (p: PreloadProgress) => void,
  budgetMs = 2800
): Promise<void> {
  await warmResonatorUrls();

  const urls = [...new Set([...elementIcons(), ...bannerImages(), ...resonatorCards()])];
  const total = urls.length;
  onProgress?.({ done: 0, total });

  let stop = false;
  const loading = preloadImages(urls, {
    concurrency: 8,
    retain: true,
    shouldStop: () => stop,
    onProgress: (done, t) => onProgress?.({ done, total: t }),
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, budgetMs);
  });

  await Promise.race([loading, timeout]);
  if (timer) clearTimeout(timer);
  // Workers stay alive past the budget so the remaining images still arrive; nothing to cancel here.
  stop = false;
}

let prefetchStarted = false;

/** Quietly downloads the remaining artwork once the browser is idle. */
export function startBackgroundPrefetch() {
  if (prefetchStarted) return;
  prefetchStarted = true;

  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;

  const idle = (fn: () => void) => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 4000 });
    else setTimeout(fn, 1500);
  };

  idle(async () => {
    try {
      await preloadImages(resonatorCards(), { concurrency: 4 });
      await preloadImages([...tierListImages(), ...bannerImages()], { concurrency: 4 });
      await preloadImages(sonataIcons(), { concurrency: 4 });
      // Largest files last, with fewer parallel downloads so they never compete with what the user is viewing.
      await preloadImages(resonatorStageArt(), { concurrency: 2 });
    } catch {
      // purely an optimisation
    }
  });
}
