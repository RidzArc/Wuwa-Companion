import { assetsDb } from "@/data/db/assetsDb";
import type { AssetResolution } from "./resolver";

/**
 * Two small in-memory caches that stop images from flashing a placeholder when you change page.
 *
 * 1. Resolved URLs. Working out which URL an Asset uses is async (IndexedDB, then the remote index), so a fresh
 *    <AssetImage> used to start empty and show a placeholder for a moment, even when the picture was already
 *    downloaded. With this cache a remount knows its URL on the very first render.
 * 2. Loaded images. Remembers which URLs the browser already has, so those are painted with no fade-in.
 */

/* ------------------------------------------------------ resolved URLs */

const resolved = new Map<string, AssetResolution>();

export function assetKey(p: { kind: string; catalogId: string; slot?: string; element?: string }): string {
  return `${p.kind}|${p.catalogId}|${p.slot ?? "portrait"}|${p.kind === "element" ? (p.element ?? "") : ""}`;
}

/** The URL we already worked out for this asset, or null. Synchronous, so it can be used while rendering. */
export function peekResolved(key: string): AssetResolution | null {
  return resolved.get(key) ?? null;
}

export function rememberResolved(key: string, resolution: AssetResolution) {
  // A placeholder may only be there because the index has not loaded yet; do not pin it.
  if (resolution.source !== "placeholder") resolved.set(key, resolution);
}

export function clearResolvedAssets() {
  resolved.clear();
}

// An imported asset pack (an override) must win over the remote art, so any change there empties the cache.
try {
  assetsDb.assets.hook("creating", () => {
    clearResolvedAssets();
  });
  assetsDb.assets.hook("updating", () => {
    clearResolvedAssets();
  });
  assetsDb.assets.hook("deleting", () => {
    clearResolvedAssets();
  });
} catch {
  // hooks are an optimisation only
}

/* ------------------------------------------------------ loaded images */

const loaded = new Set<string>();
const inflight = new Map<string, Promise<boolean>>();
// Holding the image objects of the small "critical" set keeps the browser from dropping them from memory.
const retained = new Set<HTMLImageElement>();

const isData = (url: string) => url.startsWith("data:") || url.startsWith("blob:");

export function isImageLoaded(url: string): boolean {
  return loaded.has(url);
}

export function markImageLoaded(url: string) {
  if (!isData(url)) loaded.add(url);
}

/** Downloads (and decodes) one image into the browser cache. Resolves true when it loaded, false when it failed. */
export function preloadImage(url: string, opts: { retain?: boolean } = {}): Promise<boolean> {
  if (!url || isData(url) || loaded.has(url)) return Promise.resolve(true);
  const existing = inflight.get(url);
  if (existing) return existing;

  const promise = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      loaded.add(url);
      if (opts.retain) retained.add(img);
      resolve(true);
    };
    img.onerror = () => resolve(false);
    img.src = url;
  }).finally(() => {
    inflight.delete(url);
  });

  inflight.set(url, promise);
  return promise;
}

/** Preloads a list with a fixed number of downloads at a time. */
export async function preloadImages(
  urls: Iterable<string>,
  opts: {
    concurrency?: number;
    retain?: boolean;
    onProgress?: (done: number, total: number) => void;
    shouldStop?: () => boolean;
  } = {}
): Promise<void> {
  const list = [...new Set(urls)].filter(Boolean);
  if (list.length === 0) return;
  let next = 0;
  let done = 0;

  async function worker() {
    while (next < list.length) {
      if (opts.shouldStop?.()) return;
      const url = list[next++];
      await preloadImage(url, { retain: opts.retain });
      done++;
      opts.onProgress?.(done, list.length);
    }
  }

  await Promise.all(Array.from({ length: Math.min(opts.concurrency ?? 6, list.length) }, worker));
}
