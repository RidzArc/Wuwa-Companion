import { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Search,
  LayoutGrid,
  List,
  Layers,
  Sword,
  Disc3,
  Star,
  Trash2,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { buildsRepo } from "@/data/repositories/buildsRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import { weaponsRepo } from "@/data/repositories/weaponsRepo";
import { echoesRepo } from "@/data/repositories/echoesRepo";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { AssetImage } from "@/components/domain/AssetImage";
import { EchoImage } from "@/components/domain/EchoImage";
import { ElementBadge } from "@/components/domain/ElementBadge";
import type {
  BuildPreset,
  ResonatorInstance,
  WeaponInstance,
  EchoInstance,
  CharacterCatalogItem,
  WeaponCatalogItem,
  EchoCatalogItem,
  CharacterRole,
} from "@/domain/types";
import { cn } from "@/lib/cn";

type RoleFilter = CharacterRole | "all";
type CompletionFilter = "all" | "complete" | "incomplete";
type SortOption = "newest" | "name" | "resonator";

const ROLE_OPTIONS: { label: string; value: RoleFilter }[] = [
  { label: "All Roles", value: "all" },
  { label: "Main DPS", value: "Main DPS" },
  { label: "Sub DPS", value: "Sub DPS" },
  { label: "Support", value: "Support" },
  { label: "Hybrid", value: "Hybrid" },
];

export function BuildsPage() {
  const builds = useLiveQuery<BuildPreset[]>(() => buildsRepo.getAll(), []);
  const resonators = useLiveQuery<ResonatorInstance[]>(() => resonatorsRepo.getAll(), []);
  const weapons = useLiveQuery<WeaponInstance[]>(() => weaponsRepo.getAll(), []);
  const allEchoes = useLiveQuery<EchoInstance[]>(() => echoesRepo.getAll(), []);
  const catalogChars = useLiveQuery<CharacterCatalogItem[]>(() => catalogRepo.getCharacters(), []);
  const catalogWeapons = useLiveQuery<WeaponCatalogItem[]>(() => catalogRepo.getWeapons(), []);
  const catalogEchoes = useLiveQuery<EchoCatalogItem[]>(() => catalogRepo.getEchoes(), []);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [completionFilter, setCompletionFilter] = useState<CompletionFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [buildToDelete, setBuildToDelete] = useState<BuildPreset | null>(null);

  const resInstanceMap = useMemo(() => {
    const map = new Map<string, ResonatorInstance>();
    if (resonators) for (const r of resonators) map.set(r.id, r);
    return map;
  }, [resonators]);

  const charCatalogMap = useMemo(() => {
    const map = new Map<string, CharacterCatalogItem>();
    if (catalogChars) for (const c of catalogChars) map.set(c.id, c);
    return map;
  }, [catalogChars]);

  const weaponInstanceMap = useMemo(() => {
    const map = new Map<string, WeaponInstance>();
    if (weapons) for (const w of weapons) map.set(w.id, w);
    return map;
  }, [weapons]);

  const weaponCatalogMap = useMemo(() => {
    const map = new Map<string, WeaponCatalogItem>();
    if (catalogWeapons) for (const w of catalogWeapons) map.set(w.id, w);
    return map;
  }, [catalogWeapons]);

  const echoInstanceMap = useMemo(() => {
    const map = new Map<string, EchoInstance>();
    if (allEchoes) for (const e of allEchoes) map.set(e.id, e);
    return map;
  }, [allEchoes]);

  const echoCatalogMap = useMemo(() => {
    const map = new Map<string, EchoCatalogItem>();
    if (catalogEchoes) for (const e of catalogEchoes) map.set(e.id, e);
    return map;
  }, [catalogEchoes]);

  function getCharName(resonatorId: string): string {
    const inst = resInstanceMap.get(resonatorId);
    if (!inst) return "Unknown";
    const cat = charCatalogMap.get(inst.characterId);
    return cat?.name || "Unknown";
  }

  function getCharCatalog(resonatorId: string): CharacterCatalogItem | undefined {
    const inst = resInstanceMap.get(resonatorId);
    if (!inst) return undefined;
    return charCatalogMap.get(inst.characterId);
  }

  function getSlotsFilled(build: BuildPreset): number {
    return build.echoSlotIds.filter((id) => id !== null).length;
  }

  function isComplete(build: BuildPreset): boolean {
    return Boolean(build.weaponInstanceId) && getSlotsFilled(build) >= 5;
  }

  const filtered = useMemo(() => {
    if (!builds) return [];
    let list = builds;

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((b) =>
        b.name.toLowerCase().includes(q) || getCharName(b.resonatorId).toLowerCase().includes(q)
      );
    }

    if (roleFilter !== "all") {
      list = list.filter((b) => b.role === roleFilter);
    }
    if (completionFilter === "complete") list = list.filter(isComplete);
    else if (completionFilter === "incomplete") list = list.filter((b) => !isComplete(b));

    list = [...list].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "resonator") return getCharName(a.resonatorId).localeCompare(getCharName(b.resonatorId));
      return b.createdAt - a.createdAt;
    });

    return list;
  }, [builds, search, roleFilter, completionFilter, sortBy]);

  async function handleDelete() {
    if (!buildToDelete) return;
    await buildsRepo.delete(buildToDelete.id);
    setBuildToDelete(null);
  }

  async function handleSetDefault(build: BuildPreset) {
    await buildsRepo.setDefault(build.id, build.resonatorId);
  }

  if (!builds || !resonators || !catalogChars) {
    return (
      <PageContainer>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-pulse text-[#A1AFBC] text-sm">Loading Build Presets...</div>
        </div>
      </PageContainer>
    );
  }

  const totalBuilds = builds.length;
  const completeCount = builds.filter(isComplete).length;
  const defaultCount = builds.filter((b) => b.isDefault).length;

  return (
    <PageContainer>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#F0F3F6]">
            Build Presets
          </h2>
          <p className="text-xs text-[#A1AFBC] mt-0.5">
            {totalBuilds} Builds · {completeCount} Complete · {defaultCount} Default
          </p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-2.5">
        <MiniStat label="Total" value={totalBuilds} icon={<Layers className="h-3.5 w-3.5" />} />
        <MiniStat label="Complete" value={completeCount} icon={<CheckCircle2 className="h-3.5 w-3.5" />} />
        <MiniStat label="Default" value={defaultCount} icon={<Star className="h-3.5 w-3.5" />} />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#687887]" />
          <input
            type="text"
            placeholder="Search builds or characters..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] placeholder:text-[#687887] focus:outline-none focus:border-[#54D6CF]"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
          className="h-8 px-2.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] focus:outline-none focus:border-[#54D6CF]"
        >
          {ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        <select
          value={completionFilter}
          onChange={(e) => setCompletionFilter(e.target.value as CompletionFilter)}
          className="h-8 px-2.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] focus:outline-none focus:border-[#54D6CF]"
        >
          <option value="all">All</option>
          <option value="complete">Complete</option>
          <option value="incomplete">In Progress</option>
        </select>

        <div className="flex items-center gap-1.5 ml-auto">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-8 px-2.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] focus:outline-none focus:border-[#54D6CF]"
          >
            <option value="newest">Newest</option>
            <option value="name">Name</option>
            <option value="resonator">Resonator</option>
          </select>

          <Button variant={viewMode === "grid" ? "primary" : "ghost"} size="icon" onClick={() => setViewMode("grid")} title="Grid View">
            <LayoutGrid className="h-3.5 w-3.5" />
          </Button>
          <Button variant={viewMode === "list" ? "primary" : "ghost"} size="icon" onClick={() => setViewMode("list")} title="List View">
            <List className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No Build Presets Found"
          description={
            builds.length === 0
              ? "No build presets yet. Create build presets from any Resonator's detail page."
              : "No builds match the current filters."
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((build) => {
            const charCatalog = getCharCatalog(build.resonatorId);
            const weaponInst = build.weaponInstanceId ? weaponInstanceMap.get(build.weaponInstanceId) : undefined;
            const weaponCat = weaponInst ? weaponCatalogMap.get(weaponInst.weaponId) : undefined;
            const slotsFilled = getSlotsFilled(build);
            const complete = isComplete(build);

            return (
              <div
                key={build.id}
                className={cn(
                  "group relative flex flex-col rounded-[6px] border bg-[#151C25] hover:border-[#54D6CF]/50 transition-all duration-200",
                  build.isDefault ? "border-[#54D6CF]/40" : "border-[#2B3946]"
                )}
              >
                {/* Character Header */}
                <div className="flex items-center gap-3 p-3 border-b border-[#2B3946]/40">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-[4px] border border-[#2B3946] bg-[#0D1117]">
                    {charCatalog && (
                      <AssetImage
                        catalogId={charCatalog.id}
                        kind="resonator"
                        slot="portrait"
                        itemName={charCatalog.name}
                        element={charCatalog.element}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#F0F3F6] truncate">{build.name}</h4>
                      {build.isDefault && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-bold border border-[#54D6CF]/40 bg-[#54D6CF]/10 text-[#54D6CF] uppercase tracking-wider">
                          Default
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="text-[#A1AFBC] font-medium">{charCatalog?.name || "Unknown"}</span>
                      {charCatalog && <ElementBadge element={charCatalog.element} />}
                      <span className="text-[#687887]">·</span>
                      <span className="text-[#687887]">{build.role}</span>
                    </div>
                  </div>
                </div>

                {/* Equipment Summary */}
                <div className="p-3 space-y-2 flex-1">
                  {/* Weapon */}
                  <div className="flex items-center gap-2">
                    <Sword className="h-3.5 w-3.5 text-[#687887] shrink-0" />
                    {weaponCat ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-medium text-[#F0F3F6] truncate">{weaponCat.name}</span>
                        {weaponInst && (
                          <span className="text-[10px] text-[#A1AFBC]">Lv. {weaponInst.level} R{weaponInst.refinement}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-[#687887] italic">No weapon assigned</span>
                    )}
                  </div>

                  {/* Echo Slots */}
                  <div className="flex items-center gap-2">
                    <Disc3 className="h-3.5 w-3.5 text-[#687887] shrink-0" />
                    <div className="flex items-center gap-1.5">
                      {build.echoSlotIds.map((slotId, i) => {
                        const echoInst = slotId ? echoInstanceMap.get(slotId) : undefined;
                        const echoCat = echoInst ? echoCatalogMap.get(echoInst.echoId) : undefined;
                        const cost = echoInst?.cost;
                        return (
                          <div
                            key={i}
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded-[3px] border text-[9px] font-bold overflow-hidden p-0.5",
                              slotId && echoInst
                                ? cost === 4
                                  ? "border-[#D6B66D]/60 bg-[#D6B66D]/10 text-[#D6B66D]"
                                  : cost === 3
                                  ? "border-[#9B7BDB]/60 bg-[#9B7BDB]/10 text-[#9B7BDB]"
                                  : "border-[#54D6CF]/60 bg-[#54D6CF]/10 text-[#54D6CF]"
                                : "border-[#2B3946] bg-[#0D1117] text-[#687887]"
                            )}
                            title={echoCat?.name ? `${echoCat.name} (Cost ${cost})` : (slotId ? "Unknown Echo" : "Empty Slot")}
                          >
                            <EchoImage
                              catalogId={echoInst?.echoId}
                              iconUrl={echoCat?.icon}
                              name={echoCat?.name}
                              cost={cost}
                              className="h-full w-full"
                            />
                          </div>
                        );
                      })}
                      <span className="text-[10px] text-[#687887] ml-1">{slotsFilled}/5</span>
                    </div>
                  </div>

                  {/* Completion indicator */}
                  <div className="flex items-center gap-1.5 pt-1">
                    {complete ? (
                      <>
                        <CheckCircle2 className="h-3 w-3 text-[#54D6CF]" />
                        <span className="text-[10px] font-medium text-[#54D6CF]">Build Complete</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-3 w-3 text-[#D6B66D]" />
                        <span className="text-[10px] font-medium text-[#D6B66D]">In Progress</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between px-3 py-2 border-t border-[#2B3946]/40">
                  {!build.isDefault && (
                    <button
                      onClick={() => handleSetDefault(build)}
                      className="text-[10px] text-[#A1AFBC] hover:text-[#54D6CF] transition-colors"
                    >
                      Set as Default
                    </button>
                  )}
                  {build.isDefault && <span className="text-[10px] text-[#54D6CF]">★ Active</span>}
                  <button
                    onClick={() => setBuildToDelete(build)}
                    className="p-1 rounded hover:bg-[#E47777]/10 transition-colors ml-auto"
                    title="Delete build"
                  >
                    <Trash2 className="h-3 w-3 text-[#E47777]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden border-[#2B3946] bg-[#151C25]">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#2B3946] text-[#687887] text-left uppercase tracking-wider font-mono text-[10px]">
                  <th className="py-2.5 px-3">Build</th>
                  <th className="py-2.5 px-3">Resonator</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Weapon</th>
                  <th className="py-2.5 px-3">Echo Slots</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B3946]/50">
                {filtered.map((build) => {
                  const charCatalog = getCharCatalog(build.resonatorId);
                  const weaponInst = build.weaponInstanceId ? weaponInstanceMap.get(build.weaponInstanceId) : undefined;
                  const weaponCat = weaponInst ? weaponCatalogMap.get(weaponInst.weaponId) : undefined;
                  const complete = isComplete(build);

                  return (
                    <tr key={build.id} className="hover:bg-[#1C2632]/50 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#F0F3F6]">{build.name}</span>
                          {build.isDefault && (
                            <span className="px-1 py-0.5 rounded text-[9px] font-bold border border-[#54D6CF]/40 bg-[#54D6CF]/10 text-[#54D6CF]">
                              DEF
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          {charCatalog && (
                            <>
                              <div className="h-6 w-6 rounded-[3px] overflow-hidden bg-[#0D1117] border border-[#2B3946] shrink-0">
                                <AssetImage
                                  catalogId={charCatalog.id}
                                  kind="resonator"
                                  slot="portrait"
                                  itemName={charCatalog.name}
                                  element={charCatalog.element}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <span className="text-[#F0F3F6] font-medium">{charCatalog.name}</span>
                              <ElementBadge element={charCatalog.element} />
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#A1AFBC]">{build.role}</td>
                      <td className="py-2.5 px-3">
                        {weaponCat ? (
                          <span className="text-[#F0F3F6] font-medium">{weaponCat.name}</span>
                        ) : (
                          <span className="text-[#687887]">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1">
                          {build.echoSlotIds.map((slotId, i) => {
                            const echoInst = slotId ? echoInstanceMap.get(slotId) : undefined;
                            const echoCat = echoInst ? echoCatalogMap.get(echoInst.echoId) : undefined;
                            return (
                              <div
                                key={i}
                                className="h-6 w-6 rounded bg-[#0D1117] border border-[#2B3946] flex items-center justify-center overflow-hidden p-0.5"
                                title={echoCat?.name || "Empty"}
                              >
                                <EchoImage
                                  catalogId={echoInst?.echoId}
                                  iconUrl={echoCat?.icon}
                                  name={echoCat?.name}
                                  cost={echoInst?.cost}
                                  className="h-full w-full"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        {complete ? (
                          <div className="flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3 text-[#54D6CF]" />
                            <span className="text-[10px] text-[#54D6CF]">Complete</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3 text-[#D6B66D]" />
                            <span className="text-[10px] text-[#D6B66D]">In Progress</span>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {!build.isDefault && (
                            <button
                              onClick={() => handleSetDefault(build)}
                              className="p-1 rounded hover:bg-[#1C2632] transition-colors"
                              title="Set as default"
                            >
                              <Star className="h-3.5 w-3.5 text-[#687887]" />
                            </button>
                          )}
                          <button
                            onClick={() => setBuildToDelete(build)}
                            className="p-1 rounded hover:bg-[#E47777]/10 transition-colors"
                            title="Delete build"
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
      {buildToDelete && (
        <ConfirmDialog
          open={Boolean(buildToDelete)}
          onOpenChange={(open) => { if (!open) setBuildToDelete(null); }}
          title={`Delete "${buildToDelete.name}"?`}
          description={`Permanently remove this build preset for ${getCharName(buildToDelete.resonatorId)}? Echo and weapon instances will not be deleted.`}
          confirmLabel="Delete Build"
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
    <div className="flex items-center gap-2.5 rounded-[4px] border border-[#2B3946] bg-[#151C25] px-3 py-2">
      <div className="flex h-7 w-7 items-center justify-center rounded-[4px] bg-[#1C2632] text-[#54D6CF] border border-[#2B3946]/50">
        {icon}
      </div>
      <div>
        <div className="text-sm font-bold text-[#F0F3F6]">{value}</div>
        <div className="text-[10px] text-[#687887] uppercase tracking-wider font-mono">{label}</div>
      </div>
    </div>
  );
}
