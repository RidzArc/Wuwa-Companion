import * as React from "react";
import { Star, Clock, Sparkles, Award, Trash2 } from "lucide-react";
import type { ResonatorInstance, CharacterCatalogItem, BuildStatus } from "@/domain/types";
import { AssetImage } from "./AssetImage";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import { cn } from "@/lib/cn";

export interface ResonatorCardProps {
  instance: ResonatorInstance;
  catalogItem: CharacterCatalogItem;
  onToggleFavorite?: (id: string, e: React.MouseEvent) => void;
  onRemove?: (id: string, e: React.MouseEvent) => void;
  onClick?: () => void;
  className?: string;
}

function StatusBanner({ status }: { status: BuildStatus }) {
  switch (status) {
    case "Optimized":
      return (
        <div className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#D6B66D]/60 bg-[#0D1117]/90 py-1 px-2 shadow-xs backdrop-blur-xs">
          <Sparkles className="h-3 w-3 text-[#D6B66D]" />
          <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-[#D6B66D] uppercase">
            OPTIMIZED
          </span>
        </div>
      );
    case "Recommended":
      return (
        <div className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#54D6CF]/60 bg-[#0D1117]/90 py-1 px-2 shadow-xs backdrop-blur-xs">
          <Award className="h-3 w-3 text-[#54D6CF]" />
          <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-[#54D6CF] uppercase">
            RECOMMENDED
          </span>
        </div>
      );
    case "In Progress":
    default:
      return (
        <div className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#E5B76D]/60 bg-[#0D1117]/90 py-1 px-2 shadow-xs backdrop-blur-xs">
          <Clock className="h-3 w-3 text-[#E5B76D]" />
          <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-[#E5B76D] uppercase">
            IN PROGRESS
          </span>
        </div>
      );
  }
}

export function ResonatorCard({
  instance,
  catalogItem,
  onToggleFavorite,
  onRemove,
  onClick,
  className,
}: ResonatorCardProps) {
  const isFiveStar = catalogItem.rarity >= 5;
  const elementIconUrl = ELEMENT_REMOTE_ICONS[catalogItem.element];

  return (
    <div
      onClick={onClick}
      className={cn(
        "group flex flex-col transition-all duration-200 cursor-pointer select-none",
        className
      )}
    >
      {/* 1. Main Portrait Framing (Rounded Container) */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[8px] border border-[#2B3946] bg-[#151C25] transition-all duration-300 group-hover:border-[#54D6CF]/70 group-hover:shadow-lg">
        {/* Character Portrait Media */}
        <AssetImage
          catalogId={catalogItem.id}
          kind="resonator"
          slot="portrait"
          itemName={catalogItem.name}
          element={catalogItem.element}
          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
        />

        {/* Top-Left: Favorite & Actions */}
        <div className="absolute top-2 left-2 flex items-center gap-1 z-10">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(instance.id, e);
              }}
              title={instance.favorite ? "Unmark Favorite" : "Mark as Favorite"}
              className="flex h-5 w-5 items-center justify-center rounded-[3px] bg-[#0D1117]/70 text-[#A1AFBC] hover:text-[#D6B66D] transition-colors border border-[#2B3946]/50 cursor-pointer"
            >
              <Star
                className={cn(
                  "h-3 w-3",
                  instance.favorite && "fill-[#D6B66D] text-[#D6B66D]"
                )}
              />
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove(instance.id, e);
              }}
              title="Remove from roster"
              className="opacity-0 group-hover:opacity-100 flex h-5 w-5 items-center justify-center rounded-[3px] bg-[#0D1117]/80 text-[#687887] hover:text-[#E47777] hover:bg-[#E47777]/20 transition-all border border-[#2B3946]/50 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Top-Right: Element Logo Badge */}
        {elementIconUrl && (
          <div
            title={catalogItem.element}
            className="absolute top-2 right-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-[#0D1117]/85 border border-[#2B3946] shadow-sm backdrop-blur-xs p-1"
          >
            <img
              src={elementIconUrl}
              alt={catalogItem.element}
              className="h-4 w-4 object-contain filter drop-shadow-[0_0_2px_rgba(255,255,255,0.4)]"
            />
          </div>
        )}

        {/* Bottom Overlay: Character Progress Banner */}
        <div className="absolute bottom-2.5 left-2 right-2 z-10">
          <StatusBanner status={instance.buildStatus} />
        </div>

        {/* Rarity Bottom Line */}
        <div
          className={cn(
            "absolute bottom-0 left-0 right-0 h-[3.5px]",
            isFiveStar
              ? "bg-gradient-to-r from-[#D6B66D]/80 via-[#FFE072] to-[#D6B66D]/80 shadow-[0_0_6px_rgba(214,182,109,0.6)]"
              : "bg-gradient-to-r from-[#A855F7]/80 via-[#C084FC] to-[#A855F7]/80 shadow-[0_0_6px_rgba(168,85,247,0.6)]"
          )}
        />
      </div>

      {/* 2. Character Name Below Card */}
      <div className="pt-2 pb-0.5 text-center">
        <h4 className="text-xs sm:text-sm font-semibold text-[#F0F3F6] truncate tracking-wide group-hover:text-[#54D6CF] transition-colors">
          {catalogItem.name}
        </h4>
      </div>
    </div>
  );
}
