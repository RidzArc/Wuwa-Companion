import { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Search,
  LayoutGrid,
  List,
  Lock,
  Unlock,
  Trash2,
  Sword,
  User,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RarityStars } from "@/components/domain/RarityStars";
import { weaponsRepo } from "@/data/repositories/weaponsRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import type {
  WeaponInstance,
  WeaponCatalogItem,
  WeaponType,
  Rarity,
  CharacterCatalogItem,
  ResonatorInstance,
} from "@/domain/types";
import { cn } from "@/lib/cn";

type TypeFilter = WeaponType | "all";
type RarityFilter = Rarity | 3 | "all";
type AssignFilter = "all" | "assigned" | "unassigned";
type SortOption = "name" | "rarity" | "level" | "newest";

const TYPE_OPTIONS: { label: string; value: TypeFilter }[] = [
  { label: "All Types", value: "all" },
  { label: "Broadblade", value: "Broadblade" },
  { label: "Sword", value: "Sword" },
  { label: "Pistols", value: "Pistols" },
  { label: "Gauntlets", value: "Gauntlets" },
  { label: "Rectifier", value: "Rectifier" },
];

const RARITY_COLORS: Record<number, string> = {
  5: "border-[#D6B66D]/60 bg-[#D6B66D]/10 text-[#D6B66D]",
  4: "border-[#9B7BDB]/60 bg-[#9B7BDB]/10 text-[#9B7BDB]",
  3: "border-[#54A7CF]/60 bg-[#54A7CF]/10 text-[#54A7CF]",
};

