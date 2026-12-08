import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Sparkles,
  Clock,
  Globe,
  ExternalLink,
  Calendar,
  ChevronRight,
  Sword,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService, type CountdownResult } from "@/services/prydwenService";
import type { RegionKey, PrydwenPhaseData, PhaseStatus } from "@/domain/prydwen";
import { accountDb } from "@/data/db/accountDb";
import { cn } from "@/lib/cn";

const ELEMENT_THEME: Record<
  string,
  {
    border: string;
    glow: string;
    frame: string;
    badge: string;
    tag: string;
    bgGradient: string;
  }
> = {
  Spectro: {
    border: "border-[#D6B66D]/50",
    glow: "bg-[#D6B66D]/10",
    frame: "border-[#D6B66D]",
    badge: "bg-[#D6B66D]",
    tag: "text-[#D6B66D]",
    bgGradient: "bg-gradient-to-r from-[#181F2A] via-[#1C2632] to-[#151C25]",
  },
  Havoc: {
    border: "border-[#A87FFB]/50",
    glow: "bg-[#A87FFB]/10",
    frame: "border-[#A87FFB]",
    badge: "bg-[#A87FFB]",
    tag: "text-[#C9A8FF]",
    bgGradient: "bg-gradient-to-r from-[#1C182A] via-[#211B34] to-[#151C25]",
  },
  Glacio: {
    border: "border-[#54D6CF]/50",
    glow: "bg-[#54D6CF]/10",
    frame: "border-[#54D6CF]",
    badge: "bg-[#54D6CF]",
    tag: "text-[#54D6CF]",
    bgGradient: "bg-gradient-to-r from-[#141F28] via-[#182632] to-[#151C25]",
  },
  Aero: {
    border: "border-[#70C99B]/50",
    glow: "bg-[#70C99B]/10",
    frame: "border-[#70C99B]",
    badge: "bg-[#70C99B]",
    tag: "text-[#70C99B]",
    bgGradient: "bg-gradient-to-r from-[#14241C] via-[#182C22] to-[#151C25]",
  },
  Electro: {
    border: "border-[#9B7BFF]/50",
    glow: "bg-[#9B7BFF]/10",
    frame: "border-[#9B7BFF]",
    badge: "bg-[#9B7BFF]",
    tag: "text-[#9B7BFF]",
    bgGradient: "bg-gradient-to-r from-[#1A1828] via-[#201C30] to-[#151C25]",
  },
  Fusion: {
    border: "border-[#FF6B6B]/50",
    glow: "bg-[#FF6B6B]/10",
    frame: "border-[#FF6B6B]",
    badge: "bg-[#FF6B6B]",
    tag: "text-[#FF8E8E]",
    bgGradient: "bg-gradient-to-r from-[#261818] via-[#301C1C] to-[#151C25]",
  },
};

interface PhaseConveneSectionProps {
  id: string;
  phaseData: PrydwenPhaseData;
  status: PhaseStatus;
  selectedRegion: RegionKey | "auto";
  onSelectRegion: (r: RegionKey | "auto") => void;
  ownedIdSet: Set<string>;
}

