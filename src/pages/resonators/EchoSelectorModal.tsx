import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { EchoImage } from "@/components/domain/EchoImage";
import {
  Disc3,
  Check,
  Search,
  Layers,
  LayoutGrid,
  Sparkles,
} from "lucide-react";
import type { EchoInstance, EchoCatalogItem, SonataCatalogItem, EchoCost } from "@/domain/types";
import { cn } from "@/lib/cn";

export interface EchoSelectorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slotIndex: number;
  targetCost: EchoCost;
  maxAllowedCost: number;
  currentOtherCost: number;
  characterName: string;
  characterElement?: string;
  currentEchoInstanceId?: string | null;
  inventoryEchoes: EchoInstance[];
  catalogEchoes: EchoCatalogItem[];
  sonataSets: SonataCatalogItem[];
  onSelectEcho: (echoInstanceId: string) => Promise<void>;
  onCreateAndEquip: (
    catalogEchoId: string,
    setKey: string,
    mainStat?: { key: string; value: string }
  ) => Promise<void>;
}

const COST_COLORS: Record<EchoCost, { badge: string; text: string; bg: string }> = {
  4: {
    badge: "border-[#D6B66D]/60 bg-[#D6B66D]/15 text-[#D6B66D]",
    text: "text-[#D6B66D]",
    bg: "bg-[#D6B66D]",
  },
  3: {
    badge: "border-[#9B7BDB]/60 bg-[#9B7BDB]/15 text-[#9B7BDB]",
    text: "text-[#9B7BDB]",
    bg: "bg-[#9B7BDB]",
  },
  1: {
    badge: "border-[#54D6CF]/60 bg-[#54D6CF]/15 text-[#54D6CF]",
    text: "text-[#54D6CF]",
    bg: "bg-[#54D6CF]",
  },
};

// Official Wuthering Waves Main Stats per cost
const MAIN_STATS_BY_COST: Record<EchoCost, { key: string; value: string }[]> = {
  4: [
    { key: "Crit. Rate%", value: "22.0%" },
    { key: "Crit. DMG%", value: "44.0%" },
    { key: "Healing Bonus%", value: "26.4%" },
    { key: "ATK%", value: "33.0%" },
    { key: "HP%", value: "33.0%" },
    { key: "DEF%", value: "41.8%" },
  ],
  3: [
    { key: "Glacio DMG Bonus%", value: "30.0%" },
    { key: "Fusion DMG Bonus%", value: "30.0%" },
    { key: "Electro DMG Bonus%", value: "30.0%" },
    { key: "Aero DMG Bonus%", value: "30.0%" },
    { key: "Spectro DMG Bonus%", value: "30.0%" },
    { key: "Havoc DMG Bonus%", value: "30.0%" },
    { key: "Energy Regen%", value: "32.0%" },
    { key: "ATK%", value: "30.0%" },
    { key: "HP%", value: "30.0%" },
    { key: "DEF%", value: "38.0%" },
  ],
  1: [
    { key: "ATK%", value: "18.0%" },
    { key: "HP%", value: "18.0%" },
    { key: "DEF%", value: "22.8%" },
  ],
};

