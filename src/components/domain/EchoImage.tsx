import { useState } from "react";
import { Disc3 } from "lucide-react";
import { cn } from "@/lib/cn";
import type { EchoCost } from "@/domain/types";

export interface EchoImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  catalogId?: string;
  iconUrl?: string;
  name?: string;
  cost?: EchoCost | number;
  className?: string;
}

const COST_ACCENTS: Record<number, string> = {
  4: "text-[#D6B66D]",
  3: "text-[#9B7BDB]",
  1: "text-[#54D6CF]",
};

export function EchoImage({
  catalogId: _catalogId,
  iconUrl,
  name,
  cost,
  className,
  alt,
  ...props
}: EchoImageProps) {
  const [hasError, setHasError] = useState(false);
  const src = !hasError && iconUrl ? iconUrl : undefined;

  if (!src) {
    return (
      <div className={cn("flex items-center justify-center bg-[#0D1117]/80 text-[#687887]", className)}>
        <Disc3 className={cn("h-1/2 w-1/2", cost ? COST_ACCENTS[cost] || "text-[#54D6CF]" : "text-[#54D6CF]")} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || name || "Echo"}
      onError={() => setHasError(true)}
      loading="lazy"
      className={cn("object-contain select-none", className)}
      {...props}
    />
  );
}
