import { useState, useEffect } from "react";
import { resolveAssetUrl, type AssetKind, type AssetSlot, type AssetResolution } from "./resolver";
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
  const [resolution, setResolution] = useState<AssetResolution | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      const res = await resolveAssetUrl({
        catalogId,
        kind,
        slot,
        name,
        element,
      });
      if (active) {
        setResolution(res);
        setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [catalogId, kind, slot, name, element]);

  return {
    url: resolution?.url || "",
    source: resolution?.source || "placeholder",
    loading,
  };
}
