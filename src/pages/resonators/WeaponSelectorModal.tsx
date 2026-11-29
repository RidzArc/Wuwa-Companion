import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { RarityStars } from "@/components/domain/RarityStars";
import { Sword, Check, Plus, AlertTriangle } from "lucide-react";
import type { WeaponInstance, WeaponCatalogItem, WeaponType } from "@/domain/types";
import { cn } from "@/lib/cn";

export interface WeaponSelectorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  weaponType: WeaponType;
  characterName: string;
  currentWeaponInstanceId?: string;
  inventoryWeapons: WeaponInstance[];
  catalogWeapons: WeaponCatalogItem[];
  characterMap: Map<string, string>; // resonatorInstanceId -> character name
  onSelectWeapon: (weaponInstanceId: string) => Promise<void>;
  onCreateAndEquip: (catalogWeaponId: string) => Promise<void>;
}

export function WeaponSelectorModal({
  open,
  onOpenChange,
  weaponType,
  characterName,
  currentWeaponInstanceId,
  inventoryWeapons,
  catalogWeapons,
  characterMap,
  onSelectWeapon,
  onCreateAndEquip,
}: WeaponSelectorModalProps) {
  const [submitting, setSubmitting] = useState(false);

  // Filter compatible weapons from user inventory
  const compatibleInventory = inventoryWeapons.filter((w) => {
    const cat = catalogWeapons.find((cw) => cw.id === w.weaponId);
    return cat?.type === weaponType;
  });

  // Filter compatible weapons from catalog
  const compatibleCatalog = catalogWeapons.filter((w) => w.type === weaponType);

  async function handleSelect(id: string) {
    setSubmitting(true);
    try {
      await onSelectWeapon(id);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreate(catalogId: string) {
    setSubmitting(true);
    try {
      await onCreateAndEquip(catalogId);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Sword className="h-5 w-5 text-[#54D6CF]" />
            <DialogTitle className="text-base font-bold text-[#F0F3F6]">
              Equip {weaponType} for {characterName}
            </DialogTitle>
          </div>
          <DialogDescription>
            Select an existing weapon from your armory or register a new one from the catalog.
          </DialogDescription>
        </DialogHeader>

        {/* SECTION 1: Owned Weapons in Armory */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#687887] uppercase tracking-wider font-mono">
              Your Armory ({compatibleInventory.length})
            </span>
          </div>

          {compatibleInventory.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-[#2B3946] bg-[#0D1117] p-4 text-center text-xs text-[#A1AFBC]">
              No {weaponType} found in your inventory. You can craft one from the catalog below.
            </div>
          ) : (
            <div className="space-y-2">
              {compatibleInventory.map((inst) => {
                const cat = catalogWeapons.find((cw) => cw.id === inst.weaponId);
                const isCurrent = inst.id === currentWeaponInstanceId;
                const assignedTo = inst.assignedResonatorId ? characterMap.get(inst.assignedResonatorId) : null;

                return (
                  <div
                    key={inst.id}
                    className={cn(
                      "flex items-center justify-between p-3 rounded-[6px] border bg-[#0D1117] transition-colors",
                      isCurrent ? "border-[#54D6CF] bg-[#54D6CF]/5" : "border-[#2B3946] hover:border-[#54D6CF]/50"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-[4px] bg-[#1C2632] flex items-center justify-center border border-[#2B3946] text-[#54D6CF] shrink-0">
                        <Sword className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#F0F3F6]">{cat?.name || "Weapon"}</span>
                          {cat && <RarityStars rarity={cat.rarity as 4 | 5} />}
                        </div>
                        <div className="text-[11px] text-[#A1AFBC]">
                          Lv. {inst.level} · R{inst.refinement} · Base ATK {cat?.baseAtk || "—"} · {cat?.subStatKey} {cat?.subStatValue}
                        </div>
                        {assignedTo && !isCurrent && (
                          <div className="flex items-center gap-1 text-[10px] text-[#E5B76D] mt-0.5">
                            <AlertTriangle className="h-3 w-3" />
                            <span>Currently on {assignedTo} (will transfer)</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      {isCurrent ? (
                        <span className="flex items-center gap-1 text-xs font-semibold text-[#54D6CF] px-3 py-1 rounded-[4px] bg-[#54D6CF]/10 border border-[#54D6CF]/30">
                          <Check className="h-3.5 w-3.5" /> Equipped
                        </span>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={submitting}
                          onClick={() => handleSelect(inst.id)}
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

        {/* SECTION 2: Available Catalog Weapons to Register */}
        <div className="space-y-3 pt-4 border-t border-[#2B3946]/50">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#687887] uppercase tracking-wider font-mono">
              Register & Equip from Catalog ({compatibleCatalog.length})
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {compatibleCatalog.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between p-2.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] hover:border-[#54D6CF]/40 transition-colors"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-xs font-bold text-[#F0F3F6] truncate">{cat.name}</span>
                    <RarityStars rarity={cat.rarity as 4 | 5} />
                  </div>
                  <div className="text-[10px] text-[#A1AFBC] truncate">
                    Base ATK {cat.baseAtk} · {cat.subStatKey} {cat.subStatValue}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 h-7 text-xs text-[#54D6CF] hover:bg-[#54D6CF]/10"
                  disabled={submitting}
                  onClick={() => handleCreate(cat.id)}
                >
                  <Plus className="h-3 w-3 mr-1" /> Add
                </Button>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