export function WeaponsPage() {
  const weapons = useLiveQuery<WeaponInstance[]>(() => weaponsRepo.getAll(), []);
  const catalogWeapons = useLiveQuery<WeaponCatalogItem[]>(() => catalogRepo.getWeapons(), []);
  const resonators = useLiveQuery<ResonatorInstance[]>(() => resonatorsRepo.getAll(), []);
  const catalogChars = useLiveQuery<CharacterCatalogItem[]>(() => catalogRepo.getCharacters(), []);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>("all");
  const [assignFilter, setAssignFilter] = useState<AssignFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("rarity");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [weaponToDelete, setWeaponToDelete] = useState<WeaponInstance | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const weaponMap = useMemo(() => {
    const map = new Map<string, WeaponCatalogItem>();
    if (catalogWeapons) for (const w of catalogWeapons) map.set(w.id, w);
    return map;
  }, [catalogWeapons]);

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

  function getAssignedCharName(resId?: string): string | null {
    if (!resId) return null;
    const inst = resInstanceMap.get(resId);
    if (!inst) return null;
    const cat = charCatalogMap.get(inst.characterId);
    return cat?.name || null;
  }

  const filtered = useMemo(() => {
    if (!weapons) return [];
    let list = weapons;

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((w) => {
        const catalog = weaponMap.get(w.weaponId);
        return catalog?.name.toLowerCase().includes(q);
      });
    }

    if (typeFilter !== "all") {
      list = list.filter((w) => weaponMap.get(w.weaponId)?.type === typeFilter);
    }
    if (rarityFilter !== "all") {
      list = list.filter((w) => weaponMap.get(w.weaponId)?.rarity === rarityFilter);
    }
    if (assignFilter === "assigned") list = list.filter((w) => w.assignedResonatorId);
    else if (assignFilter === "unassigned") list = list.filter((w) => !w.assignedResonatorId);

    list = [...list].sort((a, b) => {
      const ca = weaponMap.get(a.weaponId);
      const cb = weaponMap.get(b.weaponId);
      if (sortBy === "name") return (ca?.name || "").localeCompare(cb?.name || "");
      if (sortBy === "rarity") return (cb?.rarity || 0) - (ca?.rarity || 0) || b.level - a.level;
      if (sortBy === "level") return b.level - a.level || (cb?.rarity || 0) - (ca?.rarity || 0);
      return b.createdAt - a.createdAt;
    });

    return list;
  }, [weapons, search, typeFilter, rarityFilter, assignFilter, sortBy, weaponMap]);

  async function handleToggleLock(weapon: WeaponInstance) {
    await weaponsRepo.upsert({ ...weapon, locked: !weapon.locked });
  }

  async function handleDelete() {
    if (!weaponToDelete) return;
    try {
      await weaponsRepo.deleteWithCheck(weaponToDelete.id);
      setWeaponToDelete(null);
      setDeleteError(null);
    } catch (err: any) {
      setDeleteError(err.message);
    }
  }

  const totalWeapons = weapons?.length ?? 0;
  const assignedCount = weapons?.filter((w) => w.assignedResonatorId).length ?? 0;
  const lockedCount = weapons?.filter((w) => w.locked).length ?? 0;

  if (!weapons || !catalogWeapons) {
    return (
      <PageContainer>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-pulse text-[#A1AFBC] text-sm">Loading Weapon Armory...</div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#F0F3F6]">
            Weapon Armory
          </h2>
          <p className="text-xs text-[#A1AFBC] mt-0.5">
            {totalWeapons} Weapons · {assignedCount} Assigned · {lockedCount} Locked
          </p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-2.5">
        <MiniStat label="Total" value={totalWeapons} icon={<Sword className="h-3.5 w-3.5" />} />
        <MiniStat label="Assigned" value={assignedCount} icon={<User className="h-3.5 w-3.5" />} />
        <MiniStat label="Locked" value={lockedCount} icon={<Lock className="h-3.5 w-3.5" />} />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#687887]" />
          <input
            type="text"
            placeholder="Search weapons..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] placeholder:text-[#687887] focus:outline-none focus:border-[#54D6CF]"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
          className="h-8 px-2.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] focus:outline-none focus:border-[#54D6CF]"
        >
          {TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        <select
          value={String(rarityFilter)}
          onChange={(e) => setRarityFilter(e.target.value === "all" ? "all" : (Number(e.target.value) as Rarity))}
          className="h-8 px-2.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] focus:outline-none focus:border-[#54D6CF]"
        >
          <option value="all">All Rarity</option>
          <option value="5">★★★★★</option>
          <option value="4">★★★★</option>
          <option value="3">★★★</option>
        </select>

        <select
          value={assignFilter}
          onChange={(e) => setAssignFilter(e.target.value as AssignFilter)}
          className="h-8 px-2.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] focus:outline-none focus:border-[#54D6CF]"
        >
          <option value="all">All Status</option>
          <option value="assigned">Assigned</option>
          <option value="unassigned">Unassigned</option>
        </select>

        <div className="flex items-center gap-1.5 ml-auto">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-8 px-2.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-xs text-[#F0F3F6] focus:outline-none focus:border-[#54D6CF]"
          >
            <option value="rarity">Rarity</option>
            <option value="name">Name</option>
            <option value="level">Level</option>
            <option value="newest">Newest</option>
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
          icon={<Sword className="h-5 w-5" />}
          title="No Weapons Found"
          description={
            weapons.length === 0
              ? "Your weapon armory is empty. Equip weapons from Resonator Management or sync your Kuro account."
              : "No weapons match the current filters."
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
          {filtered.map((weapon) => {
            const catalog = weaponMap.get(weapon.weaponId);
            const assignedName = getAssignedCharName(weapon.assignedResonatorId);
            return (
              <WeaponCard
                key={weapon.id}
                weapon={weapon}
                catalog={catalog}
                assignedTo={assignedName}
                onToggleLock={() => handleToggleLock(weapon)}
                onDelete={() => { setDeleteError(null); setWeaponToDelete(weapon); }}
              />
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden border-[#2B3946] bg-[#151C25]">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#2B3946] text-[#687887] text-left uppercase tracking-wider font-mono text-[10px]">
                  <th className="py-2.5 px-3">Weapon</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Rarity</th>
                  <th className="py-2.5 px-3">Level</th>
                  <th className="py-2.5 px-3">Refinement</th>
                  <th className="py-2.5 px-3">Base ATK</th>
                  <th className="py-2.5 px-3">Sub Stat</th>
                  <th className="py-2.5 px-3">Assigned</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B3946]/50">
                {filtered.map((weapon) => {
                  const catalog = weaponMap.get(weapon.weaponId);
                  const assignedName = getAssignedCharName(weapon.assignedResonatorId);
                  const rarity = catalog?.rarity || 4;
                  return (
                    <tr key={weapon.id} className="hover:bg-[#1C2632]/50 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className={cn(
                            "flex h-7 w-7 items-center justify-center rounded-[4px] border shrink-0",
                            RARITY_COLORS[rarity] || RARITY_COLORS[4]
                          )}>
                            <Sword className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <span className="font-semibold text-[#F0F3F6]">{catalog?.name || "Unknown"}</span>
                            {weapon.locked && <Lock className="inline ml-1 h-3 w-3 text-[#D6B66D]" />}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#A1AFBC]">{catalog?.type || "—"}</td>
                      <td className="py-2.5 px-3"><RarityStars rarity={rarity as 4 | 5} /></td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-[#F0F3F6]">Lv. {weapon.level}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] font-bold border",
                          weapon.refinement >= 5 ? "border-[#D6B66D]/60 bg-[#D6B66D]/10 text-[#D6B66D]" : "border-[#2B3946] bg-[#0D1117] text-[#A1AFBC]"
                        )}>
                          R{weapon.refinement}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#F0F3F6] font-medium">{catalog?.baseAtk || "—"}</td>
                      <td className="py-2.5 px-3">
                        <span className="text-[#A1AFBC]">{catalog?.subStatKey}</span>
                        <span className="ml-1 text-[#54D6CF]">{catalog?.subStatValue}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        {assignedName ? (
                          <span className="text-[#54D6CF] font-medium">{assignedName}</span>
                        ) : (
                          <span className="text-[#687887]">Unassigned</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleToggleLock(weapon)}
                            className="p-1 rounded hover:bg-[#1C2632] transition-colors"
                            title={weapon.locked ? "Unlock" : "Lock"}
                          >
                            {weapon.locked ? (
                              <Lock className="h-3.5 w-3.5 text-[#D6B66D]" />
                            ) : (
                              <Unlock className="h-3.5 w-3.5 text-[#687887]" />
                            )}
                          </button>
                          <button
                            onClick={() => { setDeleteError(null); setWeaponToDelete(weapon); }}
                            className="p-1 rounded hover:bg-[#E47777]/10 transition-colors"
                            title="Delete weapon"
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
      {weaponToDelete && (
        <ConfirmDialog
          open={Boolean(weaponToDelete)}
          onOpenChange={(open) => { if (!open) { setWeaponToDelete(null); setDeleteError(null); } }}
          title={`Delete ${weaponMap.get(weaponToDelete.weaponId)?.name || "Weapon"}?`}
          description={
            deleteError ||
            `Permanently remove this ${weaponMap.get(weaponToDelete.weaponId)?.name || "weapon"} (Lv. ${weaponToDelete.level}, R${weaponToDelete.refinement})?${
              weaponToDelete.assignedResonatorId ? ` It is currently assigned to ${getAssignedCharName(weaponToDelete.assignedResonatorId) || "a resonator"}.` : ""
            }`
          }
          confirmLabel="Delete Weapon"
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

function WeaponCard({
  weapon,
  catalog,
  assignedTo,
  onToggleLock,
  onDelete,
}: {
  weapon: WeaponInstance;
  catalog?: WeaponCatalogItem;
  assignedTo: string | null;
  onToggleLock: () => void;
  onDelete: () => void;
}) {
  const rarity = catalog?.rarity || 4;

  return (
    <div className="group relative flex flex-col rounded-[6px] border border-[#2B3946] bg-[#151C25] hover:border-[#54D6CF]/50 transition-all duration-200">
      {/* Rarity Stripe */}
      <div
        className={cn(
          "h-[3px] rounded-t-[6px]",
          rarity === 5
            ? "bg-gradient-to-r from-[#D6B66D]/80 via-[#F5E0A0] to-[#D6B66D]/80"
            : rarity === 4
            ? "bg-gradient-to-r from-[#9B7BDB]/80 via-[#c4aff0] to-[#9B7BDB]/80"
            : "bg-gradient-to-r from-[#54A7CF]/80 via-[#7ec9e8] to-[#54A7CF]/80"
        )}
      />

      {/* Weapon Icon + Name */}
      <div className="flex items-start gap-2 p-2.5 pb-1.5">
        <div className={cn(
          "flex h-9 w-9 items-center justify-center rounded-[4px] border shrink-0",
          RARITY_COLORS[rarity] || RARITY_COLORS[4]
        )}>
          <Sword className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-xs font-semibold text-[#F0F3F6] truncate">{catalog?.name || "Unknown"}</h4>
          <span className="text-[10px] text-[#687887]">{catalog?.type || "Weapon"}</span>
        </div>
      </div>

      {/* Stats */}
      <div className="px-2.5 py-1.5 border-y border-[#2B3946]/40 space-y-1">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-[#687887]">Base ATK</span>
          <span className="text-[#F0F3F6] font-medium">{catalog?.baseAtk || "—"}</span>
        </div>
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-[#687887]">{catalog?.subStatKey || "Sub Stat"}</span>
          <span className="text-[#54D6CF] font-medium">{catalog?.subStatValue || "—"}</span>
        </div>
      </div>

      {/* Level / Refinement / Assignment */}
      <div className="px-2.5 py-2 space-y-1.5 flex-1">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#F0F3F6]">Lv. {weapon.level}</span>
          <span className={cn(
            "px-1.5 py-0.5 rounded text-[10px] font-bold border",
            weapon.refinement >= 5 ? "border-[#D6B66D]/60 bg-[#D6B66D]/10 text-[#D6B66D]" : "border-[#2B3946] bg-[#0D1117] text-[#A1AFBC]"
          )}>
            R{weapon.refinement}
          </span>
        </div>
        {assignedTo ? (
          <div className="flex items-center gap-1 text-[10px]">
            <User className="h-3 w-3 text-[#54D6CF]" />
            <span className="text-[#54D6CF] font-medium truncate">{assignedTo}</span>
          </div>
        ) : (
          <span className="text-[10px] text-[#687887] italic">Unassigned</span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end px-2.5 py-1.5 border-t border-[#2B3946]/40 gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => { e.stopPropagation(); onToggleLock(); }}
          className="p-1 rounded hover:bg-[#1C2632] transition-colors"
          title={weapon.locked ? "Unlock" : "Lock"}
        >
          {weapon.locked ? <Lock className="h-3 w-3 text-[#D6B66D]" /> : <Unlock className="h-3 w-3 text-[#687887]" />}
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="p-1 rounded hover:bg-[#E47777]/10 transition-colors"
          title="Delete"
        >
          <Trash2 className="h-3 w-3 text-[#E47777]" />
        </button>
      </div>

      {/* Lock Badge */}
      {weapon.locked && (
        <div className="absolute top-4 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#D6B66D]/15 border border-[#D6B66D]/40">
          <Lock className="h-2.5 w-2.5 text-[#D6B66D]" />
        </div>
      )}
    </div>
  );
}
