import { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Search,
  LayoutGrid,
  List,
  Lock,
  Unlock,
  Trash2,
  Filter,
  Disc3,
  TrendingUp,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EchoImage } from "@/components/domain/EchoImage";
import { echoesRepo, type EchoInventorySummary } from "@/data/repositories/echoesRepo";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import type {
  EchoInstance,
  EchoCatalogItem,
  SonataCatalogItem,
  EchoCost,
} from "@/domain/types";
import { cn } from "@/lib/cn";

type CostFilter = EchoCost | "all";
type SetFilter = string | "all";
type StatusFilter = "all" | "locked" | "unlocked" | "upgrade";
type SortOption = "name" | "cost" | "level" | "newest";

const STATUS_OPTIONS: { label: string; value: StatusFilter }[] = [
  { label: "All", value: "all" },
  { label: "Locked", value: "locked" },
  { label: "Unlocked", value: "unlocked" },
  { label: "Upgrade Candidate", value: "upgrade" },
];

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
  { label: "Name", value: "name" },
  { label: "Cost", value: "cost" },
  { label: "Level", value: "level" },
  { label: "Newest", value: "newest" },
];

const COST_COLORS: Record<EchoCost, string> = {
  4: "border-[#DDBF61]/60 bg-[#DDBF61]/10 text-[#DDBF61]",
  3: "border-[#9B7BDB]/60 bg-[#9B7BDB]/10 text-[#9B7BDB]",
  1: "border-[#DDBF61]/60 bg-[#DDBF61]/10 text-[#DDBF61]",
};

