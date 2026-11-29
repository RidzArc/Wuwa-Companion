import type { ElementType } from "@/domain/types";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import { cn } from "@/lib/cn";

const ELEMENT_CONFIG: Record<
  ElementType,
  { label: string; bg: string; text: string; border: string }
> = {
  Glacio: {
    label: "Glacio",
    bg: "bg-[#71c6ff]/10",
    text: "text-[#71c6ff]",
    border: "border-[#71c6ff]/30",
  },
  Fusion: {
    label: "Fusion",
    bg: "bg-[#ff6847]/10",
    text: "text-[#ff6847]",
    border: "border-[#ff6847]/30",
  },
  Electro: {
    label: "Electro",
    bg: "bg-[#c370ff]/10",
    text: "text-[#c370ff]",
    border: "border-[#c370ff]/30",
  },
  Aero: {
    label: "Aero",
    bg: "bg-[#44e29b]/10",
    text: "text-[#44e29b]",
    border: "border-[#44e29b]/30",
  },
  Spectro: {
    label: "Spectro",
    bg: "bg-[#ffe072]/10",
    text: "text-[#ffe072]",
    border: "border-[#ffe072]/30",
  },
  Havoc: {
    label: "Havoc",
    bg: "bg-[#d559a4]/10",
    text: "text-[#d559a4]",
    border: "border-[#d559a4]/30",
  },
};

const ELEMENT_BADGE_SIZES = {
  xs: { badge: "px-1 py-0.5 text-[9px]", icon: "h-3 w-3" },
  sm: { badge: "px-1.5 py-0.5 text-[10px]", icon: "h-3.5 w-3.5" },
  md: { badge: "px-1.5 py-0.5 text-[11px]", icon: "h-4 w-4" },
} as const;

export interface ElementBadgeProps {
  element: ElementType;
  size?: keyof typeof ELEMENT_BADGE_SIZES;
  showIcon?: boolean;
  showLabel?: boolean;
  className?: string;
}

export function ElementBadge({
  element,
  size = "md",
  showIcon = false,
  showLabel = true,
  className,
}: ElementBadgeProps) {
  const config = ELEMENT_CONFIG[element] ?? ELEMENT_CONFIG.Spectro;
  const sizeConfig = ELEMENT_BADGE_SIZES[size];
  const iconUrl = ELEMENT_REMOTE_ICONS[element];
  const shouldShowIcon = showIcon || !showLabel;

  return (
    <span
      title={showLabel ? undefined : config.label}
      aria-label={showLabel ? undefined : config.label}
      className={cn(
        "inline-flex items-center rounded-[3px] font-semibold border tracking-wide uppercase",
        sizeConfig.badge,
        config.bg,
        config.text,
        config.border,
        className
      )}
    >
      {shouldShowIcon && (
        <img
          src={iconUrl}
          alt=""
          aria-hidden="true"
          className={cn("object-contain shrink-0", sizeConfig.icon, showLabel && "mr-1")}
        />
      )}
      {showLabel && <span>{config.label}</span>}
    </span>
  );
}
