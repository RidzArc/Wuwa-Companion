import { useState, useEffect, useMemo } from "react";
import {
  Flame,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Search,
  ChevronLeft,
  ChevronRight,
  Dices,
  Sparkles,
  Award,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { useIsDesktop } from "@/lib/platform";
import {
  gachaTrackerService,
  getDynamicGachaPools,
  type PoolSummary,
} from "@/services/gachaTrackerService";
import { conveneLogService } from "@/services/conveneLogService";
import { accountDb } from "@/data/db/accountDb";
import { tagCatalogService } from "@/services/tagCatalogService";
import prydwenBanners from "@/data/seed/prydwen/banners.json";
import { cn } from "@/lib/cn";

// Remote CDN asset resolver for character and weapon images (No local file dependency)
function getRemoteItemAvatar(name: string, resourceType: string): string {
  if (
    resourceType === "Weapon" ||
    name.includes("Nightmare") ||
    name.includes("Starfield") ||
    name.includes("Polestar") ||
    name.includes("Trigger") ||
    name.includes("Thrasher")
  ) {
    if (name.includes("Nightmare's Desire")) return prydwenBanners.mainBanner.signatureWeapon.icon;
    const rerun = prydwenBanners.rerunBanners?.find((r: any) => r.signatureWeapon?.name === name);
    if (rerun?.signatureWeapon?.icon) return rerun.signatureWeapon.icon;
    return "https://cdn.prydwen.gg/images/wuthering-waves/weapons/21020016.webp";
  }

  // Resonator CDN icons from TAG / Prydwen
  const head = tagCatalogService.getAsset(name, "HeadIcon");
  if (head) return head;

  const card = tagCatalogService.getAsset(name, "CardPortrait");
  if (card) return card;

  if (name.toLowerCase() === prydwenBanners.mainBanner.name.toLowerCase()) {
    return prydwenBanners.mainBanner.fallbackImage || prydwenBanners.mainBanner.image;
  }

  return "https://cdn.jsdelivr.net/gh/SoraichCore/tag@main/wuthering-waves/assets/rover-spectro/head.webp";
}

const STANDARD_5STAR_RESONATORS = new Set([
  "Verina",
  "Encore",
  "Calcharo",
  "Jianxin",
  "Lingyang",
]);

export function ConveneTrackerPage() {
  const isDesktop = useIsDesktop();
  const availablePools = useMemo(() => getDynamicGachaPools(), []);
  const [selectedPoolId, setSelectedPoolId] = useState<string>(() => availablePools[0]?.id || "event_char_anna");
  const [summaries, setSummaries] = useState<Record<string, PoolSummary>>({});
  const [loading, setLoading] = useState(true);

  // Sync state
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Table filter & search state
  const [recentFilter, setRecentFilter] = useState<"5" | "4">("5");
  const [tableRarityFilter, setTableRarityFilter] = useState<number | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const activePool = useMemo(() => {
    return availablePools.find((p) => p.id === selectedPoolId) || availablePools[0];
  }, [availablePools, selectedPoolId]);

  const activeSummary = summaries[selectedPoolId];

  const loadTrackerData = async () => {
    setLoading(true);
    try {
      // Purge any dummy records
      await accountDb.gachaRecords
        .filter((r) => r.id.startsWith("d_") || r.id.startsWith("demo_"))
        .delete();

      const results: Record<string, PoolSummary> = {};
      for (const pool of availablePools) {
        results[pool.id] = await gachaTrackerService.getPoolSummary(undefined, pool);
      }
      setSummaries(results);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrackerData();
  }, []);

  const handleAutoSync = async () => {
    setSyncing(true);
    setSyncMessage("Scanning active game log file...");
    setSyncError(null);

    try {
      const detection = await conveneLogService.detectGachaUrl();
      if (!detection.success) {
        setSyncError(detection.message);
        setSyncMessage(null);
        return;
      }

      setSyncMessage(`Connecting to Kuro GM server (UID: ${detection.player_id})...`);
      const totalImported = await gachaTrackerService.syncAllPools(detection, (msg) => {
        setSyncMessage(msg);
      });

      await loadTrackerData();
      setSyncMessage(`Sync completed! ${totalImported} records successfully updated.`);
      setTimeout(() => setSyncMessage(null), 4000);
    } catch (err: any) {
      setSyncError(err.message || "Failed to sync convene records.");
      setSyncMessage(null);
    } finally {
      setSyncing(false);
    }
  };

  const handleResetData = async () => {
    if (window.confirm("Clear all local convene history and re-sync freshly from the game client?")) {
      await accountDb.gachaRecords.clear();
      await loadTrackerData();
      setSyncMessage("Local convene records have been cleared.");
      setTimeout(() => setSyncMessage(null), 3000);
    }
  };

  const poolDetailedStats = useMemo(() => {
    if (!activeSummary) {
      return {
        totalPulls: 0,
        astrites: 0,
        fiveStars: 0,
        fourStars: 0,
        fiveStarRatio: "0.00%",
        win5050Pct: "0.0%",
        guaranteed: false,
        recentFives: [],
        recentFours: [],
      };
    }

    const totalPulls = activeSummary.totalPulls;
    const fiveStars = activeSummary.fiveStarCount;
    const fourStars = activeSummary.fourStarCount;
    const fiveStarRatio = totalPulls > 0 ? ((fiveStars / totalPulls) * 100).toFixed(2) + "%" : "0.00%";

    let winCount = 0;
    let lossCount = 0;
    let isGuaranteed = false;

    const chronologicalFives = [...activeSummary.recentFiveStars].reverse();
    for (const drop of chronologicalFives) {
      if (drop.resourceType === "Resonator") {
        const isStandard = STANDARD_5STAR_RESONATORS.has(drop.name);
        if (isStandard) {
          lossCount += 1;
          isGuaranteed = true;
        } else {
          winCount += 1;
          isGuaranteed = false;
        }
      }
    }

    const total5050 = winCount + lossCount;
    const win5050Pct = total5050 > 0 ? ((winCount / total5050) * 100).toFixed(1) + "%" : "0.0%";

    const recentFives = activeSummary.recentFiveStars;
    const recentFours = activeSummary.allPulls.filter((p) => p.qualityLevel === 4);

    return {
      totalPulls,
      astrites: totalPulls * 160,
      fiveStars,
      fourStars,
      fiveStarRatio,
      win5050Pct,
      guaranteed: isGuaranteed,
      recentFives,
      recentFours,
    };
  }, [activeSummary]);

  const filteredPulls = useMemo(() => {
    if (!activeSummary?.allPulls) return [];
    let list = activeSummary.allPulls;

    if (tableRarityFilter !== "all") {
      list = list.filter((p) => p.qualityLevel === tableRarityFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.time.includes(q));
    }

    return list;
  }, [activeSummary?.allPulls, tableRarityFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredPulls.length / pageSize));
  const paginatedPulls = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredPulls.slice(start, start + pageSize);
  }, [filteredPulls, currentPage, pageSize]);

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header Hero */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-[#383832] pb-5">
          <div>
            <div className="mb-2 flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#ddbf61]">
              <span className="h-px w-5 bg-[#ddbf61]" />
              GACHA ANALYTICS & PITY ARCHIVE
            </div>
            <div className="flex items-center gap-3">
              <Dices className="h-6 w-6 text-[#f4d259]" />
              <h1 className="text-2xl font-bold tracking-tight text-[#fceee3]">
                Convene Tracker
              </h1>
            </div>
            <p className="mt-1.5 text-xs text-[#929290] max-w-2xl leading-relaxed">
              Fully local Wuthering Waves convene-history tracker. Inspect current pity counts, 50/50 guarantee status, and complete pull records directly on your PC.
            </p>
          </div>

          {/* Sync Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={syncing || loading}
              onClick={handleResetData}
              className="h-8 border-[#383832] bg-[#1a1a17] text-xs text-[#929290] hover:text-rose-400 hover:border-rose-900/50"
            >
              Reset Data
            </Button>

            <Button
              variant="outline"
              size="sm"
              disabled={syncing || loading}
              onClick={handleAutoSync}
              className="h-8 border-[#ddbf61]/40 bg-[#252520] font-semibold text-xs text-[#f4d259] hover:bg-[#32322a] hover:border-[#f4d259]"
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${syncing || loading ? "animate-spin" : ""}`} />
              {syncing ? "Syncing..." : loading ? "Loading..." : "Auto-Sync (In-Game)"}
            </Button>
          </div>
        </div>

        {/* Desktop Exclusive Warning if visited from pure web */}
        {!isDesktop && (
          <div className="rounded border border-amber-900/60 bg-amber-950/30 p-4 text-xs text-amber-200">
            <p className="font-semibold text-sm text-[#fceee3] mb-1">
              Desktop Mode Required for Auto-Sync
            </p>
            <p className="text-[#c1b9ae] leading-relaxed">
              Auto-sync requires reading local game logs directly on your machine. Open via <strong>WuWa Companion Desktop</strong> to enable 1-click log syncing.
            </p>
          </div>
        )}

        {/* Sync Messages / Feedback */}
        {syncMessage && (
          <div className="flex items-center gap-2.5 rounded border border-emerald-900/60 bg-emerald-950/30 p-3 text-xs text-emerald-300 animate-in fade-in-0">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{syncMessage}</span>
          </div>
        )}

        {syncError && (
          <div className="flex items-center gap-2.5 rounded border border-amber-900/60 bg-amber-950/30 p-3 text-xs text-amber-300 animate-in fade-in-0">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{syncError}</span>
          </div>
        )}

        {/* Main Content Layout: Banner Selector Cards on Left, Detailed View on Right */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Banner Selector Rail (Matching In-Game Layout with EVENT & COLLAB badges) */}
          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#929290]">
                Select Convene Banner
              </h2>
              <span className="text-[10px] text-[#777770]">Patch 4.0</span>
            </div>

            <div className="space-y-2.5 max-h-[780px] overflow-y-auto pr-1">
              {availablePools.map((pool) => {
                const summary = summaries[pool.id];
                const isSelected = selectedPoolId === pool.id;
                const pity5 = summary?.pity5 || 0;
                const pity4 = summary?.pity4 || 0;
                const isSoftPity = pity5 >= 65;

                return (
                  <div
                    key={pool.id}
                    onClick={() => {
                      setSelectedPoolId(pool.id);
                      setCurrentPage(1);
                    }}
                    className={cn(
                      "group relative flex cursor-pointer items-center justify-between overflow-hidden rounded border p-3 transition-all",
                      isSelected
                        ? "border-[#ddbf61] bg-[#22221c] shadow-md ring-1 ring-[#ddbf61]/40"
                        : "border-[#2b2b27] bg-[#181815] hover:border-[#3d3d37] hover:bg-[#1c1c19]"
                    )}
                  >
                    {/* Left: Banner Info & Pity Meters */}
                    <div className="min-w-0 flex-1 pr-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Tag Badge matching in-game (EVENT / COLLAB / STANDARD / NOVICE) */}
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase border",
                            pool.tag === "EVENT" && "bg-amber-950/80 text-[#f4d259] border-amber-800/50",
                            pool.tag === "COLLAB" && "bg-purple-950/80 text-[#d946ef] border-purple-800/50",
                            pool.tag === "STANDARD" && "bg-[#252522] text-[#c1b9ae] border-[#383832]",
                            pool.tag === "NOVICE" && "bg-sky-950/80 text-sky-400 border-sky-800/50"
                          )}
                        >
                          {pool.tag}
                        </span>

                        <span className="truncate text-xs font-bold text-[#fceee3] group-hover:text-[#ddbf61] transition-colors">
                          {pool.shortName}
                        </span>

                        {isSoftPity && (
                          <span className="rounded bg-rose-950/80 px-1 py-0.2 font-mono text-[8px] text-rose-300 border border-rose-800/40">
                            Soft Pity
                          </span>
                        )}
                      </div>

                      <div className="mt-2 space-y-1.5">
                        {/* 5-Star Pity Meter */}
                        <div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-[#929290]">5✦ Pity:</span>
                            <span className="font-mono font-bold text-[#f4d259]">
                              {pity5}/{pool.hardPity}
                            </span>
                          </div>
                          <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#10100e]">
                            <div
                              style={{ width: `${Math.min(100, (pity5 / pool.hardPity) * 100)}%` }}
                              className={cn(
                                "h-full transition-all duration-500",
                                isSoftPity ? "bg-amber-400" : "bg-[#ddbf61]"
                              )}
                            />
                          </div>
                        </div>

                        {/* 4-Star Pity Meter */}
                        <div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-[#777770]">4✦ Pity:</span>
                            <span className="font-mono text-[#c084fc]">{pity4}/10</span>
                          </div>
                          <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-[#10100e]">
                            <div
                              style={{ width: `${Math.min(100, (pity4 / 10) * 100)}%` }}
                              className="h-full bg-[#c084fc] transition-all duration-500"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right: Featured Remote CDN Thumbnail (No local file dependency) */}
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded border border-[#383832] bg-[#121210]">
                      {pool.imageUrl ? (
                        <img
                          src={pool.imageUrl}
                          alt={pool.featuredName}
                          className="h-full w-full object-cover object-top"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#777770]">
                          <Flame className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Detailed Dashboard for Selected Banner */}
          <div className="space-y-5 lg:col-span-8">
            {/* Top 2 Cards: Overview & Luck Rating */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Card 1: Banner Overview */}
              <div className="rounded border border-[#383832] bg-[#161614] p-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-[#2b2b27] pb-2.5">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase",
                        activePool.tag === "EVENT" && "bg-amber-950/80 text-[#f4d259]",
                        activePool.tag === "COLLAB" && "bg-purple-950/80 text-[#d946ef]",
                        activePool.tag === "STANDARD" && "bg-[#252522] text-[#c1b9ae]",
                        activePool.tag === "NOVICE" && "bg-sky-950/80 text-sky-400"
                      )}
                    >
                      {activePool.tag}
                    </span>
                    <span className="font-bold text-sm text-[#fceee3] truncate">
                      {activePool.name}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#777770] uppercase shrink-0">
                    Overview
                  </span>
                </div>

                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#929290]">Total Convenes</span>
                    <span className="font-mono font-bold text-[#fceee3]">
                      {poolDetailedStats.totalPulls}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#929290]">Total Astrites</span>
                    <span className="font-mono font-bold text-[#ddbf61]">
                      {poolDetailedStats.astrites.toLocaleString()} ✦
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#f4d259] font-medium">5✦ Convenes</span>
                    <span className="font-mono font-bold text-[#f4d259]">
                      {poolDetailedStats.fiveStars}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#c084fc] font-medium">4✦ Convenes</span>
                    <span className="font-mono font-bold text-[#c084fc]">
                      {poolDetailedStats.fourStars}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Luck Rating & 50/50 Guarantee */}
              <div className="rounded border border-[#383832] bg-[#161614] p-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-[#2b2b27] pb-2.5">
                  <div className="flex items-center gap-1.5 font-bold text-sm text-[#fceee3]">
                    <Sparkles className="h-4 w-4 text-[#f4d259]" />
                    <span>5✦ Luck Rating</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#777770] uppercase">
                    Statistics
                  </span>
                </div>

                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#929290]">Average 5✦ Pity</span>
                    <span className="font-mono font-bold text-[#fceee3]">
                      {activeSummary?.avgPity5 ? `${activeSummary.avgPity5} pulls` : "Not enough data"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#929290]">5✦ Pull Ratio</span>
                    <span className="font-mono font-bold text-[#f4d259]">
                      {poolDetailedStats.fiveStarRatio}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#929290]">50/50 Win Rate</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {poolDetailedStats.win5050Pct}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#929290]">Guarantee Status</span>
                    <span
                      className={cn(
                        "font-mono text-[11px] font-bold px-1.5 py-0.5 rounded",
                        poolDetailedStats.guaranteed
                          ? "bg-[#ddbf61]/20 text-[#f4d259] border border-[#ddbf61]/40"
                          : "bg-[#252522] text-[#929290]"
                      )}
                    >
                      {poolDetailedStats.guaranteed ? "100% Rate-Up Guaranteed" : "50/50 Coinflip"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Recent Convenes (Recent Drops with Remote CDN Avatars) */}
            <div className="rounded border border-[#383832] bg-[#161614] p-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#2b2b27] pb-3">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-[#f4d259]" />
                  <h3 className="font-bold text-xs uppercase tracking-wider text-[#fceee3]">
                    Recent Convenes
                  </h3>
                </div>

                <div className="flex items-center gap-1 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => setRecentFilter("4")}
                    className={cn(
                      "rounded px-2 py-0.5 font-bold transition-colors",
                      recentFilter === "4"
                        ? "bg-[#c084fc] text-[#121210]"
                        : "bg-[#282824] text-[#c084fc] hover:bg-[#33332d]"
                    )}
                  >
                    4✦+
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecentFilter("5")}
                    className={cn(
                      "rounded px-2 py-0.5 font-bold transition-colors",
                      recentFilter === "5"
                        ? "bg-[#f4d259] text-[#121210]"
                        : "bg-[#282824] text-[#f4d259] hover:bg-[#33332d]"
                    )}
                  >
                    5✦+
                  </button>
                </div>
              </div>

              <div className="mt-3.5">
                {(recentFilter === "5" ? poolDetailedStats.recentFives : poolDetailedStats.recentFours).length === 0 ? (
                  <p className="text-[11px] text-[#777770] italic py-2">
                    No {recentFilter}✦ drop records found on this banner yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    {(recentFilter === "5" ? poolDetailedStats.recentFives : poolDetailedStats.recentFours).map((item) => {
                      const isFive = item.qualityLevel === 5;
                      const avatarUrl = getRemoteItemAvatar(item.name, item.resourceType);

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "group flex items-center gap-2.5 rounded border p-2 pr-3 transition-colors",
                            isFive
                              ? "border-[#ddbf61]/50 bg-[#22221b] hover:border-[#ddbf61]"
                              : "border-[#c084fc]/30 bg-[#1e1a24] hover:border-[#c084fc]"
                          )}
                        >
                          <div
                            className={cn(
                              "h-10 w-10 shrink-0 overflow-hidden rounded border bg-[#121210]",
                              isFive ? "border-[#ddbf61]/50" : "border-[#c084fc]/40"
                            )}
                          >
                            <img
                              src={avatarUrl}
                              alt={item.name}
                              className="h-full w-full object-cover object-top"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = "none";
                              }}
                            />
                          </div>

                          <div className="overflow-hidden">
                            <p className="truncate font-bold text-xs text-[#fceee3]">
                              {item.name}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] text-[#929290]">
                              <span
                                className={cn(
                                  "font-mono font-bold",
                                  isFive ? "text-[#f4d259]" : "text-[#c084fc]"
                                )}
                              >
                                {item.pity ? `${item.pity} Pity` : "-"}
                              </span>
                              <span>•</span>
                              <span>{item.time.split(" ")[0]}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Section 4: Convene History Log Table */}
            <div className="rounded border border-[#383832] bg-[#161614] overflow-hidden shadow-sm">
              <div className="flex flex-col gap-3 border-b border-[#2b2b27] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-bold text-xs uppercase tracking-wider text-[#fceee3]">
                    Convene History
                  </h3>
                  <p className="text-[10px] text-[#777770]">
                    Total {filteredPulls.length} recorded convenes
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setTableRarityFilter("all");
                        setCurrentPage(1);
                      }}
                      className={cn(
                        "rounded px-2 py-1 font-medium transition-colors",
                        tableRarityFilter === "all"
                          ? "bg-[#282824] text-[#fceee3]"
                          : "text-[#777770] hover:text-[#c1b9ae]"
                      )}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTableRarityFilter(5);
                        setCurrentPage(1);
                      }}
                      className={cn(
                        "rounded px-2 py-1 font-medium transition-colors",
                        tableRarityFilter === 5
                          ? "bg-[#f4d259]/20 text-[#f4d259]"
                          : "text-[#777770] hover:text-[#f4d259]"
                      )}
                    >
                      5✦
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTableRarityFilter(4);
                        setCurrentPage(1);
                      }}
                      className={cn(
                        "rounded px-2 py-1 font-medium transition-colors",
                        tableRarityFilter === 4
                          ? "bg-[#c084fc]/20 text-[#c084fc]"
                          : "text-[#777770] hover:text-[#c084fc]"
                      )}
                    >
                      4✦
                    </button>
                  </div>

                  <div className="relative w-44">
                    <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#777770]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder="Search items..."
                      className="h-7 w-full rounded border border-[#2b2b27] bg-[#1a1a17] pl-8 pr-2 text-xs text-[#fceee3] focus:border-[#ddbf61] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#2b2b27] bg-[#141412] font-mono text-[10px] uppercase text-[#777770]">
                    <tr>
                      <th className="py-2.5 px-4 w-28">Convene No.</th>
                      <th className="py-2.5 px-4">Item Name</th>
                      <th className="py-2.5 px-4 w-24 text-center">Pity</th>
                      <th className="py-2.5 px-4 text-right">Date Received</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262622]">
                    {paginatedPulls.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-[#777770] italic">
                          No convene records matching filters.
                        </td>
                      </tr>
                    ) : (
                      paginatedPulls.map((pull, idx) => {
                        const globalIndex = filteredPulls.length - ((currentPage - 1) * pageSize + idx);
                        const isGold = pull.qualityLevel === 5;
                        const isPurple = pull.qualityLevel === 4;

                        return (
                          <tr
                            key={pull.id}
                            className={cn(
                              "transition-colors hover:bg-[#1d1d1a]",
                              isGold && "bg-[#ddbf61]/5",
                              isPurple && "bg-[#c084fc]/5"
                            )}
                          >
                            <td className="py-2.5 px-4 font-mono text-[11px] text-[#777770]">
                              {globalIndex}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={cn(
                                    "flex h-2 w-2 rounded-full",
                                    isGold ? "bg-[#f4d259]" : isPurple ? "bg-[#c084fc]" : "bg-sky-400"
                                  )}
                                />
                                <span
                                  className={cn(
                                    "font-semibold text-xs",
                                    isGold
                                      ? "text-[#f4d259]"
                                      : isPurple
                                      ? "text-[#c084fc]"
                                      : "text-[#c1b9ae]"
                                  )}
                                >
                                  {pull.name}
                                </span>
                                <span className="text-[10px] text-[#52524e] font-mono">
                                  ({pull.resourceType})
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-center font-mono font-bold">
                              {pull.pity ? (
                                <span
                                  className={cn(
                                    "rounded px-2 py-0.5 text-[11px]",
                                    isGold
                                      ? "bg-[#ddbf61]/20 text-[#f4d259]"
                                      : isPurple
                                      ? "bg-[#c084fc]/20 text-[#c084fc]"
                                      : "text-[#777770]"
                                  )}
                                >
                                  {pull.pity}
                                </span>
                              ) : (
                                <span className="text-[#52524e]">-</span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-[11px] text-[#777770]">
                              {pull.time}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Table Footer */}
              <div className="flex flex-col gap-2 border-t border-[#2b2b27] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between text-xs">
                <div className="flex items-center gap-2 text-[#777770] text-[11px]">
                  <span>Items per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="h-6 rounded border border-[#2b2b27] bg-[#1a1a17] px-1 text-[11px] text-[#fceee3]"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                  <span>
                    ({(currentPage - 1) * pageSize + 1}-{Math.min(filteredPulls.length, currentPage * pageSize)} of {filteredPulls.length})
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="rounded border border-[#383832] p-1 text-[#929290] hover:bg-[#20201d] disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-[11px] text-[#fceee3] px-2">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded border border-[#383832] p-1 text-[#929290] hover:bg-[#20201d] disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
