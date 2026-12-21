import { useState, useEffect } from "react";
import { resolveAssetUrl, type AssetKind, type AssetSlot, type AssetResolution } from "./resolver";
import { assetKey, peekResolved } from "./assetCache";
import type { ElementType } from "@/domain/types";

export function useAsset({
  catalogId,
  kind,
  slot = "portrait",
  name,
  element,
}: {
  catalogId: string;
  kind: AssetKind;
  slot?: AssetSlot;
  name?: string;
  element?: ElementType;
}) {
  const key = assetKey({ kind, catalogId, slot, element });
  const [fetched, setFetched] = useState<{ key: string; resolution: AssetResolution } | null>(null);

  // Already known (cache hit): available on the very first render, so there is no loading state at all.
  // Otherwise use what the effect below resolved, but only if it was resolved for this same asset.
  const resolution = peekResolved(key) ?? (fetched?.key === key ? fetched.resolution : null);

  useEffect(() => {
    if (peekResolved(key)) return;
    let active = true;

    resolveAssetUrl({ catalogId, kind, slot, name, element }).then((res) => {
      if (active) setFetched({ key, resolution: res });
    });

    return () => {
      active = false;
    };
  }, [key, catalogId, kind, slot, name, element]);

  return {
    url: resolution?.url || "",
    source: resolution?.source || "placeholder",
    loading: resolution === null,
  };
}
