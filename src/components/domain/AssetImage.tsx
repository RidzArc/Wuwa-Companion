import * as React from "react";
import { useState } from "react";
import { useAsset } from "@/features/assets/useAsset";
import { generatePlaceholderSvg } from "@/features/assets/placeholder";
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

export function AssetImage({
  catalogId,
  kind,
  slot = "portrait",
  itemName = "Item",
  element,
  fallbackUrl,
  className,
  alt,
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

  // If loading or error, use fallbackUrl or generated placeholder directly
  const finalSrc =
    !loading && !hasError && url
      ? url
      : fallbackUrl && !hasError
      ? fallbackUrl
      : generatePlaceholderSvg({
          id: catalogId,
          name: itemName,
          kind: kind === "ui" ? "resonator" : kind,
          element,
        });

  return (
    <img
      src={finalSrc}
      alt={alt || itemName}
      onError={() => setHasError(true)}
      loading="lazy"
      className={cn("object-cover select-none", className)}
      {...props}
    />
  );
}
