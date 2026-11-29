import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Sparkles,
  Clock,
  Globe,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService, type CountdownResult } from "@/services/prydwenService";
import type { RegionKey } from "@/domain/prydwen";
import { accountDb } from "@/data/db/accountDb";
import { cn } from "@/lib/cn";

export function BannersPage() {
  const [banners] = useState(() => prydwenService.getBanners());
  const [selectedRegion, setSelectedRegion] = useState<RegionKey | "auto">("auto");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<CountdownResult>(() =>
    prydwenService.calculateRegionCountdown("auto")
  );

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId));

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prydwenService.calculateRegionCountdown(selectedRegion));
    }, 1000);
    return () => clearInterval(timer);
  }, [selectedRegion]);

  async function handleCheckUpdate() {
    setCheckingUpdate(true);
    setUpdateMsg(null);
    try {
      const res = await prydwenService.checkForUpdates();
      setUpdateMsg(res.message);
    } finally {
      setCheckingUpdate(false);
    }
  }

  const main = banners.mainBanner;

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
            Active and upcoming convenes, live timezone countdowns, and roster pull evaluation.
          </p>
        </div>

        {/* Update Trigger */}
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCheckUpdate}
            disabled={checkingUpdate}
            className="text-xs text-[#54D6CF] border-[#54D6CF]/40 bg-[#54D6CF]/10 hover:bg-[#54D6CF]/20 gap-1.5"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", checkingUpdate && "animate-spin")} />
            <span>{checkingUpdate ? "Checking..." : "Check for Updates"}</span>
          </Button>
        </div>
      </div>

      {updateMsg && (
        <div className="p-3 rounded-[6px] border border-[#54D6CF]/30 bg-[#54D6CF]/10 text-xs text-[#54D6CF] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{updateMsg}</span>
        </div>
      )}

      {/* FEATURED MAIN BANNER SPOTLIGHT */}
      <div className="rounded-[10px] border border-[#D6B66D]/50 bg-gradient-to-r from-[#181F2A] via-[#1C2632] to-[#151C25] p-5 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#D6B66D]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Character Art Preview */}
          <div className="lg:col-span-4 flex justify-center">
            <div className="relative aspect-[3/4] w-48 sm:w-56 rounded-[8px] overflow-hidden border-2 border-[#D6B66D] bg-[#0D1117] shadow-2xl">
              <AssetImage
                catalogId={main.characterId}
                kind="resonator"
                slot="portrait"
                itemName={main.name}
                element={main.element}
                fallbackUrl={main.fallbackImage}
                className="h-full w-full object-cover"
              />
              <div className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-[#D6B66D] text-[#0D1117] uppercase">
                {main.isDebut ? "NEW DEBUT 5★" : "FEATURED 5★"}
              </div>
              <div className="absolute bottom-0 inset-x-0 p-2.5 bg-gradient-to-t from-[#0D1117] via-[#0D1117]/80 to-transparent">
                <span className="text-xs font-bold text-[#F0F3F6] block truncate">
                  {main.signatureWeapon.name}
                </span>
                <span className="text-[10px] text-[#D6B66D] font-mono">
                  Signature 5★ {main.signatureWeapon.type}
                </span>
              </div>
            </div>
          </div>

          {/* Banner Details & Live Timers */}
          <div className="lg:col-span-8 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#D6B66D] font-mono uppercase tracking-wider">
                  FEATURED EVENT CONVENE
                </span>
                <span className="text-xs text-[#A1AFBC]">·</span>
                <span className="text-xs text-[#A1AFBC] font-mono">{banners.phase}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F0F3F6] tracking-tight">
                {main.name}
              </h2>
              <p className="text-xs text-[#54D6CF] font-medium">
                "{main.title}"
              </p>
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

            {/* Live Countdown Clock Card */}
            <div className="rounded-[8px] border border-[#2B3946] bg-[#0D1117]/90 p-3.5 max-w-xl space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#A1AFBC]">
                  <Clock className="h-4 w-4 text-[#54D6CF]" />
                  <span className="font-semibold text-[#F0F3F6]">Time Remaining:</span>
                </div>
                <div className="font-mono text-base font-extrabold text-[#54D6CF] tracking-wider">
                  {countdown.formatted}
                </div>
              </div>

              {/* Timezone Switcher */}
              <div className="flex items-center justify-between pt-2 border-t border-[#2B3946]/50 text-xs">
                <span className="text-[11px] text-[#687887] flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5" />
                  <span>Server Zone:</span>
                </span>
                <div className="flex items-center gap-1.5">
                  {(["auto", "asia", "america", "europe"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedRegion(r)}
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
                  <span>Prydwen Tier Placement (T0)</span>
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
              <span>Phase 1 Rerun Convenes (5★)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {banners.rerunBanners.map((b) => (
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
              <span>Featured 4★ Rate-Up Resonators</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {banners.fourStars.map((r) => (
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

      {/* PRYDWEN UPCOMING BANNERS SECTION (Matching Image 2) */}
      <section className="space-y-4 pt-2">
        {/* Section Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="h-3.5 w-3.5 bg-[#54D6CF] inline-block rounded-xs" />
            <h2 className="text-lg md:text-xl font-extrabold text-[#F0F3F6] tracking-tight uppercase">
              Upcoming Banners
            </h2>
          </div>
          <div className="inline-block px-2.5 py-1 rounded-[4px] border border-[#2B3946] bg-[#151C25] text-[10px] font-mono font-bold text-[#A1AFBC] uppercase tracking-wider">
            Patch {banners.version} Expected Banners
          </div>
        </div>

        {/* 2x2 Upcoming Cards Grid (Exact Prydwen Replica from Image 2) */}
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

              {/* Bottom Info Box (Matching Image 2) */}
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

      {/* UPCOMING CONVENE PREVIEW */}
      {banners.upcomingPreview && (
        <div className="p-4 rounded-[8px] border border-[#2B3946] bg-[#111720] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <span className="font-bold text-[#D6B66D] font-mono uppercase text-[10px]">
              Upcoming: {banners.upcomingPreview.version} {banners.upcomingPreview.phase}
            </span>
            <p className="text-[#F0F3F6] font-medium">
              {banners.upcomingPreview.description}
            </p>
          </div>
          <span className="text-[#687887] text-[11px] shrink-0">
            Official Kuro schedule subject to change
          </span>
        </div>
      )}
    </PageContainer>
  );
}