function PhaseConveneSection({
  id,
  phaseData,
  status,
  selectedRegion,
  onSelectRegion,
  ownedIdSet,
}: PhaseConveneSectionProps) {
  const main = phaseData.mainBanner;

  const isLive = status === "active";
  const isEnded = status === "ended";
  const isUpcoming = status === "upcoming";

  // Resolve countdown target date dynamically based on region configuration
  const effectiveRegion =
    selectedRegion === "auto" ? prydwenService.detectUserRegion() : selectedRegion;
  const regionConfig = phaseData.regions?.[effectiveRegion];

  const targetIso = useMemo(() => {
    if (isUpcoming && regionConfig?.startDateIso) {
      return regionConfig.startDateIso;
    }
    if (isLive && regionConfig?.endDateIso) {
      return regionConfig.endDateIso;
    }
    return "";
  }, [isUpcoming, isLive, regionConfig]);

  const [countdown, setCountdown] = useState<CountdownResult>(() =>
    targetIso
      ? prydwenService.calculateCountdown(targetIso, isUpcoming)
      : {
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          remainingMs: 0,
          formatted: isEnded ? "Convene Ended" : isUpcoming ? "Starts Soon" : "Active",
          isEnded: true,
        }
  );

  useEffect(() => {
    if (!targetIso || isEnded) return;
    const timer = setInterval(() => {
      setCountdown(prydwenService.calculateCountdown(targetIso, isUpcoming));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetIso, isUpcoming, isEnded]);

  const timerLabel = isUpcoming ? "Starts In:" : isEnded ? "Convene Status:" : "Time Remaining:";

  // Dynamic Tier placement lookup from Prydwen Tier List
  const tierData = useMemo(() => prydwenService.getTierList(), []);
  const tierCharacter = useMemo(() => {
    const chars = tierData.modes?.toa?.characters || [];
    return chars.find(
      (c) =>
        c.characterId.toLowerCase() === main.characterId.toLowerCase() ||
        c.name.toLowerCase() === main.name.toLowerCase()
    );
  }, [tierData, main]);
  const tierPlacementLabel = tierCharacter ? `Prydwen Placement (${tierCharacter.tier})` : "View Tier List";

  // Dynamic element styling from element theme lookup
  const elementTheme = ELEMENT_THEME[main.element] || ELEMENT_THEME.Spectro;
  const bannerArtUrl =
    main.bannerImage ||
    (main.image && (main.image.includes("bannners") || main.image.includes("generic"))
      ? main.image
      : undefined);
  const badgeText = isEnded
    ? "CONVENE ENDED"
    : isUpcoming
    ? "NEXT FEATURED 5★"
    : main.isDebut
    ? "NEW DEBUT 5★"
    : "FEATURED 5★";

  const badgeBg = isEnded
    ? "bg-[#2B3946] text-[#A1AFBC] border border-[#3E4F61]"
    : elementTheme.badge;

  const cardBorder = isEnded ? "border-[#2B3946]" : elementTheme.border;
  const cardGradient = isEnded
    ? "bg-gradient-to-r from-[#11151C] via-[#141B23] to-[#0E1217]"
    : elementTheme.bgGradient;

  return (
    <section id={id} className="space-y-6 scroll-mt-6">
      {/* SECTION HEADER BADGE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#2B3946]/50 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            {isLive && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#54D6CF] opacity-75" />
            )}
            <span
              className={cn(
                "relative inline-flex rounded-full h-2 w-2",
                isLive ? "bg-[#54D6CF]" : isUpcoming ? "bg-[#D6B66D]" : "bg-[#687887]"
              )}
            />
          </span>
          <span
            className={cn(
              "text-xs font-bold uppercase tracking-wider font-mono",
              isEnded ? "text-[#8896A6]" : elementTheme.tag
            )}
          >
            Version {phaseData.version} · {phaseData.phase}
          </span>
          <span className="text-xs text-[#687887]">·</span>
          <span
            className={cn(
              "text-xs font-semibold",
              isLive ? "text-[#54D6CF]" : isUpcoming ? "text-[#D6B66D]" : "text-[#8896A6]"
            )}
          >
            {isLive ? "Currently Live" : isUpcoming ? "Upcoming Convene" : "Convene Ended"}
          </span>
        </div>

        <div className="text-xs text-[#687887] font-mono">
          <span>
            {phaseData.startDate} – {phaseData.endDate}
          </span>
        </div>
      </div>

      {/* FEATURED MAIN BANNER SPOTLIGHT */}
      <div className={cn("rounded-[10px] border p-5 shadow-xl relative overflow-hidden transition-all", cardBorder, cardGradient)}>
        {!isEnded && (
          <div className={cn("absolute top-0 right-0 w-96 h-96 rounded-full blur-3xl pointer-events-none", elementTheme.glow)} />
        )}

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Hero Widescreen Banner (16:9) or Portrait Art Preview Fallback */}
          {bannerArtUrl ? (
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div
                className={cn(
                  "relative aspect-[16/9] w-full rounded-[8px] overflow-hidden border-2 bg-[#0D1117] shadow-2xl group",
                  isEnded ? "border-[#3A4959] opacity-80" : elementTheme.frame
                )}
              >
                <img
                  src={bannerArtUrl}
                  alt={`${main.name} Banner`}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  loading="lazy"
                />
                <div
                  className={cn(
                    "absolute top-3 left-3 px-2.5 py-1 rounded text-[11px] font-black font-mono uppercase shadow-lg tracking-wider",
                    badgeBg,
                    isEnded ? "text-[#A1AFBC]" : "text-[#0D1117]"
                  )}
                >
                  {badgeText}
                </div>
                <div className="absolute bottom-0 inset-x-0 px-3.5 py-2 bg-gradient-to-t from-[#0D1117]/95 via-[#0D1117]/75 to-transparent flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F0F3F6] truncate drop-shadow-md">
                    Signature: {main.signatureWeapon.name}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-mono font-bold drop-shadow-md",
                      isEnded ? "text-[#8896A6]" : elementTheme.tag
                    )}
                  >
                    5★ {main.signatureWeapon.type}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-4 flex justify-center">
              <div
                className={cn(
                  "relative aspect-[3/4] w-48 sm:w-56 rounded-[8px] overflow-hidden border-2 bg-[#0D1117] shadow-2xl",
                  isEnded ? "border-[#3A4959] opacity-80" : elementTheme.frame
                )}
              >
                <AssetImage
                  catalogId={main.characterId}
                  kind="resonator"
                  slot="portrait"
                  itemName={main.name}
                  element={main.element}
                  fallbackUrl={main.fallbackImage}
                  className="h-full w-full object-cover"
                />
                <div
                  className={cn(
                    "absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase shadow-sm",
                    badgeBg,
                    isEnded ? "text-[#A1AFBC]" : "text-[#0D1117]"
                  )}
                >
                  {badgeText}
                </div>
                <div className="absolute bottom-0 inset-x-0 p-2.5 bg-gradient-to-t from-[#0D1117] via-[#0D1117]/80 to-transparent">
                  <span className="text-xs font-bold text-[#F0F3F6] block truncate">
                    {main.signatureWeapon.name}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-mono",
                      isEnded ? "text-[#8896A6]" : elementTheme.tag
                    )}
                  >
                    Signature 5★ {main.signatureWeapon.type}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Banner Details & Live Timers */}
          <div className={cn(bannerArtUrl ? "lg:col-span-5" : "lg:col-span-8", "space-y-4")}>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "text-xs font-bold font-mono uppercase tracking-wider",
                    isEnded ? "text-[#8896A6]" : elementTheme.tag
                  )}
                >
                  FEATURED EVENT CONVENE
                </span>
                <span className="text-xs text-[#A1AFBC]">·</span>
                <span className="text-xs text-[#A1AFBC] font-mono">{phaseData.phase}</span>
                <span className="text-xs text-[#A1AFBC]">·</span>
                <span className="text-xs text-[#687887] font-mono">
                  {phaseData.startDate} – {phaseData.endDate}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F0F3F6] tracking-tight">
                {main.name}
              </h2>
              {main.title && (
                <p className="text-xs text-[#54D6CF] font-medium">"{main.title}"</p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <ElementBadge element={main.element} />
                <span className="text-xs text-[#A1AFBC] font-mono">5★ {main.weaponType}</span>
                {ownedIdSet.has(main.characterId) ? (
                  <span className="px-2 py-0.5 rounded bg-[#70C99B]/15 text-[#70C99B] border border-[#70C99B]/30 text-[10px] font-bold font-mono">
                    ✓ In Your Roster
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-[#E5B76D]/15 text-[#E5B76D] border border-[#E5B76D]/30 text-[10px] font-bold font-mono">
                    Not Owned
                  </span>
                )}
              </div>
            </div>

            <p className="text-xs text-[#D8E1E8] leading-relaxed max-w-2xl">
              {main.briefDescription}
            </p>

            {/* Live Countdown / Ended Clock Card */}
            <div className="rounded-[8px] border border-[#2B3946] bg-[#0D1117]/90 p-3.5 max-w-xl space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#A1AFBC]">
                  <Clock
                    className={cn(
                      "h-4 w-4",
                      isLive ? "text-[#54D6CF]" : isUpcoming ? "text-[#D6B66D]" : "text-[#687887]"
                    )}
                  />
                  <span className="font-semibold text-[#F0F3F6]">{timerLabel}</span>
                </div>
                <div
                  className={cn(
                    "font-mono text-base font-extrabold tracking-wider",
                    isLive ? "text-[#54D6CF]" : isUpcoming ? "text-[#D6B66D]" : "text-[#8896A6]"
                  )}
                >
                  {isEnded ? "Convene Ended" : countdown.formatted}
                </div>
              </div>

              {/* Timezone Switcher or End date record */}
              <div className="flex items-center justify-between pt-2 border-t border-[#2B3946]/50 text-xs">
                <span className="text-[11px] text-[#687887] flex items-center gap-1 font-mono">
                  <Globe className="h-3.5 w-3.5" />
                  <span>
                    {isEnded ? `Ended on ${phaseData.endDate}` : `Server Zone:`}
                  </span>
                </span>
                {!isEnded && (
                  <div className="flex items-center gap-1.5">
                    {(["auto", "asia", "america", "europe"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => onSelectRegion(r)}
                        className={cn(
                          "px-2 py-1 rounded font-mono uppercase text-[10px] transition-colors cursor-pointer",
                          selectedRegion === r
                            ? "bg-[#54D6CF]/20 text-[#54D6CF] font-bold border border-[#54D6CF]/40"
                            : "bg-[#151C25] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
                        )}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to={`/resonators/${main.characterId.replace(/^resonator:/, "")}`}>
                <Button variant="primary" size="sm" className="text-xs">
                  <span>View {main.name} Build & Kit</span>
                  <ExternalLink className="h-3.5 w-3.5 ml-1" />
                </Button>
              </Link>
              <Link to="/tier-list">
                <Button variant="secondary" size="sm" className="text-xs">
                  <span>{tierPlacementLabel}</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* RERUN BANNERS & 4★ RATE-UPS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Reruns Section */}
        <Card className="border-[#2B3946] bg-[#151C25]">
          <CardHeader>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#A87FFB]" />
              <span>
                {phaseData.phase} {isEnded ? "Past" : isUpcoming ? "Upcoming" : "Live"} Rerun Convenes (5★)
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {phaseData.rerunBanners.map((b) => (
              <div
                key={b.characterId}
                className="flex items-center justify-between p-3 rounded-[6px] border border-[#2B3946] bg-[#0D1117] hover:border-[#54D6CF]/50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-12 w-10 rounded-[4px] overflow-hidden border border-[#D6B66D]/50 bg-[#151C25] shrink-0">
                    <AssetImage
                      catalogId={b.characterId}
                      kind="resonator"
                      slot="portrait"
                      itemName={b.name}
                      element={b.element}
                      fallbackUrl={b.fallbackImage}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-xs text-[#F0F3F6] truncate">{b.name}</h4>
                      <ElementBadge element={b.element} size="sm" showLabel={false} />
                    </div>
                    <p className="text-[10px] text-[#A1AFBC] truncate mt-0.5">
                      Weapon: {b.signatureWeapon.name} (5★ {b.signatureWeapon.type})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {ownedIdSet.has(b.characterId) ? (
                    <span className="text-[10px] font-mono text-[#70C99B] font-bold">Acquired</span>
                  ) : (
                    <span className="text-[10px] font-mono text-[#687887]">Not Owned</span>
                  )}
                  <Link
                    to={`/resonators/${b.characterId.replace(/^resonator:/, "")}`}
                    className="p-1 text-[#54D6CF] hover:underline text-[11px]"
                  >
                    Guide →
                  </Link>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* 4★ Rate-Up Resonators */}
        <Card className="border-[#2B3946] bg-[#151C25]">
          <CardHeader>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#54D6CF]" />
              <span>
                {phaseData.phase} {isEnded ? "Past" : isUpcoming ? "Upcoming" : "Live"} 4★ Rate-Up Resonators
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {phaseData.fourStars.map((r) => (
              <div
                key={r.characterId}
                className="flex items-center justify-between p-3 rounded-[6px] border border-[#2B3946] bg-[#0D1117] hover:border-[#54D6CF]/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-12 w-10 rounded-[4px] overflow-hidden border border-[#A87FFB]/50 bg-[#151C25] shrink-0">
                    <AssetImage
                      catalogId={r.characterId}
                      kind="resonator"
                      slot="portrait"
                      itemName={r.name}
                      element={r.element}
                      fallbackUrl={r.image}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-xs text-[#F0F3F6]">{r.name}</h4>
                      <ElementBadge element={r.element} size="sm" showLabel={false} />
                    </div>
                    <p className="text-[10px] text-[#A1AFBC]">
                      4★ {r.weaponType} · High rate-up probability
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {ownedIdSet.has(r.characterId) ? (
                    <span className="text-[10px] font-mono text-[#70C99B] font-bold">Acquired</span>
                  ) : (
                    <span className="text-[10px] font-mono text-[#687887]">Not Owned</span>
                  )}
                  <Link
                    to={`/resonators/${r.characterId.replace(/^resonator:/, "")}`}
                    className="p-1 text-[#54D6CF] hover:underline text-[11px]"
                  >
                    Guide →
                  </Link>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* PHASE WEAPON CONVENES */}
      {phaseData.weaponBanners && (
        <Card className="border-[#2B3946] bg-[#151C25]/80 overflow-hidden">
          <CardHeader className="border-b border-[#2B3946]/50 pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Sword className="h-4 w-4 text-[#D6B66D]" />
                <span>
                  {phaseData.phase} Weapon Convenes ({isEnded ? "Ended" : isUpcoming ? "Upcoming" : "Live"})
                </span>
              </CardTitle>
              <span className="text-[10px] font-mono font-bold text-[#A1AFBC] uppercase tracking-wider">
                Weapon Pity: 80 · 100% Guaranteed Featured Choice
              </span>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Featured 5★ Weapon */}
              <div className="rounded-[8px] border border-[#D6B66D]/60 bg-[#0D1117] p-3.5 flex items-center gap-3 relative overflow-hidden group hover:border-[#D6B66D] transition-colors">
                <div className="h-14 w-14 rounded-[6px] bg-[#151C25] border border-[#D6B66D] p-1.5 shrink-0 flex items-center justify-center overflow-hidden shadow-md">
                  <img
                    src={phaseData.weaponBanners.featuredWeapon.icon}
                    alt={phaseData.weaponBanners.featuredWeapon.name}
                    className="h-full w-full object-contain group-hover:scale-105 transition-transform"
                    loading="lazy"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold font-mono bg-[#D6B66D] text-[#0D1117] uppercase">
                      5★ FEATURED
                    </span>
                    <span className="text-[10px] text-[#A1AFBC] font-mono">
                      {phaseData.weaponBanners.featuredWeapon.type}
                    </span>
                  </div>
                  <h4 className="text-sm font-extrabold text-[#F0F3F6] truncate mt-0.5">
                    {phaseData.weaponBanners.featuredWeapon.name}
                  </h4>
                  <p className="text-[10px] text-[#D6B66D] font-mono truncate">
                    Signature: {phaseData.weaponBanners.featuredWeapon.featuredForResonator}
                  </p>
                </div>
              </div>

              {/* Rerun 5★ Weapons */}
              {phaseData.weaponBanners.rerunWeapons.map((rw) => (
                <div
                  key={rw.weaponId}
                  className="rounded-[8px] border border-[#2B3946] bg-[#0D1117] p-3.5 flex items-center gap-3 relative overflow-hidden group hover:border-[#54D6CF]/50 transition-colors"
                >
                  <div className="h-14 w-14 rounded-[6px] bg-[#151C25] border border-[#2B3946] p-1.5 shrink-0 flex items-center justify-center overflow-hidden">
                    <img
                      src={rw.icon}
                      alt={rw.name}
                      className="h-full w-full object-contain group-hover:scale-105 transition-transform"
                      loading="lazy"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold font-mono bg-[#1C2632] text-[#A1AFBC] border border-[#2B3946] uppercase">
                        5★ RERUN
                      </span>
                      <span className="text-[10px] text-[#A1AFBC] font-mono">{rw.type}</span>
                    </div>
                    <h4 className="text-sm font-extrabold text-[#F0F3F6] truncate mt-0.5">
                      {rw.name}
                    </h4>
                    <p className="text-[10px] text-[#54D6CF] font-mono truncate">
                      Signature: {rw.featuredForResonator}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* 4★ Weapon Rate-ups */}
            <div className="pt-2 border-t border-[#2B3946]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[11px] text-[#687887] font-mono font-bold uppercase">
                Featured 4★ Weapon Rate-Ups:
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {phaseData.weaponBanners.fourStars.map((w4) => (
                  <div
                    key={w4.weaponId}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#0D1117] border border-[#2B3946]"
                  >
                    {w4.icon && (
                      <img src={w4.icon} alt={w4.name} className="h-4 w-4 object-contain" />
                    )}
                    <span className="text-[11px] font-bold text-[#F0F3F6]">{w4.name}</span>
                    <span className="text-[9px] text-[#A1AFBC] font-mono">({w4.type})</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </section>
  );
}

export function BannersPage() {
  const [banners] = useState(() => prydwenService.getBanners());
  const [selectedRegion, setSelectedRegion] = useState<RegionKey | "auto">("auto");

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId));

  // Dynamically resolve phases with the active phase prioritized to the top
  const activePhaseInfo = useMemo(
    () => prydwenService.getActivePhaseData(selectedRegion),
    [selectedRegion]
  );
  const orderedPhases = activePhaseInfo.orderedPhases;

  // Smooth scroll support when landing via hash anchor (e.g. #phase-1, #phase-2, #special-reverbs)
  useEffect(() => {
    const hash = window.location.hash;
    if (hash) {
      const el = document.querySelector(hash);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 100);
      }
    }
  }, []);

  function scrollToSection(id: string) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <PageContainer maxWidth="wide">
      {/* PAGE HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2B3946] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl md:text-2xl font-extrabold text-[#F0F3F6] tracking-tight">
              Banners & Convenes Hub
            </h1>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-[#D6B66D]/15 text-[#D6B66D] border border-[#D6B66D]/30 uppercase">
              Prydwen v{banners.version}
            </span>
          </div>
          <p className="text-xs text-[#A1AFBC] mt-0.5">
            Active and upcoming character & weapon convenes, special selective reverbs, live countdowns, and roster pull evaluation.
          </p>
        </div>
      </div>

      {/* QUICK JUMP ANCHOR PILLS */}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-mono">
        <span className="text-[#687887]">Quick Jump:</span>
        {orderedPhases.map((p) => {
          const isLive = p.status === "active";
          const isEnded = p.status === "ended";
          const label = isLive
            ? `${p.phaseData.phase} (Active)`
            : isEnded
            ? `${p.phaseData.phase} (Ended)`
            : `${p.phaseData.phase} (Upcoming)`;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => scrollToSection(p.id)}
              className={cn(
                "px-2.5 py-1 rounded-[5px] border transition-colors cursor-pointer flex items-center gap-1 font-bold",
                isLive
                  ? "bg-[#111720] border-[#54D6CF]/40 text-[#54D6CF] hover:bg-[#54D6CF]/10"
                  : isEnded
                  ? "bg-[#111720] border-[#2B3946] text-[#687887] hover:text-[#A1AFBC]"
                  : "bg-[#111720] border-[#D6B66D]/40 text-[#D6B66D] hover:bg-[#D6B66D]/10"
              )}
            >
              <span>{label}</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          );
        })}

        {(banners.starpathReverb || banners.tideforgeReverb) && (
          <button
            type="button"
            onClick={() => scrollToSection("special-reverbs")}
            className="px-2.5 py-1 rounded-[5px] bg-[#111720] border border-[#A87FFB]/40 text-[#C9A8FF] hover:bg-[#A87FFB]/10 transition-colors cursor-pointer flex items-center gap-1 font-bold"
          >
            <span>Special Reverbs</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        )}

        <button
          type="button"
          onClick={() => scrollToSection("teased-banners")}
          className="px-2.5 py-1 rounded-[5px] bg-[#111720] border border-[#2B3946] text-[#A1AFBC] hover:text-[#F0F3F6] hover:border-[#A1AFBC]/50 transition-colors cursor-pointer flex items-center gap-1"
        >
          <span>Teased Lineup</span>
          <ChevronRight className="h-3 w-3" />
        </button>
      </div>

      {/* DYNAMIC ORDERED PHASE SECTIONS: CURRENT ACTIVE IS AT THE TOP */}
      {orderedPhases.map((p) => (
        <PhaseConveneSection
          key={p.id}
          id={p.id}
          phaseData={p.phaseData}
          status={p.status}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
          ownedIdSet={ownedIdSet}
        />
      ))}

      {/* STARPATH REVERB II & THE TIDEFORGE REVERB II HUB */}
      {(banners.starpathReverb || banners.tideforgeReverb) && (
        <section id="special-reverbs" className="space-y-4 pt-4 border-t border-[#2B3946] scroll-mt-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 bg-[#D6B66D] inline-block rounded-xs" />
              <h2 className="text-lg md:text-xl font-extrabold text-[#F0F3F6] tracking-tight uppercase">
                Special Selective Convenes
              </h2>
            </div>
            <p className="text-xs text-[#A1AFBC]">
              Selective rate-up convenes active throughout Version {banners.version} ({banners.startDate} – {banners.phase2?.endDate || banners.endDate}). Swap target at any time.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* STARPATH REVERB II */}
            {banners.starpathReverb && (
              <Card className="border-[#D6B66D]/50 bg-gradient-to-b from-[#181D26] to-[#12161D] shadow-lg overflow-hidden">
                {banners.starpathReverb.bannerImage && (
                  <div className="relative aspect-[21/9] w-full overflow-hidden border-b border-[#2B3946]/50 bg-[#0D1117]">
                    <img
                      src={banners.starpathReverb.bannerImage}
                      alt={banners.starpathReverb.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#181D26] via-transparent to-transparent opacity-75" />
                  </div>
                )}
                <CardHeader className="border-b border-[#2B3946]/50 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#F0F3F6]">
                      <Sparkles className="h-4 w-4 text-[#D6B66D]" />
                      <span>{banners.starpathReverb.name}</span>
                    </CardTitle>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#D6B66D]/15 text-[#D6B66D] border border-[#D6B66D]/30 uppercase">
                      5★ Resonator Select
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A1AFBC] mt-1">
                    {banners.starpathReverb.description}
                  </p>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {banners.starpathReverb.items.map((item) => (
                      <div
                        key={item.characterId}
                        className="rounded-[8px] border border-[#2B3946] bg-[#0D1117] p-2 flex flex-col justify-between space-y-2 hover:border-[#54D6CF]/60 transition-colors"
                      >
                        <div className="relative aspect-[4/5] w-full rounded-[6px] overflow-hidden bg-[#151C25]">
                          <AssetImage
                            catalogId={item.characterId}
                            kind="resonator"
                            slot="portrait"
                            itemName={item.name}
                            element={item.element}
                            fallbackUrl={item.fallbackImage}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-[#F0F3F6] truncate">{item.name}</span>
                            <ElementBadge element={item.element} size="sm" showLabel={false} />
                          </div>
                          <span className="text-[10px] text-[#687887] font-mono block truncate">
                            5★ {item.weaponType}
                          </span>
                          <div className="pt-1 border-t border-[#2B3946]/40 flex items-center justify-between text-[10px]">
                            {ownedIdSet.has(item.characterId) ? (
                              <span className="text-[#70C99B] font-mono font-bold">Acquired</span>
                            ) : (
                              <span className="text-[#687887] font-mono">Not Owned</span>
                            )}
                            <Link
                              to={`/resonators/${item.characterId.replace(/^resonator:/, "")}`}
                              className="text-[#54D6CF] hover:underline"
                            >
                              Guide →
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* THE TIDEFORGE REVERB II */}
            {banners.tideforgeReverb && (
              <Card className="border-[#54D6CF]/50 bg-gradient-to-b from-[#181D26] to-[#12161D] shadow-lg overflow-hidden">
                {banners.tideforgeReverb.bannerImage && (
                  <div className="relative aspect-[21/9] w-full overflow-hidden border-b border-[#2B3946]/50 bg-[#0D1117]">
                    <img
                      src={banners.tideforgeReverb.bannerImage}
                      alt={banners.tideforgeReverb.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#181D26] via-transparent to-transparent opacity-75" />
                  </div>
                )}
                <CardHeader className="border-b border-[#2B3946]/50 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#F0F3F6]">
                      <Sword className="h-4 w-4 text-[#54D6CF]" />
                      <span>{banners.tideforgeReverb.name}</span>
                    </CardTitle>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#54D6CF]/15 text-[#54D6CF] border border-[#54D6CF]/30 uppercase">
                      5★ Weapon Select
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A1AFBC] mt-1">
                    {banners.tideforgeReverb.description}
                  </p>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {banners.tideforgeReverb.items.map((item) => (
                      <div
                        key={item.weaponId}
                        className="rounded-[8px] border border-[#2B3946] bg-[#0D1117] p-2 flex flex-col justify-between space-y-2 hover:border-[#D6B66D]/60 transition-colors"
                      >
                        <div className="relative aspect-[4/5] w-full rounded-[6px] overflow-hidden bg-[#151C25] p-2 flex items-center justify-center">
                          <img
                            src={item.icon}
                            alt={item.name}
                            className="h-full w-full object-contain"
                            loading="lazy"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs font-bold text-[#F0F3F6] truncate block">{item.name}</span>
                          <span className="text-[10px] text-[#A1AFBC] font-mono block truncate">
                            5★ {item.type}
                          </span>
                          <div className="pt-1 border-t border-[#2B3946]/40">
                            <span className="text-[10px] text-[#D6B66D] font-mono truncate block">
                              For: {item.signatureForResonator}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </section>
      )}

      {/* PRYDWEN UPCOMING BANNERS SECTION (Teased / Future Leaks) */}
      <section id="teased-banners" className="space-y-4 pt-4 border-t border-[#2B3946] scroll-mt-6">
        {/* Section Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="h-3.5 w-3.5 bg-[#54D6CF] inline-block rounded-xs" />
            <h2 className="text-lg md:text-xl font-extrabold text-[#F0F3F6] tracking-tight uppercase">
              Teased & Future Banners
            </h2>
          </div>
          <div className="inline-block px-2.5 py-1 rounded-[4px] border border-[#2B3946] bg-[#151C25] text-[10px] font-mono font-bold text-[#A1AFBC] uppercase tracking-wider">
            Patch 4.X+ Teased Lineup (Prydwen Tracked)
          </div>
        </div>

        {/* 2x2 Upcoming Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {(banners.upcomingBanners || []).map((upcoming) => (
            <div
              key={upcoming.id}
              className="rounded-[8px] border border-[#232B35] border-t-2 border-t-[#D6B66D] bg-[#14181F] overflow-hidden shadow-xl transition-all duration-300 hover:border-[#54D6CF]/70 hover:shadow-2xl flex flex-col justify-between group select-none"
            >
              {/* Top Banner Image Container with exact Prydwen viewport & transform */}
              <div className="relative h-[230px] sm:h-[250px] w-full overflow-hidden bg-gradient-to-br from-[#0c141f] via-[#101319] to-[#0a0c10]">
                {/* Official Splash Art with Prydwen positioning transform */}
                <img
                  src={upcoming.image}
                  alt={upcoming.name}
                  style={upcoming.transformStyle ? { transform: upcoming.transformStyle } : { transform: "scale(1.2)" }}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none transition-transform duration-700"
                  loading="lazy"
                />

                {/* Subtle vignette shadow to match Prydwen */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0e1015] via-transparent to-black/30 pointer-events-none" />

                {/* Top Badges Row */}
                <div className="absolute top-2.5 inset-x-3 flex items-center justify-between z-10 pointer-events-none">
                  <div className="flex items-center gap-1.5">
                    {/* 5-STAR Tag with Gold Highlight */}
                    <span className="px-2 py-1 rounded-[2px] bg-[#16171B]/90 text-white font-black font-mono text-[11px] tracking-wider uppercase border-b-2 border-b-[#D6B66D] shadow-md">
                      5-STAR
                    </span>
                    {/* NEW Cyan Tag */}
                    <span className="px-2 py-1 rounded-[2px] bg-[#009EEC] text-white font-extrabold font-mono text-[11px] tracking-wider uppercase shadow-md">
                      NEW
                    </span>
                  </div>

                  {/* Expected Start Indicator */}
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-[#0A0C10]/85 border border-[#232B35] text-[10px] font-mono shadow-md backdrop-blur-xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E5B76D] animate-pulse" />
                    <span className="text-[#8896A6] font-semibold uppercase">EXPECTED START</span>
                    <span className="font-extrabold text-[#F0F3F6]">{upcoming.expectedStart}</span>
                  </div>
                </div>

                {/* Bottom-Left Character Name Banner */}
                <div className="absolute bottom-3 left-4 z-10 pointer-events-none">
                  <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                    {upcoming.name}
                  </h3>
                </div>
              </div>

              {/* Bottom Info Box */}
              <div className="p-4 bg-[#101217] border-t border-[#1E232B] space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  {/* Inset Subheader Pill */}
                  <div className="px-3 py-1.5 rounded-[4px] bg-[#090B0E] border border-[#1C222B] flex items-center justify-between text-[11px] font-mono font-bold text-[#A1AFBC]">
                    <span>{upcoming.expectedPatch}</span>
                    <span className="text-[#687887]">{upcoming.expectedStart}</span>
                  </div>

                  {/* Description Paragraph */}
                  <p className="text-xs text-[#C4CED8] leading-relaxed">
                    {upcoming.description}
                  </p>
                </div>

                {/* Featured Rate Up Tag Footer */}
                <div className="pt-2.5 border-t border-[#1C222B] flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#687887] tracking-wider">
                    FEATURED RATE UP
                  </span>
                  <span className="px-2 py-0.5 rounded-[3px] font-mono font-bold text-[11px] bg-[#D6B66D]/15 border border-[#D6B66D]/40 text-[#D6B66D]">
                    {upcoming.featuredRateUp}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
