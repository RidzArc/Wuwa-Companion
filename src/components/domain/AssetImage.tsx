import * as React from "react";
import { useState } from "react";
import { useAsset } from "@/features/assets/useAsset";
import { generatePlaceholderSvg } from "@/features/assets/placeholder";
import { isImageLoaded, markImageLoaded } from "@/features/assets/assetCache";
import { isTagCdnUrl, toTagMirror } from "@/services/tagCatalogService";
import type { AssetKind, AssetSlot } from "@/features/assets/resolver";
import type { ElementType } from "@/domain/types";
import { cn } from "@/lib/cn";

export interface AssetImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  catalogId: string;
  kind: AssetKind;
  slot?: AssetSlot;
  itemName?: string;
  element?: ElementType;
  fallbackUrl?: string;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function AssetImage({
  catalogId,
  kind,
  slot = "portrait",
  itemName = "Item",
  element,
  fallbackUrl,
  className,
  alt,
  onLoad,
  onError,
  ...props
}: AssetImageProps) {
  const { url, loading } = useAsset({
    catalogId,
    kind,
    slot,
    name: itemName,
    element,
  });

  const [hasError, setHasError] = useState(false);
  const [mirrorTried, setMirrorTried] = useState(false);

  // Resolved URL first, then the caller's fallback while we are still working it out.
  const src =
    !loading && !hasError && url ? url : fallbackUrl && !hasError ? fallbackUrl : null;

  // Still resolving and nothing to show yet: a quiet block instead of the generated placeholder,
  // so the user never sees a "wrong" picture flash by.
  if (!src && loading && !hasError) {
    return <span aria-hidden="true" className={cn("block bg-[#242421]", className)} />;
  }

  const finalSrc =
    src ??
    generatePlaceholderSvg({
      id: catalogId,
      name: itemName,
      kind: kind === "ui" ? "resonator" : kind,
      element,
    });

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const img = e.currentTarget;
    const current = img.currentSrc || img.src;
    // Only fade pictures that were not already in the browser cache (first ever view).
    if (!isImageLoaded(current) && !prefersReducedMotion()) {
      img.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    }
    markImageLoaded(current);
    markImageLoaded(finalSrc);
    onLoad?.(e);
  };

  return (
    <img
      src={finalSrc}
      alt={alt || itemName}
      onLoad={handleLoad}
      onError={(e) => {
        const current = e.currentTarget.currentSrc || e.currentTarget.src;
        // TAG jsDelivr can rate-limit; retry once via the raw GitHub mirror.
        if (!mirrorTried && isTagCdnUrl(current)) {
          setMirrorTried(true);
          e.currentTarget.src = toTagMirror(current);
          return;
        }
        setHasError(true);
        onError?.(e);
      }}
      loading="lazy"
      decoding="async"
      className={cn("object-cover select-none", className)}
      {...props}
    />
  );
}
