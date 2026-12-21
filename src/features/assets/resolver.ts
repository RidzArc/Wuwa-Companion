import { assetsDb } from "@/data/db/assetsDb";
import { generatePlaceholderSvg } from "./placeholder";
import { remoteAssetService } from "@/services/remoteAssetService";
import { assetKey, peekResolved, rememberResolved } from "./assetCache";
import type { ElementType } from "@/domain/types";

export type AssetSlot = "portrait" | "icon" | "cover" | "element";
export type AssetKind = "resonator" | "weapon" | "echo" | "element" | "ui";

export interface AssetResolution {
  source: "override" | "remote" | "placeholder";
  url: string;
}

// Memory cache for ObjectURLs created from IndexedDB blobs
const objectUrlCache = new Map<string, string>();

async function resolveAssetUrlUncached({
  catalogId,
  kind,
  slot = "portrait",
  name = "Item",
  element,
}: {
  catalogId: string;
  kind: AssetKind;
  slot?: AssetSlot;
  name?: string;
  element?: ElementType;
}): Promise<AssetResolution> {
  const cacheKey = `${catalogId}:${slot}`;

  // 1. Check in-memory object URL cache (Imported pack cache)
  if (objectUrlCache.has(cacheKey)) {
    return {
      source: "override",
      url: objectUrlCache.get(cacheKey)!,
    };
  }

  // 2. Check IndexedDB for imported asset pack override
  try {
    const record = await assetsDb.assets.get(cacheKey);
    if (record?.blob) {
      const url = URL.createObjectURL(record.blob);
      objectUrlCache.set(cacheKey, url);
      return {
        source: "override",
        url,
      };
    }
  } catch (err) {
    console.warn("Error reading from assets database:", err);
  }

  // 3. Resolve from Remote CDNs (Encore.moe & Kuro official CDN)
  try {
    let remoteUrl: string | undefined;

    if (kind === "resonator") {
      remoteUrl = await remoteAssetService.resolveResonatorUrl({
        catalogId,
        name,
        slot,
      });
    } else if (kind === "echo") {
      remoteUrl = await remoteAssetService.resolveEchoUrl({
        catalogId,
        name,
      });
    } else if (kind === "weapon") {
      remoteUrl = await remoteAssetService.resolveWeaponUrl({
        id: catalogId,
        name,
      });
    } else if (kind === "element" && element) {
      remoteUrl = remoteAssetService.resolveElementIcon(element);
    }

    if (remoteUrl) {
      return {
        source: "remote",
        url: remoteUrl,
      };
    }
  } catch (err) {
    console.warn("Error resolving remote asset URL:", err);
  }

  // 4. Fallback to deterministic SVG placeholder
  const placeholderUrl = generatePlaceholderSvg({
    id: catalogId,
    name,
    kind: kind === "ui" ? "resonator" : kind,
    element,
  });

  return {
    source: "placeholder",
    url: placeholderUrl,
  };
}

type ResolveParams = Parameters<typeof resolveAssetUrlUncached>[0];

/** Synchronous lookup: returns the already-resolved URL, or null if not resolved yet. */
export function peekAssetUrl(p: ResolveParams): AssetResolution | null {
  return peekResolved(assetKey(p)) ?? null;
}

/** Resolves an asset URL, memoised in-memory so repeat mounts are instant. */
export async function resolveAssetUrl(p: ResolveParams): Promise<AssetResolution> {
  const key = assetKey(p);
  const hit = peekResolved(key);
  if (hit) return hit;
  const res = await resolveAssetUrlUncached(p);
  rememberResolved(key, res);
  return res;
}
