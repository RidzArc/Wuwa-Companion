import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Search,
  LayoutGrid,
  List,
  Star,
  ArrowUpDown,
  Filter,
  Trash2,
  Cloud,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { KuroSyncModal } from "@/components/domain/KuroSyncModal";
import { ResonatorCard } from "@/components/domain/ResonatorCard";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { BuildStatusBadge } from "@/components/domain/BuildStatusBadge";
import { RarityStars } from "@/components/domain/RarityStars";
import { AssetImage } from "@/components/domain/AssetImage";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import type {
  CharacterCatalogItem,
  ResonatorInstance,
  ElementType,
  WeaponType,
  BuildStatus,
} from "@/domain/types";

const ELEMENTS: ElementType[] = [
  "Glacio",
  "Fusion",
  "Electro",
  "Aero",
  "Spectro",
  "Havoc",
];

const WEAPONS: WeaponType[] = [
  "Broadblade",
  "Sword",
  "Pistols",
  "Gauntlets",
  "Rectifier",
];

const STATUSES: BuildStatus[] = [
  "Optimized",
  "Recommended",
  "In Progress",
];

type OwnershipFilter = "all" | "owned" | "unowned";
type SortOption = "rarity" | "level" | "name" | "sequence" | "status";

export function ResonatorsPage() {
  const navigate = useNavigate();

  // 1. Data queries
  const catalogCharacters = useLiveQuery<CharacterCatalogItem[]>(
    () => catalogRepo.getCharacters(),
    []
  );
  const accountResonators = useLiveQuery<ResonatorInstance[]>(
    () => resonatorsRepo.getAll(),
    []
  );

  // 2. UI Filters state
  const [search, setSearch] = useState("");
  const [selectedElement, setSelectedElement] = useState<ElementType | "all">("all");
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponType | "all">("all");
  const [selectedRarity, setSelectedRarity] = useState<number | "all">("all");
  const [selectedStatus, setSelectedStatus] = useState<BuildStatus | "all">("all");
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("rarity");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [resonatorToRemove, setResonatorToRemove] = useState<{ instance: ResonatorInstance; catalog: CharacterCatalogItem } | null>(null);
  const [removing, setRemoving] = useState(false);
  const [kuroSyncOpen, setKuroSyncOpen] = useState(false);

  // Map user resonator records by characterId
  const resonatorMap = useMemo(() => {
    const map = new Map<string, ResonatorInstance>();
    if (accountResonators) {
      for (const res of accountResonators) {
        map.set(res.characterId, res);
      }
    }
    return map;
  }, [accountResonators]);

  // Combined character list (all catalog characters paired with account instance if owned)
  const unifiedRoster = useMemo(() => {
    if (!catalogCharacters) return [];

    return catalogCharacters.map((cat) => {
      const instance = resonatorMap.get(cat.id);
      return {
        catalog: cat,
        instance: instance || null,
        isOwned: Boolean(instance?.owned),
      };
    });
  }, [catalogCharacters, resonatorMap]);

  // Filtered & Sorted items
  const filteredRoster = useMemo(() => {
    return unifiedRoster
      .filter(({ catalog, instance, isOwned }) => {
        // Ownership filter
        if (ownershipFilter === "owned" && !isOwned) return false;
        if (ownershipFilter === "unowned" && isOwned) return false;

        // Element filter
        if (selectedElement !== "all" && catalog.element !== selectedElement) return false;

        // Weapon filter
        if (selectedWeapon !== "all" && catalog.weaponType !== selectedWeapon) return false;

        // Rarity filter
        if (selectedRarity !== "all" && catalog.rarity !== selectedRarity) return false;

        // Status filter
        if (selectedStatus !== "all") {
          if (!instance || instance.buildStatus !== selectedStatus) return false;
        }

        // Search query
        if (search.trim()) {
          const q = search.toLowerCase();
          const nameMatch = catalog.name.toLowerCase().includes(q);
          const elementMatch = catalog.element.toLowerCase().includes(q);
          const weaponMatch = catalog.weaponType.toLowerCase().includes(q);
          if (!nameMatch && !elementMatch && !weaponMatch) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Owned first if "all"
        if (a.isOwned !== b.isOwned) {
          return a.isOwned ? -1 : 1;
        }

        if (sortBy === "rarity") {
          if (b.catalog.rarity !== a.catalog.rarity) {
            return b.catalog.rarity - a.catalog.rarity;
          }
          return a.catalog.name.localeCompare(b.catalog.name);
        }

        if (sortBy === "level") {
          const lvlA = a.instance?.level || 0;
          const lvlB = b.instance?.level || 0;
          if (lvlB !== lvlA) return lvlB - lvlA;
          return b.catalog.rarity - a.catalog.rarity;
        }

        if (sortBy === "sequence") {
          const seqA = a.instance?.sequence || 0;
          const seqB = b.instance?.sequence || 0;
          if (seqB !== seqA) return seqB - seqA;
          return b.catalog.rarity - a.catalog.rarity;
        }

        if (sortBy === "name") {
          return a.catalog.name.localeCompare(b.catalog.name);
        }

        return 0;
      });
  }, [
    unifiedRoster,
    ownershipFilter,
    selectedElement,
    selectedWeapon,
    selectedRarity,
    selectedStatus,
    search,
    sortBy,
  ]);

  async function handleToggleFavorite(instanceId: string, e: React.MouseEvent) {
    e.stopPropagation();
    await resonatorsRepo.toggleFavorite(instanceId);
  }

  function handleCardClick(catalogItem: CharacterCatalogItem, _instance?: ResonatorInstance | null) {
    const slug = catalogItem.id.replace(/^resonator:/, "");
    navigate(`/resonators/${slug}`);
  }

  async function handleConfirmRemove() {
    if (!resonatorToRemove) return;
    setRemoving(true);
    try {
      await resonatorsRepo.remove(resonatorToRemove.instance.id);
      setResonatorToRemove(null);
    } finally {
      setRemoving(false);
    }
  }

  const ownedCount = accountResonators?.filter((r) => r.owned).length || 0;
  const totalCatalogCount = catalogCharacters?.length || 0;

  return (
    <PageContainer>
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#F0F3F6]">
            Resonator Management
          </h2>
          <p className="text-xs md:text-sm text-[#A1AFBC]">
            Account roster overview · {ownedCount} of {totalCatalogCount} Resonators acquired
          </p>
        </div>

        {/* View mode toggle, Kuro Sync, & Roster stats */}
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setKuroSyncOpen(true)}
            className="text-xs h-8 gap-1.5 text-[#54D6CF] border-[#54D6CF]/30 bg-[#54D6CF]/10 hover:bg-[#54D6CF]/20"
            title="Import in-game roster from Kuro Games"
          >
            <Cloud className="h-3.5 w-3.5" />
            <span>Sync Kuro Roster</span>
          </Button>

          <div className="flex items-center rounded-[4px] border border-[#2B3946] bg-[#151C25] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-[3px] transition-colors ${
                viewMode === "grid"
                  ? "bg-[#1C2632] text-[#54D6CF]"
                  : "text-[#A1AFBC] hover:text-[#F0F3F6]"
              }`}
              title="Grid View"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-[3px] transition-colors ${
                viewMode === "list"
                  ? "bg-[#1C2632] text-[#54D6CF]"
                  : "text-[#A1AFBC] hover:text-[#F0F3F6]"
              }`}
              title="Compact List View"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter and Search Controls Bar */}
      <div className="space-y-3 rounded-[6px] border border-[#2B3946] bg-[#151C25] p-3.5 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687887]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by character name, element, or weapon type..."
              className="w-full rounded-[4px] border border-[#2B3946] bg-[#0D1117] pl-9 pr-3 py-1.5 text-xs text-[#F0F3F6] placeholder-[#687887] focus:border-[#54D6CF] focus:outline-none transition-colors"
            />
          </div>

          {/* Ownership Filter Segmented control */}
          <div className="flex items-center rounded-[4px] border border-[#2B3946] bg-[#0D1117] p-0.5 w-full sm:w-auto shrink-0 text-xs">
            {(["all", "owned", "unowned"] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setOwnershipFilter(filter)}
                className={`flex-1 sm:flex-none px-3 py-1 font-semibold rounded-[3px] capitalize transition-colors ${
                  ownershipFilter === filter
                    ? "bg-[#1C2632] text-[#54D6CF] shadow-xs"
                    : "text-[#A1AFBC] hover:text-[#F0F3F6]"
                }`}
              >
                {filter === "all" ? "All Roster" : filter}
              </button>
            ))}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto shrink-0 text-xs">
            <ArrowUpDown className="h-3.5 w-3.5 text-[#687887]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-[4px] border border-[#2B3946] bg-[#0D1117] px-2 py-1.5 text-xs text-[#F0F3F6] focus:border-[#54D6CF] focus:outline-none"
            >
              <option value="rarity">Sort by: Rarity</option>
              <option value="level">Sort by: Level</option>
              <option value="sequence">Sort by: Sequence</option>
              <option value="name">Sort by: Name (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Multi-facet Filter Pills */}
        <div className="pt-2 border-t border-[#2B3946]/50 flex flex-wrap items-center gap-2 text-xs">
          {/* Elements Filter */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedElement("all")}
              className={`px-2 py-0.5 rounded-[3px] font-medium transition-colors ${
                selectedElement === "all"
                  ? "bg-[#54D6CF]/20 text-[#54D6CF] border border-[#54D6CF]/40"
                  : "bg-[#0D1117] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
              }`}
            >
              All Elements
            </button>
            {ELEMENTS.map((el) => (
              <button
                key={el}
                type="button"
                onClick={() => setSelectedElement(selectedElement === el ? "all" : el)}
                className={`px-2 py-0.5 rounded-[3px] font-medium transition-colors ${
                  selectedElement === el
                    ? "bg-[#1C2632] text-[#54D6CF] border border-[#54D6CF]"
                    : "bg-[#0D1117] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
                }`}
              >
                {el}
              </button>
            ))}
          </div>

          <span className="text-[#2B3946] hidden md:inline">|</span>

          {/* Rarity Filter */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedRarity(selectedRarity === 5 ? "all" : 5)}
              className={`px-2 py-0.5 rounded-[3px] font-medium transition-colors ${
                selectedRarity === 5
                  ? "bg-[#D6B66D]/20 text-[#D6B66D] border border-[#D6B66D]/50"
                  : "bg-[#0D1117] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
              }`}
            >
              5★ Only
            </button>
            <button
              type="button"
              onClick={() => setSelectedRarity(selectedRarity === 4 ? "all" : 4)}
              className={`px-2 py-0.5 rounded-[3px] font-medium transition-colors ${
                selectedRarity === 4
                  ? "bg-[#A87FFB]/20 text-[#A87FFB] border border-[#A87FFB]/50"
                  : "bg-[#0D1117] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
              }`}
            >
              4★ Only
            </button>
          </div>

          <span className="text-[#2B3946] hidden md:inline">|</span>

          {/* Weapon Selector */}
          <select
            value={selectedWeapon}
            onChange={(e) => setSelectedWeapon(e.target.value as WeaponType | "all")}
            className="rounded-[3px] border border-[#2B3946] bg-[#0D1117] px-2 py-0.5 text-xs text-[#A1AFBC] focus:border-[#54D6CF] focus:outline-none"
          >
            <option value="all">All Weapons</option>
            {WEAPONS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>

          {/* Build Status Selector */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value as BuildStatus | "all")}
            className="rounded-[3px] border border-[#2B3946] bg-[#0D1117] px-2 py-0.5 text-xs text-[#A1AFBC] focus:border-[#54D6CF] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Roster Display Area */}
      {filteredRoster.length === 0 ? (
        <EmptyState
          icon={<Filter className="h-6 w-6" />}
          title="No Matching Resonators"
          description="No characters matched your selected filter criteria. Try clearing some filters or searching for another name."
          action={{
            label: "Reset All Filters",
            onClick: () => {
              setSearch("");
              setSelectedElement("all");
              setSelectedWeapon("all");
              setSelectedRarity("all");
              setSelectedStatus("all");
              setOwnershipFilter("all");
            },
          }}
        />
      ) : viewMode === "grid" ? (
        /* GRID VIEW (Blueprint §5.1 & Reference Image Card Layout) */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
          {filteredRoster.map(({ catalog, instance, isOwned }) => {
            // Render unowned characters with guide access
            if (!isOwned) {
              return (
                <div
                  key={catalog.id}
                  onClick={() => handleCardClick(catalog, instance)}
                  className="group flex flex-col transition-all duration-200 select-none cursor-pointer"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[8px] border border-dashed border-[#2B3946] bg-[#151C25]/60 transition-all duration-300 group-hover:border-[#54D6CF]/70 group-hover:shadow-md">
                    <AssetImage
                      catalogId={catalog.id}
                      kind="resonator"
                      slot="portrait"
                      itemName={catalog.name}
                      element={catalog.element}
                      className="h-full w-full object-cover object-top grayscale opacity-60 transition-all duration-300 group-hover:scale-105 group-hover:grayscale-0 group-hover:opacity-100"
                    />

                    {/* Top-Right: Unowned Tag */}
                    <div className="absolute top-2 right-2 z-10">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#0D1117]/90 text-[#A1AFBC] border border-[#2B3946]">
                        Unowned
                      </span>
                    </div>

                    {/* Bottom Guide Prompt Overlay */}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D1117] via-[#0D1117]/80 to-transparent p-2 pt-5 flex flex-col items-center justify-end text-center z-10">
                      <span className="text-[10px] font-bold text-[#54D6CF] group-hover:underline">
                        View Kuro Guide →
                      </span>
                    </div>

                    {/* Rarity Bottom Line */}
                    <div
                      className={`absolute bottom-0 left-0 right-0 h-[3px] ${
                        catalog.rarity === 5 ? "bg-[#D6B66D]/50" : "bg-[#A87FFB]/50"
                      }`}
                    />
                  </div>
                  <div className="pt-2 pb-0.5 text-center">
                    <h4 className="text-xs sm:text-sm font-semibold text-[#A1AFBC] truncate group-hover:text-[#F0F3F6]">
                      {catalog.name}
                    </h4>
                  </div>
                </div>
              );
            }

            // Render owned card using our approved ResonatorCard
            return (
              <ResonatorCard
                key={instance!.id}
                instance={instance!}
                catalogItem={catalog}
                onToggleFavorite={handleToggleFavorite}
                onRemove={(_instId, _e) => {
                  setResonatorToRemove({ instance: instance!, catalog });
                }}
                onClick={() => handleCardClick(catalog, instance)}
              />
            );
          })}
        </div>
      ) : (
        /* COMPACT LIST VIEW (Blueprint §5.1) */
        <Card className="overflow-hidden border-[#2B3946] bg-[#151C25]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#1C2632] text-[#A1AFBC] uppercase font-bold text-[10px] tracking-wider border-b border-[#2B3946]">
                <tr>
                  <th className="py-2.5 px-3">Resonator</th>
                  <th className="py-2.5 px-3">Rarity</th>
                  <th className="py-2.5 px-3">Element</th>
                  <th className="py-2.5 px-3">Weapon</th>
                  <th className="py-2.5 px-3">Level</th>
                  <th className="py-2.5 px-3">Sequence</th>
                  <th className="py-2.5 px-3">Build Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B3946]/50">
                {filteredRoster.map(({ catalog, instance, isOwned }) => (
                  <tr
                    key={catalog.id}
                    onClick={() => handleCardClick(catalog, instance)}
                    className="hover:bg-[#1C2632]/50 transition-colors cursor-pointer"
                  >
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-[4px] overflow-hidden bg-[#0D1117] shrink-0 border border-[#2B3946]">
                          <AssetImage
                            catalogId={catalog.id}
                            kind="resonator"
                            slot="portrait"
                            itemName={catalog.name}
                            element={catalog.element}
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <div>
                          <div className="font-semibold text-[#F0F3F6] flex items-center gap-1.5">
                            <span>{catalog.name}</span>
                            {instance?.favorite && (
                              <Star className="h-3 w-3 fill-[#D6B66D] text-[#D6B66D]" />
                            )}
                          </div>
                          {!isOwned && (
                            <span className="text-[10px] text-[#687887]">Unowned</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <RarityStars rarity={catalog.rarity} />
                    </td>
                    <td className="py-2 px-3">
                      <ElementBadge element={catalog.element} />
                    </td>
                    <td className="py-2 px-3 text-[#A1AFBC]">
                      {catalog.weaponType}
                    </td>
                    <td className="py-2 px-3">
                      {isOwned ? (
                        <span className="font-semibold text-[#F0F3F6]">
                          Lv. {instance!.level}
                        </span>
                      ) : (
                        <span className="text-[#687887]">-</span>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      {isOwned ? (
                        <span className="font-semibold text-[#D6B66D]">
                          S{instance!.sequence}
                        </span>
                      ) : (
                        <span className="text-[#687887]">-</span>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      {isOwned ? (
                        <BuildStatusBadge status={instance!.buildStatus} />
                      ) : (
                        <span className="text-[#687887] text-[11px]">Unbuilt</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {isOwned ? (
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs text-[#54D6CF]"
                            onClick={() => handleCardClick(catalog, instance)}
                          >
                            Inspect →
                          </Button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setResonatorToRemove({ instance: instance!, catalog });
                            }}
                            title={`Remove ${catalog.name} from Roster`}
                            className="p-1.5 rounded hover:bg-[#E47777]/10 text-[#687887] hover:text-[#E47777] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-[#687887] font-mono">
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Remove Character from Roster Modal */}
      {resonatorToRemove && (
        <ConfirmDialog
          open={Boolean(resonatorToRemove)}
          onOpenChange={(open) => !open && setResonatorToRemove(null)}
          title={`Remove ${resonatorToRemove.catalog.name}?`}
          description={`Remove ${resonatorToRemove.catalog.name} from your account roster? All associated build presets and team assignments will be removed. Equipped weapons and echoes will safely return to your inventory.`}
          confirmLabel="Remove from Roster"
          cancelLabel="Keep in Roster"
          intent="danger"
          loading={removing}
          onConfirm={handleConfirmRemove}
        >
          <div className="flex items-center gap-3.5 rounded-[6px] border border-[#E47777]/30 bg-[#0D1117] p-3">
            <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-[4px] border border-[#2B3946] bg-[#151C25]">
              <AssetImage
                catalogId={resonatorToRemove.catalog.id}
                kind="resonator"
                slot="portrait"
                itemName={resonatorToRemove.catalog.name}
                element={resonatorToRemove.catalog.element}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#F0F3F6]">{resonatorToRemove.catalog.name}</span>
                <ElementBadge element={resonatorToRemove.catalog.element} />
              </div>
              <div className="text-[11px] text-[#A1AFBC]">
                Level {resonatorToRemove.instance.level} · S{resonatorToRemove.instance.sequence} · {resonatorToRemove.instance.buildStatus}
              </div>
            </div>
          </div>
        </ConfirmDialog>
      )}

      {/* Kuro Account Sync Modal */}
      <KuroSyncModal
        open={kuroSyncOpen}
        onOpenChange={setKuroSyncOpen}
      />
    </PageContainer>
  );
}