export function EchoSelectorModal({
  open,
  onOpenChange,
  slotIndex,
  targetCost,
  maxAllowedCost,
  currentOtherCost,
  characterName,
  characterElement,
  currentEchoInstanceId,
  inventoryEchoes,
  catalogEchoes,
  sonataSets,
  onSelectEcho,
  onCreateAndEquip,
}: EchoSelectorModalProps) {
  const [activeTab, setActiveTab] = useState<"catalog" | "inventory">("catalog");
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [costFilter, setCostFilter] = useState<EchoCost | "all">(targetCost <= maxAllowedCost ? targetCost : "all");
  const [selectedSetKey, setSelectedSetKey] = useState<string>("all");
  const [groupBySet, setGroupBySet] = useState(true);

  // Selected catalog echo for customization
  const [customizingEcho, setCustomizingEcho] = useState<{
    echo: EchoCatalogItem;
    selectedSet: string;
    selectedMainStat: { key: string; value: string };
  } | null>(null);

  // Quick lookups
  const echoCatalogMap = useMemo(() => {
    const map = new Map<string, EchoCatalogItem>();
    for (const e of catalogEchoes) map.set(e.id, e);
    return map;
  }, [catalogEchoes]);

  const sonataMap = useMemo(() => {
    const map = new Map<string, SonataCatalogItem>();
    for (const s of sonataSets) map.set(s.key, s);
    return map;
  }, [sonataSets]);

  // Inventory filter
  const filteredInventory = useMemo(() => {
    let list = inventoryEchoes;
    if (costFilter !== "all") list = list.filter((e) => e.cost === costFilter);
    if (selectedSetKey !== "all") list = list.filter((e) => e.setKey === selectedSetKey);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((e) => {
        const cat = echoCatalogMap.get(e.echoId);
        return cat?.name.toLowerCase().includes(q) || e.mainStatKey.toLowerCase().includes(q);
      });
    }
    return list;
  }, [inventoryEchoes, costFilter, selectedSetKey, search, echoCatalogMap]);

  // Catalog filter
  const filteredCatalog = useMemo(() => {
    let list = catalogEchoes;
    if (costFilter !== "all") list = list.filter((e) => e.cost === costFilter);
    if (selectedSetKey !== "all") {
      list = list.filter((e) => e.sonataSetKeys.includes(selectedSetKey));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((e) => e.name.toLowerCase().includes(q));
    }
    return list;
  }, [catalogEchoes, costFilter, selectedSetKey, search]);

  // Grouped by Sonata Set (encore.moe style)
  const groupedCatalog = useMemo(() => {
    if (!groupBySet) return null;
    const groups: { sonata: SonataCatalogItem; echoes: EchoCatalogItem[] }[] = [];

    for (const sonata of sonataSets) {
      if (selectedSetKey !== "all" && sonata.key !== selectedSetKey) continue;
      const echoesInSet = filteredCatalog.filter((e) => e.sonataSetKeys.includes(sonata.key));
      if (echoesInSet.length > 0) {
        groups.push({ sonata, echoes: echoesInSet });
      }
    }
    return groups;
  }, [groupBySet, sonataSets, selectedSetKey, filteredCatalog]);

  function handleStartCustomize(echo: EchoCatalogItem) {
    const defaultSet = echo.sonataSetKeys[0] || sonataSets[0]?.key || "sonata:celestial-light";
    const availableStats = MAIN_STATS_BY_COST[echo.cost] || MAIN_STATS_BY_COST[1];

    // Pick element-matching stat if Cost 3
    let defaultStat = availableStats[0];
    if (echo.cost === 3 && characterElement) {
      const elemStat = availableStats.find((s) => s.key.startsWith(characterElement));
      if (elemStat) defaultStat = elemStat;
    }

    setCustomizingEcho({
      echo,
      selectedSet: defaultSet,
      selectedMainStat: defaultStat,
    });
  }

  async function handleConfirmCreate() {
    if (!customizingEcho) return;
    setSubmitting(true);
    try {
      await onCreateAndEquip(
        customizingEcho.echo.id,
        customizingEcho.selectedSet,
        customizingEcho.selectedMainStat
      );
      setCustomizingEcho(null);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSelectInventory(echoId: string) {
    setSubmitting(true);
    try {
      await onSelectEcho(echoId);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col p-0 bg-[#0D1117] border-[#2B3946]">
        {/* Top Header */}
        <div className="p-5 border-b border-[#2B3946] bg-[#151C25]/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-[4px] bg-[#1C2632] flex items-center justify-center border border-[#2B3946] text-[#54D6CF]">
                <Disc3 className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-[#F0F3F6]">
                  Equip Slot {slotIndex + 1} for {characterName}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#A1AFBC]">
                  Wuthering Waves Echo Database · Model: encore.moe
                </DialogDescription>
              </div>
            </div>

            {/* Dynamic Cost Budget Meter */}
            <div className="flex items-center gap-2">
              <div className="text-right text-[11px] text-[#A1AFBC]">
                <div>Remaining Slot Budget</div>
                <div className="font-mono text-[#687887] text-[10px]">{currentOtherCost}/12 Cost used</div>
              </div>
              <span
                className={cn(
                  "px-3 py-1 rounded-[4px] text-xs font-bold border font-mono",
                  maxAllowedCost >= 4
                    ? "border-[#54D6CF]/60 bg-[#54D6CF]/10 text-[#54D6CF]"
                    : maxAllowedCost >= 3
                    ? "border-[#9B7BDB]/60 bg-[#9B7BDB]/10 text-[#9B7BDB]"
                    : maxAllowedCost >= 1
                    ? "border-[#D6B66D]/60 bg-[#D6B66D]/10 text-[#D6B66D]"
                    : "border-[#E47777]/60 bg-[#E47777]/10 text-[#E47777]"
                )}
              >
                Max Cost: {maxAllowedCost}
              </span>
            </div>
          </div>

          {/* Mode Switch Tabs */}
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[#2B3946]/50">
            <button
              onClick={() => setActiveTab("catalog")}
              className={cn(
                "px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer",
                activeTab === "catalog"
                  ? "bg-[#54D6CF] text-[#0D1117]"
                  : "bg-[#1C2632] text-[#A1AFBC] hover:text-[#F0F3F6]"
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Master Echo Catalog ({catalogEchoes.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("inventory")}
              className={cn(
                "px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer",
                activeTab === "inventory"
                  ? "bg-[#54D6CF] text-[#0D1117]"
                  : "bg-[#1C2632] text-[#A1AFBC] hover:text-[#F0F3F6]"
              )}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Your Tuned Inventory ({inventoryEchoes.length})</span>
            </button>
          </div>
        </div>

        {/* Filter Controls (encore.moe style) */}
        <div className="p-4 border-b border-[#2B3946] bg-[#111720] space-y-3">
          {/* Row 1: Search Bar & Cost Pills */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687887]" />
              <input
                type="text"
                placeholder="Search echo by name or attribute..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-8 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] placeholder:text-[#687887] focus:outline-none focus:border-[#54D6CF]"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#687887] hover:text-[#F0F3F6]"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Cost Filter Pills */}
            <div className="flex items-center gap-1 bg-[#0D1117] p-1 rounded-[4px] border border-[#2B3946]">
              {(["all", 4, 3, 1] as const).map((cost) => {
                const isActive = costFilter === cost;
                const exceeds = typeof cost === "number" && cost > maxAllowedCost;

                return (
                  <button
                    key={String(cost)}
                    onClick={() => setCostFilter(cost)}
                    disabled={exceeds}
                    className={cn(
                      "px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer",
                      isActive
                        ? "bg-[#54D6CF] text-[#0D1117] shadow-xs"
                        : exceeds
                        ? "text-[#687887] opacity-40 cursor-not-allowed"
                        : "text-[#A1AFBC] hover:text-[#F0F3F6] hover:bg-[#1C2632]"
                    )}
                  >
                    {cost === "all" ? "All Costs" : `Cost ${cost}`}
                  </button>
                );
              })}
            </div>

            {/* Group by Set Toggle */}
            {activeTab === "catalog" && (
              <Button
                variant={groupBySet ? "primary" : "secondary"}
                size="sm"
                onClick={() => setGroupBySet(!groupBySet)}
                className="text-xs h-9 gap-1.5"
                title="Group echoes by Sonata Set like encore.moe"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Group by Set</span>
              </Button>
            )}
          </div>

          {/* Row 2: Sonata Set Horizontal Chips (encore.moe style with icons) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            <button
              onClick={() => setSelectedSetKey("all")}
              className={cn(
                "px-2.5 py-1 rounded-[4px] text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer shrink-0",
                selectedSetKey === "all"
                  ? "border-[#54D6CF] bg-[#54D6CF]/20 text-[#54D6CF]"
                  : "border-[#2B3946] bg-[#0D1117] text-[#A1AFBC] hover:text-[#F0F3F6]"
              )}
            >
              All Sonata Sets
            </button>
            {sonataSets.map((s) => {
              const isSelected = selectedSetKey === s.key;
              return (
                <button
                  key={s.key}
                  onClick={() => setSelectedSetKey(isSelected ? "all" : s.key)}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer shrink-0",
                    isSelected
                      ? "border-current bg-[#1C2632] shadow-xs"
                      : "border-[#2B3946] bg-[#0D1117] hover:border-[#54D6CF]/50 text-[#A1AFBC]"
                  )}
                  style={isSelected ? { color: s.color, borderColor: s.color } : undefined}
                >
                  {s.icon && <img src={s.icon} alt="" className="h-3.5 w-3.5 object-contain" />}
                  <span>{s.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Modal Body / Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* TAB 1: MASTER CATALOG */}
          {activeTab === "catalog" && (
            <>
              {filteredCatalog.length === 0 ? (
                <div className="p-12 text-center text-xs text-[#A1AFBC]">
                  No echoes found matching your search. Try resetting filters.
                </div>
              ) : groupBySet && groupedCatalog ? (
                /* Grouped by Sonata Set View (encore.moe) */
                <div className="space-y-6">
                  {groupedCatalog.map(({ sonata, echoes }) => (
                    <div
                      key={sonata.key}
                      className="rounded-[6px] border border-[#2B3946] bg-[#151C25]/50 p-4 space-y-3"
                    >
                      {/* Set Header */}
                      <div className="flex items-center justify-between border-b border-[#2B3946]/50 pb-2">
                        <div className="flex items-center gap-2.5">
                          {sonata.icon && (
                            <img src={sonata.icon} alt="" className="h-6 w-6 object-contain" />
                          )}
                          <span className="text-sm font-bold" style={{ color: sonata.color }}>
                            {sonata.name}
                          </span>
                          <span className="text-xs text-[#687887]">({echoes.length} Echoes)</span>
                        </div>
                        <div className="text-[11px] text-[#A1AFBC] max-w-md text-right truncate hidden md:block">
                          {sonata.twoPieceEffect}
                        </div>
                      </div>

                      {/* Echoes Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                        {echoes.map((echo) => {
                          const exceeds = echo.cost > maxAllowedCost;

                          return (
                            <div
                              key={`${sonata.key}-${echo.id}`}
                              onClick={() => !exceeds && handleStartCustomize(echo)}
                              className={cn(
                                "group relative flex flex-col rounded-[6px] border bg-[#0D1117] transition-all select-none overflow-hidden",
                                exceeds
                                  ? "border-[#2B3946]/40 opacity-50 cursor-not-allowed"
                                  : "border-[#2B3946] hover:border-[#54D6CF] hover:scale-[1.02] cursor-pointer"
                              )}
                            >
                              {/* Rarity/Cost line at bottom */}
                              <div
                                className={cn("absolute bottom-0 left-0 right-0 h-1 z-10", COST_COLORS[echo.cost].bg)}
                              />

                              {/* Cost badge */}
                              <div className="absolute top-1.5 left-1.5 z-10">
                                <span
                                  className={cn(
                                    "px-1.5 py-0.5 rounded text-[9px] font-bold border",
                                    COST_COLORS[echo.cost].badge
                                  )}
                                >
                                  C{echo.cost}
                                </span>
                              </div>

                              {/* Echo Image */}
                              <div className="relative aspect-square w-full p-2 flex items-center justify-center bg-[#151C25]/50 overflow-hidden">
                                <EchoImage
                                  catalogId={echo.id}
                                  iconUrl={echo.icon}
                                  name={echo.name}
                                  cost={echo.cost}
                                  className="h-full w-full transition-transform duration-300 group-hover:scale-110"
                                />
                              </div>

                              {/* Echo Name */}
                              <div className="p-2 text-center bg-[#0D1117] border-t border-[#2B3946]/40">
                                <div className="text-xs font-semibold text-[#F0F3F6] truncate group-hover:text-[#54D6CF]">
                                  {echo.name}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* Flat Grid View */
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {filteredCatalog.map((echo) => {
                    const exceeds = echo.cost > maxAllowedCost;

                    return (
                      <div
                        key={echo.id}
                        onClick={() => !exceeds && handleStartCustomize(echo)}
                        className={cn(
                          "group relative flex flex-col rounded-[6px] border bg-[#0D1117] transition-all select-none overflow-hidden",
                          exceeds
                            ? "border-[#2B3946]/40 opacity-50 cursor-not-allowed"
                            : "border-[#2B3946] hover:border-[#54D6CF] hover:scale-[1.02] cursor-pointer"
                        )}
                      >
                        <div
                          className={cn("absolute bottom-0 left-0 right-0 h-1 z-10", COST_COLORS[echo.cost].bg)}
                        />
                        <div className="absolute top-1.5 left-1.5 z-10">
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded text-[9px] font-bold border",
                              COST_COLORS[echo.cost].badge
                            )}
                          >
                            C{echo.cost}
                          </span>
                        </div>

                        <div className="relative aspect-square w-full p-2 flex items-center justify-center bg-[#151C25]/50 overflow-hidden">
                          <EchoImage
                            catalogId={echo.id}
                            iconUrl={echo.icon}
                            name={echo.name}
                            cost={echo.cost}
                            className="h-full w-full transition-transform duration-300 group-hover:scale-110"
                          />
                        </div>

                        <div className="p-2 text-center bg-[#0D1117] border-t border-[#2B3946]/40">
                          <div className="text-xs font-semibold text-[#F0F3F6] truncate group-hover:text-[#54D6CF]">
                            {echo.name}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 2: USER INVENTORY */}
          {activeTab === "inventory" && (
            <div className="space-y-3">
              {filteredInventory.length === 0 ? (
                <div className="rounded-[4px] border border-dashed border-[#2B3946] bg-[#0D1117] p-8 text-center text-xs text-[#A1AFBC]">
                  No matching tuned echoes in your account inventory. Switch to "Master Echo Catalog" to choose any echo!
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredInventory.map((echo) => {
                    const cat = echoCatalogMap.get(echo.echoId);
                    const sonata = sonataMap.get(echo.setKey);
                    const isCurrent = echo.id === currentEchoInstanceId;
                    const exceeds = echo.cost > maxAllowedCost;

                    return (
                      <div
                        key={echo.id}
                        className={cn(
                          "flex items-center justify-between p-3 rounded-[6px] border bg-[#151C25] transition-colors",
                          isCurrent
                            ? "border-[#54D6CF] bg-[#54D6CF]/10"
                            : exceeds
                            ? "border-[#2B3946]/50 opacity-60"
                            : "border-[#2B3946] hover:border-[#54D6CF]/40"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={cn(
                              "relative flex h-12 w-12 items-center justify-center rounded-[4px] border shrink-0 overflow-hidden p-0.5",
                              COST_COLORS[echo.cost].badge
                            )}
                          >
                            <EchoImage
                              catalogId={echo.echoId}
                              iconUrl={cat?.icon}
                              name={cat?.name}
                              cost={echo.cost}
                              className="h-full w-full"
                            />
                            <span className="absolute bottom-0 right-0 px-1 text-[8px] font-bold rounded-tl bg-[#0D1117]/85 border-t border-l border-[#2B3946]">
                              C{echo.cost}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 truncate">
                              <span className="text-xs font-bold text-[#F0F3F6] truncate">{cat?.name || "Echo"}</span>
                              <span className="text-[10px] font-medium" style={sonata ? { color: sonata.color } : undefined}>
                                {sonata?.name}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#A1AFBC]">
                              Lv. {echo.level} · <span className="text-[#54D6CF] font-medium">{echo.mainStatKey}: {echo.mainStatValue}</span>
                              <span className="text-[#687887]"> ({echo.tuningCount}/5 Tuned)</span>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 ml-2">
                          {isCurrent ? (
                            <span className="flex items-center gap-1 text-xs font-semibold text-[#54D6CF] px-2.5 py-1 rounded bg-[#54D6CF]/10 border border-[#54D6CF]/30">
                              <Check className="h-3 w-3" /> In Slot
                            </span>
                          ) : exceeds ? (
                            <span className="text-[10px] text-[#E47777] font-semibold px-2 py-1 rounded bg-[#E47777]/10 border border-[#E47777]/30">
                              Exceeds 12 Cost
                            </span>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={submitting}
                              onClick={() => handleSelectInventory(echo.id)}
                            >
                              Equip
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* CUSTOMIZATION DRAWER (When clicking an echo in Catalog) */}
        {customizingEcho && (
          <div className="p-4 border-t border-[#2B3946] bg-[#151C25] space-y-4 animate-in slide-in-from-bottom duration-200">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="h-14 w-14 rounded-[4px] bg-[#0D1117] border border-[#2B3946] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                  <EchoImage
                    catalogId={customizingEcho.echo.id}
                    iconUrl={customizingEcho.echo.icon}
                    name={customizingEcho.echo.name}
                    cost={customizingEcho.echo.cost}
                    className="h-full w-full"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#F0F3F6]">{customizingEcho.echo.name}</span>
                    <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-bold border", COST_COLORS[customizingEcho.echo.cost].badge)}>
                      Cost {customizingEcho.echo.cost}
                    </span>
                  </div>
                  <div className="text-xs text-[#A1AFBC]">
                    Configure Sonata Set and Main Stat to equip to Slot {slotIndex + 1}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setCustomizingEcho(null)}
                className="text-xs text-[#A1AFBC] hover:text-[#F0F3F6]"
              >
                ✕ Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Select Sonata Set */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#687887] uppercase font-mono">
                  1. Select Sonata Set
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {customizingEcho.echo.sonataSetKeys.map((setKey) => {
                    const sonata = sonataMap.get(setKey);
                    const isSelected = customizingEcho.selectedSet === setKey;

                    return (
                      <button
                        key={setKey}
                        type="button"
                        onClick={() => setCustomizingEcho({ ...customizingEcho, selectedSet: setKey })}
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-semibold border transition-all cursor-pointer",
                          isSelected
                            ? "border-current bg-[#0D1117] shadow-xs"
                            : "border-[#2B3946] bg-[#0D1117]/60 text-[#A1AFBC] hover:border-[#54D6CF]/50"
                        )}
                        style={isSelected && sonata ? { color: sonata.color, borderColor: sonata.color } : undefined}
                      >
                        {sonata?.icon && <img src={sonata.icon} alt="" className="h-3.5 w-3.5 object-contain" />}
                        <span>{sonata?.name || setKey}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Select Main Stat */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#687887] uppercase font-mono">
                  2. Select Main Stat (Cost {customizingEcho.echo.cost})
                </label>
                <div className="relative">
                  <select
                    value={customizingEcho.selectedMainStat.key}
                    onChange={(e) => {
                      const stat = (MAIN_STATS_BY_COST[customizingEcho.echo.cost] || []).find(
                        (s) => s.key === e.target.value
                      );
                      if (stat) {
                        setCustomizingEcho({
                          ...customizingEcho,
                          selectedMainStat: stat,
                        });
                      }
                    }}
                    className="w-full h-9 px-3 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs font-semibold text-[#54D6CF] focus:outline-none focus:border-[#54D6CF]"
                  >
                    {(MAIN_STATS_BY_COST[customizingEcho.echo.cost] || []).map((s) => (
                      <option key={s.key} value={s.key} className="bg-[#151C25] text-[#F0F3F6]">
                        {s.key} ({s.value})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Confirm Equip CTA */}
            <div className="flex justify-end gap-2 pt-2 border-t border-[#2B3946]/40">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCustomizingEcho(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={submitting}
                onClick={handleConfirmCreate}
                className="gap-1.5"
              >
                <Check className="h-4 w-4" />
                <span>Equip to Slot {slotIndex + 1}</span>
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
