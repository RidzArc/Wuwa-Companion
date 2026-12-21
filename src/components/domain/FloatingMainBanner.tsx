import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Clock,
  Sparkles,
  ExternalLink,
  Globe,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";
import { prydwenService, type CountdownResult } from "@/services/prydwenService";
import type { RegionKey } from "@/domain/prydwen";
import { AssetImage } from "./AssetImage";
import { ElementBadge } from "./ElementBadge";
import { cn } from "@/lib/cn";

export function FloatingMainBanner() {
  const [selectedRegion, setSelectedRegion] = useState<RegionKey | "auto">("auto");
  const activePhaseInfo = useMemo(
    () => prydwenService.getActivePhaseData(selectedRegion),
    [selectedRegion]
  );
  const currentPhase = activePhaseInfo.currentPhase;
  const mainBanner = currentPhase.mainBanner;

  const [collapsed, setCollapsed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [countdown, setCountdown] = useState<CountdownResult>(() =>
    prydwenService.calculateRegionCountdown("auto")
  );

  // Ticking countdown effect
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prydwenService.calculateRegionCountdown(selectedRegion));
    }, 1000);
    return () => clearInterval(timer);
  }, [selectedRegion]);

  if (dismissed || !mainBanner) return null;

  const isPhaseEnded = activePhaseInfo.currentStatus === "ended";
  const bannerTag = isPhaseEnded
    ? `v${currentPhase.version} ${currentPhase.phase.toUpperCase()} ENDED`
    : mainBanner.isDebut
    ? `v${currentPhase.version} DEBUT BANNER`
    : `v${currentPhase.version} ${currentPhase.phase.toUpperCase()} BANNER`;
  const timerLabel = activePhaseInfo.currentStatus === "upcoming" ? "Opening In:" : "Closing In:";

  return (
    <div className="fixed bottom-4 right-4 z-40 select-none">
      {/* COLLAPSED FLOATING PILL */}
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-2.5 px-3 py-2 border border-[#DDBF61]/40 bg-[#1B1B19]/90 text-[#FCEEE3] shadow-2xl backdrop-blur-md hover:border-[#DDBF61] hover:bg-[#242421] transition-all cursor-pointer group animate-fade-in"
          title="Expand Main Banner Countdown"
        >
          <div className="relative h-6 w-6 rounded-full overflow-hidden border border-[#DDBF61]/50 bg-[#0f0f0e] shrink-0">
            <AssetImage
              catalogId={mainBanner.characterId}
              kind="resonator"
              slot="portrait"
              itemName={mainBanner.name}
              element={mainBanner.element}
              fallbackUrl={mainBanner.fallbackImage}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold font-mono">
            <span className="text-[#DDBF61]">{mainBanner.name}</span>
            <span className="text-[#C1B9AE]">·</span>
            <span className="text-[#DDBF61]">{countdown.formatted}</span>
          </div>
          <Maximize2 className="h-3.5 w-3.5 text-[#929290] group-hover:text-[#FCEEE3] transition-colors ml-0.5" />
        </button>
      ) : (
        /* EXPANDED FLOATING CARD */
        <div className="w-[330px] sm:w-[350px]  border border-[#383832] bg-[#1B1B19]/95 p-3.5 shadow-2xl backdrop-blur-md text-[#FCEEE3] relative overflow-hidden transition-all duration-300">
          {/* Subtle Ambient Rarity Glow */}
          <div className="absolute -top-12 -right-12 h-32 w-32 rounded-full bg-[#DDBF61]/15 blur-2xl pointer-events-none" />

          {/* Top Header: Tag, Actions */}
          <div className="flex items-center justify-between pb-2 border-b border-[#383832]/50">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5  text-[10px] font-mono font-extrabold bg-[#DDBF61]/15 text-[#DDBF61] border border-[#DDBF61]/30 uppercase">
                <Sparkles className="h-2.5 w-2.5" />
                <span>{bannerTag}</span>
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="p-1  hover:bg-[#242421] text-[#C1B9AE] hover:text-[#FCEEE3] transition-colors cursor-pointer"
                title="Minimize widget"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDismissed(true)}
                className="p-1  hover:bg-[#242421] text-[#C1B9AE] hover:text-[#E47777] transition-colors cursor-pointer"
                title="Close widget"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex items-center gap-3 py-2.5">
            {/* Character Thumbnail with Gold Rarity Border */}
            <div className="relative h-16 w-14  overflow-hidden border border-[#DDBF61]/60 bg-[#0f0f0e] shrink-0 shadow-md">
              <AssetImage
                catalogId={mainBanner.characterId}
                kind="resonator"
                slot="portrait"
                itemName={mainBanner.name}
                element={mainBanner.element}
                fallbackUrl={mainBanner.fallbackImage}
                className="h-full w-full object-cover"
              />
              <div className="absolute bottom-0 inset-x-0 h-1 bg-[#DDBF61]" />
            </div>

            {/* Character & Banner Meta */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <h4 className="font-extrabold text-sm text-[#FCEEE3] truncate">
                  {mainBanner.name}
                </h4>
                <ElementBadge element={mainBanner.element} size="sm" showLabel={false} />
              </div>
              <p className="text-[11px] text-[#C1B9AE] truncate mt-0.5">
                {mainBanner.title}
              </p>
              <p className="text-[10px] text-[#DDBF61] font-mono mt-0.5">
                Weapon: {mainBanner.signatureWeapon.name} (5★ {mainBanner.signatureWeapon.type})
              </p>
            </div>
          </div>

          {/* Live Countdown & Timezone Control */}
          <div className=" border border-[#383832]/70 bg-[#0f0f0e]/80 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#C1B9AE] flex items-center gap-1 font-mono">
                <Clock className="h-3.5 w-3.5 text-[#DDBF61]" />
                <span>{timerLabel}</span>
              </span>
              <span className="font-mono font-extrabold text-xs text-[#DDBF61] tracking-wide">
                {countdown.formatted}
              </span>
            </div>

            {/* Region / Server Selector */}
            <div className="flex items-center justify-between pt-1 border-t border-[#383832]/30 text-[10px]">
              <span className="text-[#929290] flex items-center gap-1">
                <Globe className="h-3 w-3" />
                <span>Region:</span>
              </span>
              <div className="flex items-center gap-1">
                {(["auto", "asia", "america", "europe"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedRegion(r)}
                    className={cn(
                      "px-1.5 py-0.5  font-mono uppercase transition-colors cursor-pointer text-[9px]",
                      selectedRegion === r
                        ? "bg-[#DDBF61]/20 text-[#DDBF61] font-bold border border-[#DDBF61]/40"
                        : "text-[#929290] hover:text-[#C1B9AE]"
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Action Links */}
          <div className="mt-2.5 pt-2 flex items-center justify-between gap-2 text-xs">
            <Link
              to={`/resonators/${mainBanner.characterId.replace(/^resonator:/, "")}`}
              className="flex-1 text-center py-1.5 px-2  border border-[#383832] bg-[#242421] hover:bg-[#30302B] text-[11px] font-bold text-[#C1B9AE] hover:text-[#FCEEE3] transition-colors"
            >
              Kit & Build Guide
            </Link>
            <Link
              to="/banners"
              className="flex-1 text-center py-1.5 px-2  border border-[#DDBF61]/40 bg-[#DDBF61]/10 hover:bg-[#DDBF61]/20 text-[11px] font-bold text-[#DDBF61] transition-colors inline-flex items-center justify-center gap-1"
            >
              <span>All Banners</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
