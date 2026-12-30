import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, Sparkles, X } from "lucide-react";
import { prydwenService, type CountdownResult } from "@/services/prydwenService";
import type { RegionKey } from "@/domain/prydwen";
import { AssetImage } from "./AssetImage";
import { ElementBadge } from "./ElementBadge";
import { cn } from "@/lib/cn";

const REGIONS = ["auto", "asia", "america", "europe"] as const;

/**
 * Compact card for the current main banner, shown in the sidebar.
 *
 * Closing it is only for the current page view: the parent keeps that in memory, so a reload always
 * brings the card back.
 */
export function SidebarBanner({ onClose }: { onClose: () => void }) {
  const [selectedRegion, setSelectedRegion] = useState<RegionKey | "auto">("auto");
  const activePhaseInfo = useMemo(() => prydwenService.getActivePhaseData(selectedRegion), [selectedRegion]);
  const currentPhase = activePhaseInfo.currentPhase;
  const mainBanner = currentPhase.mainBanner;

  const [countdown, setCountdown] = useState<CountdownResult>(() =>
    prydwenService.calculateRegionCountdown(selectedRegion)
  );

  // Tick every second, and refresh right away when the region changes.
  useEffect(() => {
    setCountdown(prydwenService.calculateRegionCountdown(selectedRegion));
    const timer = setInterval(() => {
      setCountdown(prydwenService.calculateRegionCountdown(selectedRegion));
    }, 1000);
    return () => clearInterval(timer);
  }, [selectedRegion]);

  if (!mainBanner) return null;

  const isPhaseEnded = activePhaseInfo.currentStatus === "ended";
  const bannerTag = isPhaseEnded
    ? `v${currentPhase.version} ${currentPhase.phase.toUpperCase()} ENDED`
    : mainBanner.isDebut
    ? `v${currentPhase.version} DEBUT BANNER`
    : `v${currentPhase.version} ${currentPhase.phase.toUpperCase()} BANNER`;
  const timerLabel = activePhaseInfo.currentStatus === "upcoming" ? "Opens in" : "Closes in";

  return (
    <aside
      aria-label="Current banner"
      className="relative mt-auto shrink-0 overflow-hidden border border-[#383832] bg-[#1b1b19] p-3 text-[#fceee3]"
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-20 w-20 rounded-full bg-[#ddbf61]/12 blur-2xl" />

      {/* Tag and close */}
      <div className="relative flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1 border border-[#ddbf61]/30 bg-[#ddbf61]/15 px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-[#ddbf61]">
          <Sparkles className="h-2.5 w-2.5 shrink-0" />
          <span className="truncate">{bannerTag}</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close banner card"
          title="Close"
          className="-mr-1 shrink-0 cursor-pointer p-1 text-[#929290] transition-colors hover:text-[#e47777] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#ddbf61]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Resonator */}
      <div className="relative mt-2.5 flex items-center gap-2.5">
        <div className="relative h-14 w-12 shrink-0 overflow-hidden border border-[#ddbf61]/60 bg-[#0f0f0e]">
          <AssetImage
            catalogId={mainBanner.characterId}
            kind="resonator"
            slot="portrait"
            itemName={mainBanner.name}
            element={mainBanner.element}
            fallbackUrl={mainBanner.fallbackImage}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[#ddbf61]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h4 className="truncate text-[13px] font-extrabold">{mainBanner.name}</h4>
            <ElementBadge element={mainBanner.element} size="sm" showLabel={false} />
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#c1b9ae]">{mainBanner.title}</p>
          <p
            className="mt-0.5 truncate font-mono text-[10px] text-[#ddbf61]"
            title={`${mainBanner.signatureWeapon.name} (5\u2605 ${mainBanner.signatureWeapon.type})`}
          >
            {mainBanner.signatureWeapon.name}
          </p>
        </div>
      </div>

      {/* Countdown and region */}
      <div className="relative mt-2.5 border border-[#383832]/70 bg-[#0f0f0e]/80 p-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 font-mono text-[10px] text-[#c1b9ae]">
            <Clock className="h-3 w-3 text-[#ddbf61]" />
            {timerLabel}
          </span>
          <span className="font-mono text-[11px] font-extrabold tabular-nums text-[#ddbf61]">
            {countdown.formatted}
          </span>
        </div>
        <div className="mt-1.5 grid grid-cols-4 gap-1 border-t border-[#383832]/40 pt-1.5" role="group" aria-label="Region">
          {REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSelectedRegion(r)}
              aria-pressed={selectedRegion === r}
              className={cn(
                "cursor-pointer border py-0.5 text-center font-mono text-[8px] uppercase transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#ddbf61]",
                selectedRegion === r
                  ? "border-[#ddbf61]/40 bg-[#ddbf61]/20 font-bold text-[#ddbf61]"
                  : "border-transparent text-[#929290] hover:text-[#c1b9ae]"
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Links */}
      <div className="relative mt-2 grid grid-cols-2 gap-1.5">
        <Link
          to={`/resonators/${mainBanner.characterId.replace(/^resonator:/, "")}`}
          className="border border-[#383832] bg-[#242421] py-1.5 text-center text-[10px] font-bold text-[#c1b9ae] transition-colors hover:bg-[#30302b] hover:text-[#fceee3] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#ddbf61]"
        >
          Build guide
        </Link>
        <Link
          to="/banners"
          className="border border-[#ddbf61]/40 bg-[#ddbf61]/10 py-1.5 text-center text-[10px] font-bold text-[#ddbf61] transition-colors hover:bg-[#ddbf61]/20 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#ddbf61]"
        >
          All banners
        </Link>
      </div>
    </aside>
  );
}