export function EchoesPage() {
  const echoes = useLiveQuery<EchoInstance[]>(() => echoesRepo.getAll(), []);
  const summary = useLiveQuery<EchoInventorySummary>(() => echoesRepo.getSummary(), []);
  const catalogEchoes = useLiveQuery<EchoCatalogItem[]>(() => catalogRepo.getEchoes(), []);
  const sonataSets = useLiveQuery<SonataCatalogItem[]>(() => catalogRepo.getSonataSets(), []);

  const [search, setSearch] = useState("");
  const [costFilter, setCostFilter] = useState<CostFilter>("all");
  const [setFilter, setSetFilter] = useState<SetFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("cost");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [echoToDelete, setEchoToDelete] = useState<EchoInstance | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const echoMap = useMemo(() => {
    const map = new Map<string, EchoCatalogItem>();
    if (catalogEchoes) for (const e of catalogEchoes) map.set(e.id, e);
    return map;
  }, [catalogEchoes]);

  const sonataMap = useMemo(() => {
    const map = new Map<string, SonataCatalogItem>();
    if (sonataSets) for (const s of sonataSets) map.set(s.key, s);
    return map;
  }, [sonataSets]);

  const filtered = useMemo(() => {
    if (!echoes) return [];
    let list = echoes;

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((e) => {
        const catalog = echoMap.get(e.echoId);
        const name = catalog?.name.toLowerCase() || "";
        return name.includes(q) || e.mainStatKey.toLowerCase().includes(q);
      });
    }

    if (costFilter !== "all") {
      list = list.filter((e) => e.cost === costFilter);
    }
    if (setFilter !== "all") {
      list = list.filter((e) => e.setKey === setFilter);
    }
    if (statusFilter === "locked") list = list.filter((e) => e.locked);
    else if (statusFilter === "unlocked") list = list.filter((e) => !e.locked);
    else if (statusFilter === "upgrade") list = list.filter((e) => e.upgradeCandidate);

    list = [...list].sort((a, b) => {
      if (sortBy === "name") {
        const na = echoMap.get(a.echoId)?.name || "";
        const nb = echoMap.get(b.echoId)?.name || "";
        return na.localeCompare(nb);
      }
      if (sortBy === "cost") return b.cost - a.cost || b.level - a.level;
      if (sortBy === "level") return b.level - a.level || b.cost - a.cost;
      return b.createdAt - a.createdAt;
    });

    return list;
  }, [echoes, search, costFilter, setFilter, statusFilter, sortBy, echoMap]);

  async function handleToggleLock(echo: EchoInstance) {
    await echoesRepo.upsert({ ...echo, locked: !echo.locked });
  }

  async function handleToggleCandidate(echo: EchoInstance) {
    await echoesRepo.upsert({ ...echo, upgradeCandidate: !echo.upgradeCandidate });
  }

  async function handleDelete() {
    if (!echoToDelete) return;
    const result = await echoesRepo.deleteWithCheck(echoToDelete.id);
    if (!result.success) {
      setDeleteError(
        `Cannot delete: equipped in build preset(s): ${result.buildReferences?.join(", ")}`
      );
      return;
    }
    setEchoToDelete(null);
    setDeleteError(null);
  }

  if (!echoes || !catalogEchoes || !sonataSets) {
    return (
      <PageContainer>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-pulse text-[#C1B9AE] text-sm">Loading Echo Archive...</div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      {/* Header */}
      <div className="relative overflow-hidden rounded-[8px] border border-[#383832] bg-gradient-to-br from-[#24241F] via-[#1B1B19] to-[#0f0f0e] px-5 py-5 sm:px-7 sm:py-6">
        <div className="absolute -right-8 -top-16 h-52 w-52 rounded-full border border-[#DDBF61]/10" />
        <div className="absolute -right-1 -top-9 h-36 w-36 rounded-full border border-[#DDBF61]/10" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#DDBF61]"><Disc3 className="h-3.5 w-3.5" /> Solaris Echo Archive</div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#FCEEE3] sm:text-3xl">Echo Collection</h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#929290]">A field record of collected echoes, tuned pieces, and potential upgrades.</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#383832]/70 pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <div><div className="text-xl font-semibold tabular-nums text-[#FCEEE3]">{summary?.total ?? 0}</div><div className="text-[9px] uppercase tracking-widest text-[#929290]">Collected</div></div>
            <div><div className="text-xl font-semibold tabular-nums text-[#DDBF61]">{summary?.equipped ?? 0}</div><div className="text-[9px] uppercase tracking-widest text-[#929290]">Equipped</div></div>
            <div><div className="text-xl font-semibold tabular-nums text-[#FCEEE3]">{summary?.locked ?? 0}</div><div className="text-[9px] uppercase tracking-widest text-[#929290]">Protected</div></div>
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-2 border-b border-[#383832]/70 pb-3 sm:max-w-md sm:gap-4">
        <MiniStat label="Unused" value={summary?.unused ?? 0} icon={<Filter className="h-3.5 w-3.5" />} />
        <MiniStat label="Upgrade" value={summary?.upgradeCandidates ?? 0} icon={<TrendingUp className="h-3.5 w-3.5" />} />
      </div>

      {/* Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#929290]" />
            <input
              type="text"
              placeholder="Search echoes or stats..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-7 rounded-[4px] border border-[#383832] bg-[#0f0f0e] text-xs text-[#FCEEE3] placeholder:text-[#929290] focus:outline-none focus:border-[#DDBF61]"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#929290] hover:text-[#FCEEE3]"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 bg-[#0f0f0e] p-0.5 rounded-[4px] border border-[#383832]">
            {(["all", 4, 3, 1] as const).map((cost) => (
              <button
                key={String(cost)}
                onClick={() => setCostFilter(cost)}
                className={cn(
                  "px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer",
                  costFilter === cost
                    ? "bg-[#DDBF61] text-[#0f0f0e]"
                    : "text-[#C1B9AE] hover:text-[#FCEEE3] hover:bg-[#30302B]"
                )}
              >
                {cost === "all" ? "All" : `Cost ${cost}`}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="h-8 px-2.5 rounded-[4px] border border-[#383832] bg-[#0f0f0e] text-xs text-[#FCEEE3] focus:outline-none focus:border-[#DDBF61]"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 ml-auto">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-8 px-2.5 rounded-[4px] border border-[#383832] bg-[#0f0f0e] text-xs text-[#FCEEE3] focus:outline-none focus:border-[#DDBF61]"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>

            <Button
              variant={viewMode === "grid" ? "primary" : "ghost"}
              size="icon"
              onClick={() => setViewMode("grid")}
              title="Grid View"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "list" ? "primary" : "ghost"}
              size="icon"
              onClick={() => setViewMode("list")}
              title="List View"
            >
              <List className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* encore.moe style Horizontal Sonata Set Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          <button
            onClick={() => setSetFilter("all")}
            className={cn(
              "px-2.5 py-1 rounded-[4px] text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer shrink-0",
              setFilter === "all"
                ? "border-[#DDBF61] bg-[#DDBF61]/20 text-[#DDBF61]"
                : "border-[#383832] bg-[#0f0f0e] text-[#C1B9AE] hover:text-[#FCEEE3]"
            )}
          >
            All Sets
          </button>
          {sonataSets.map((s) => {
            const isSelected = setFilter === s.key;
            return (
              <button
                key={s.key}
                onClick={() => setSetFilter(isSelected ? "all" : s.key)}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer shrink-0",
                  isSelected
                    ? "border-current bg-[#30302B] shadow-xs"
                    : "border-[#383832] bg-[#0f0f0e] hover:border-[#DDBF61]/50 text-[#C1B9AE]"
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

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Disc3 className="h-5 w-5" />}
          title="No Echoes Found"
          description={
            echoes.length === 0
              ? "Your echo inventory is empty. Equip echoes from Resonator Management or sync your Kuro account."
              : "No echoes match the current filters. Try adjusting your search or filter criteria."
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
          {filtered.map((echo) => {
            const catalog = echoMap.get(echo.echoId);
            const sonata = sonataMap.get(echo.setKey);
            return (
              <EchoCard
                key={echo.id}
                echo={echo}
                catalog={catalog}
                sonata={sonata}
                onToggleLock={() => handleToggleLock(echo)}
                onToggleCandidate={() => handleToggleCandidate(echo)}
                onDelete={() => { setDeleteError(null); setEchoToDelete(echo); }}
              />
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden border-[#383832] bg-[#1B1B19]">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#383832] text-[#929290] text-left uppercase tracking-wider font-mono text-[10px]">
                  <th className="py-2.5 px-3">Echo</th>
                  <th className="py-2.5 px-3">Cost</th>
                  <th className="py-2.5 px-3">Sonata Set</th>
                  <th className="py-2.5 px-3">Main Stat</th>
                  <th className="py-2.5 px-3">Level</th>
                  <th className="py-2.5 px-3">Tuning</th>
                  <th className="py-2.5 px-3">Substats</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#383832]/50">
                {filtered.map((echo) => {
                  const catalog = echoMap.get(echo.echoId);
                  const sonata = sonataMap.get(echo.setKey);
                  return (
                    <tr key={echo.id} className="hover:bg-[#30302B]/50 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-[4px] border border-[#383832] bg-[#0f0f0e] p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                            <EchoImage
                              catalogId={echo.echoId}
                              iconUrl={catalog?.icon}
                              name={catalog?.name}
                              cost={echo.cost}
                              className="h-full w-full"
                            />
                          </div>
                          <div>
                            <span className="font-semibold text-[#FCEEE3]">{catalog?.name || "Unknown"}</span>
                            {echo.locked && <Lock className="inline ml-1 h-3 w-3 text-[#DDBF61]" />}
                            {echo.upgradeCandidate && <TrendingUp className="inline ml-1 h-3 w-3 text-[#DDBF61]" />}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={cn("inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold border", COST_COLORS[echo.cost])}>
                          {echo.cost}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="text-[#C1B9AE]" style={sonata ? { color: sonata.color } : undefined}>
                          {sonata?.name || echo.setKey}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="text-[#FCEEE3] font-medium">{echo.mainStatKey}</span>
                        <span className="ml-1 text-[#DDBF61]">{echo.mainStatValue}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-[#FCEEE3]">+{echo.level}</span>
                        <span className="text-[#929290]">/25</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={cn("font-semibold", echo.tuningCount >= 5 ? "text-[#DDBF61]" : "text-[#C1B9AE]")}>
                          {echo.tuningCount}/5
                        </span>
                      </td>
                      <td className="py-2.5 px-3 max-w-[200px]">
                        <div className="flex flex-wrap gap-1">
                          {echo.substats.slice(0, 3).map((s, i) => (
                            <span key={i} className="text-[10px] text-[#C1B9AE] bg-[#0f0f0e] px-1 py-0.5 rounded border border-[#383832]">
                              {s.key} {s.value}
                            </span>
                          ))}
                          {echo.substats.length > 3 && (
                            <span className="text-[10px] text-[#929290]">+{echo.substats.length - 3}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleToggleLock(echo)}
                            className="p-1 rounded hover:bg-[#30302B] transition-colors"
                            title={echo.locked ? "Unlock" : "Lock"}
                          >
                            {echo.locked ? (
                              <Lock className="h-3.5 w-3.5 text-[#DDBF61]" />
                            ) : (
                              <Unlock className="h-3.5 w-3.5 text-[#929290]" />
                            )}
                          </button>
                          <button
                            onClick={() => handleToggleCandidate(echo)}
                            className="p-1 rounded hover:bg-[#30302B] transition-colors"
                            title={echo.upgradeCandidate ? "Unmark upgrade" : "Mark as upgrade candidate"}
                          >
                            <TrendingUp className={cn("h-3.5 w-3.5", echo.upgradeCandidate ? "text-[#DDBF61]" : "text-[#929290]")} />
                          </button>
                          <button
                            onClick={() => { setDeleteError(null); setEchoToDelete(echo); }}
                            className="p-1 rounded hover:bg-[#E47777]/10 transition-colors"
                            title="Delete echo"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#E47777]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Delete Confirmation */}
      {echoToDelete && (
        <ConfirmDialog
          open={Boolean(echoToDelete)}
          onOpenChange={(open) => { if (!open) { setEchoToDelete(null); setDeleteError(null); } }}
          title={`Delete ${echoMap.get(echoToDelete.echoId)?.name || "Echo"}?`}
          description={
            deleteError ||
            `Permanently remove this ${echoMap.get(echoToDelete.echoId)?.name || "echo"} (Lv. ${echoToDelete.level}, ${echoToDelete.mainStatKey} ${echoToDelete.mainStatValue})?`
          }
          confirmLabel="Delete Echo"
          cancelLabel="Keep"
          intent="danger"
          onConfirm={handleDelete}
        />
      )}
    </PageContainer>
  );
}

function MiniStat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[4px] border border-[#383832] bg-[#1B1B19] px-3 py-2">
      <div className="flex h-7 w-7 items-center justify-center rounded-[4px] bg-[#30302B] text-[#DDBF61] border border-[#383832]/50">
        {icon}
      </div>
      <div>
        <div className="text-sm font-bold text-[#FCEEE3]">{value}</div>
        <div className="text-[10px] text-[#929290] uppercase tracking-wider font-mono">{label}</div>
      </div>
    </div>
  );
}

function EchoCard({
  echo,
  catalog,
  sonata,
  onToggleLock,
  onToggleCandidate,
  onDelete,
}: {
  echo: EchoInstance;
  catalog?: EchoCatalogItem;
  sonata?: SonataCatalogItem;
  onToggleLock: () => void;
  onToggleCandidate: () => void;
  onDelete: () => void;
}) {
  const isMaxLevel = echo.level >= 25;
  const isFullyTuned = echo.tuningCount >= 5;

  return (
    <div className="group relative flex flex-col rounded-[6px] border border-[#383832] bg-[#1B1B19] hover:border-[#DDBF61]/50 transition-all duration-200 overflow-hidden">
      {/* 1. Main Artwork Banner with Monster Image */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0f0f0e] flex items-center justify-center p-2 border-b border-[#383832]/50">
        <EchoImage
          catalogId={echo.echoId}
          iconUrl={catalog?.icon}
          name={catalog?.name}
          cost={echo.cost}
          className="h-full w-full object-contain transition-transform duration-300"
        />

        {/* Cost Badge */}
        <span
          className={cn(
            "absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-bold border backdrop-blur-xs",
            COST_COLORS[echo.cost]
          )}
        >
          COST {echo.cost}
        </span>

        {/* Sonata badge */}
        {sonata && (
          <span
            className="absolute top-2 right-2 flex items-center gap-1 rounded bg-[#0f0f0e]/85 px-1.5 py-0.5 text-[9px] font-semibold border border-[#383832] backdrop-blur-xs"
            style={{ color: sonata.color }}
          >
            {sonata.icon && <img src={sonata.icon} alt="" className="h-3 w-3 object-contain inline" />}
            <span className="truncate max-w-[70px]">{sonata.name}</span>
          </span>
        )}

        {/* Rarity Bottom Stripe */}
        <div
          className={cn(
            "absolute bottom-0 left-0 right-0 h-[2.5px]",
            echo.cost === 4
              ? "bg-[#DDBF61]"
              : echo.cost === 3
              ? "bg-[#9B7BDB]"
              : "bg-[#DDBF61]"
          )}
        />
      </div>

      {/* 2. Echo Name */}
      <div className="px-2.5 pt-2 pb-1">
        <h4 className="text-xs font-bold text-[#FCEEE3] truncate group-hover:text-[#DDBF61] transition-colors">
          {catalog?.name || "Unknown Echo"}
        </h4>
      </div>

      {/* 3. Main Stat */}
      <div className="px-2.5 py-1.5 border-y border-[#383832]/40">
        <div className="text-[10px] text-[#929290] uppercase tracking-wider font-mono">Main Stat</div>
        <div className="flex items-baseline gap-1">
          <span className="text-xs font-semibold text-[#FCEEE3]">{echo.mainStatKey}</span>
          <span className="text-xs font-bold text-[#DDBF61]">{echo.mainStatValue}</span>
        </div>
      </div>

      {/* 4. Substats */}
      <div className="px-2.5 py-1.5 space-y-0.5 flex-1">
        {echo.substats.map((s, i) => (
          <div key={i} className="flex items-center justify-between text-[10px]">
            <span className="text-[#C1B9AE]">{s.key}</span>
            <span className="text-[#FCEEE3] font-medium tabular-nums">{s.value}</span>
          </div>
        ))}
        {echo.substats.length === 0 && (
          <span className="text-[10px] text-[#929290] italic">No substats</span>
        )}
      </div>

      {/* 5. Footer — Level / Tuning / Status */}
      <div className="flex items-center justify-between px-2.5 py-2 border-t border-[#383832]/40">
        <div className="flex items-center gap-2">
          <span className={cn("text-xs font-bold", isMaxLevel ? "text-[#DDBF61]" : "text-[#FCEEE3]")}>
            +{echo.level}
          </span>
          <span className="text-[10px] text-[#929290]">·</span>
          <span className={cn("text-[10px] font-medium", isFullyTuned ? "text-[#DDBF61]" : "text-[#C1B9AE]")}>
            {echo.tuningCount}/5
          </span>
        </div>

        <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => { e.stopPropagation(); onToggleLock(); }}
            className="p-1 rounded hover:bg-[#30302B] transition-colors cursor-pointer"
            title={echo.locked ? "Unlock" : "Lock"}
          >
            {echo.locked ? (
              <Lock className="h-3 w-3 text-[#DDBF61]" />
            ) : (
              <Unlock className="h-3 w-3 text-[#929290]" />
            )}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onToggleCandidate(); }}
            className="p-1 rounded hover:bg-[#30302B] transition-colors cursor-pointer"
            title={echo.upgradeCandidate ? "Unmark" : "Mark upgrade candidate"}
          >
            <TrendingUp className={cn("h-3 w-3", echo.upgradeCandidate ? "text-[#DDBF61]" : "text-[#929290]")} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-1 rounded hover:bg-[#E47777]/10 transition-colors cursor-pointer"
            title="Delete"
          >
            <Trash2 className="h-3 w-3 text-[#E47777]" />
          </button>
        </div>
      </div>

      {/* Status Indicators — always visible */}
      {(echo.locked || echo.upgradeCandidate) && (
        <div className="absolute bottom-3 right-2 flex items-center gap-1">
          {echo.locked && (
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#DDBF61]/15 border border-[#DDBF61]/40">
              <Lock className="h-2.5 w-2.5 text-[#DDBF61]" />
            </div>
          )}
          {echo.upgradeCandidate && (
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#DDBF61]/15 border border-[#DDBF61]/40">
              <TrendingUp className="h-2.5 w-2.5 text-[#DDBF61]" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
