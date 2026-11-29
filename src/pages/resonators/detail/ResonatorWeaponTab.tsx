import DOMPurify from "dompurify";
import { useState } from "react";
import { Sword, Check } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ResonatorInstance, CharacterCatalogItem, WeaponCatalogItem, WeaponInstance } from "@/domain/types";
import type { KuroResonatorGuide, KuroWeaponRec } from "@/services/kuroGuideService";

export interface ResonatorWeaponTabProps {
  resonator?: ResonatorInstance;
  catalogItem?: CharacterCatalogItem;
  assignedWeapon?: WeaponInstance;
  weaponCatalog?: WeaponCatalogItem;
  kuroGuide?: KuroResonatorGuide;
}

function renderDiamonds(count: number, color = "#D6B66D") {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: count }).map((_, i) => (
        <span key={i} className="text-xs select-none" style={{ color }}>
          ◇
        </span>
      ))}
    </div>
  );
}

export function ResonatorWeaponTab({
  resonator,
  catalogItem,
  assignedWeapon,
  weaponCatalog,
  kuroGuide,
}: ResonatorWeaponTabProps) {
  const [collapsed, setCollapsed] = useState(false);

  // My Weapon from player's Kuro data (or local fallback)
  const playerWeapon = resonator?.kuroPlayerData?.weapon;
  const defaultWeaponFallback = catalogItem ? `Basic ${catalogItem.weaponType}` : "Training Sword";

  const myWeaponName =
    playerWeapon?.name ||
    weaponCatalog?.name ||
    (assignedWeapon ? defaultWeaponFallback : "Training Sword");

  const myWeaponStar =
    playerWeapon?.star ||
    weaponCatalog?.rarity ||
    (assignedWeapon ? 1 : 1);

  const myWeaponPic =
    playerWeapon?.pictureUrl ||
    kuroGuide?.weapons?.bestInSlot?.pictureUrl;

  // Recomm Weapons List (up to 4)
  const bis = kuroGuide?.weapons?.bestInSlot;
  const alternatives = kuroGuide?.weapons?.alternatives || [];

  const allRecomm: { weapon: KuroWeaponRec; isBis: boolean }[] = [];
  if (bis) allRecomm.push({ weapon: bis, isBis: true });
  for (const alt of alternatives.slice(0, 3)) {
    allRecomm.push({ weapon: alt, isBis: false });
  }

  return (
    <div className="space-y-6">
      {/* HEADER SECTION (Matching Image 2 top) */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Sword className="h-4 w-4 text-[#C8AA6E]" />
          <h3 className="text-base font-bold text-[#E8DFD1]">
            Recomm. Weapons
          </h3>
          <div className="h-4 w-4 rounded-full border border-[#8C7A52] flex items-center justify-center text-[#D6B66D]">
            <Check className="h-2.5 w-2.5 stroke-[2.5]" />
          </div>
        </div>

        {/* Wavy Kuro divider line with center diamond flourish */}
        <div className="relative flex items-center justify-center w-full py-1">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#4A4031] to-transparent" />
          <div className="absolute px-2 bg-[#0D1117] text-[#8C7A52] text-xs">
            ✦
          </div>
        </div>
      </div>

      {/* SECTION 1: MY WEAPONS */}
      <div className="space-y-2.5">
        <span className="text-xs font-bold text-[#E8DFD1] block tracking-wide">
          My Weapons
        </span>

        <div className="rounded-[8px] border border-[#524431] bg-[#1A1612] p-3.5 flex items-center gap-3.5 max-w-sm shadow-md">
          {/* Capsule / Rounded frame */}
          <div className="relative h-14 w-12 rounded-[6px] border border-[#4A3D2C] bg-[#110E0C] p-1 flex items-center justify-center shrink-0 overflow-hidden">
            {myWeaponPic ? (
              <img src={myWeaponPic} alt="" className="h-full w-full object-contain" />
            ) : (
              <Sword className="h-7 w-7 text-[#857866]" />
            )}
          </div>

          <div className="space-y-1">
            <div className="text-sm font-bold text-[#F0EDE8]">
              {myWeaponName}
            </div>
            {renderDiamonds(myWeaponStar, myWeaponStar >= 5 ? "#D6B66D" : myWeaponStar === 4 ? "#9B7BDB" : "#A1AFBC")}
          </div>
        </div>
      </div>

      {/* SECTION 2: RECOMM. WEAPONS (4 Cards Row) */}
      <div className="space-y-3">
        <span className="text-xs font-bold text-[#E8DFD1] block tracking-wide">
          Recomm. Weapons
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {allRecomm.map(({ weapon, isBis }, idx) => {
            const isOwned = myWeaponName === weapon.name;

            return (
              <div
                key={idx}
                className={cn(
                  "rounded-[8px] border p-3 flex items-center gap-3 shadow-md transition-colors",
                  isBis
                    ? "border-[#85724B] bg-[#1E1913]"
                    : "border-[#3A3225] bg-[#14120F]"
                )}
              >
                {/* Weapon Image in Capsule */}
                <div
                  className={cn(
                    "relative h-14 w-12 rounded-[6px] border p-1 flex items-center justify-center shrink-0 overflow-hidden",
                    weapon.star >= 5
                      ? "border-[#85724B] bg-gradient-to-b from-[#2A2216] to-[#120F0B]"
                      : "border-[#4A3D2C] bg-[#110E0C]"
                  )}
                >
                  {weapon.pictureUrl ? (
                    <img src={weapon.pictureUrl} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <Sword className="h-7 w-7 text-[#D6B66D]" />
                  )}
                </div>

                {/* Weapon Info */}
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={cn(
                        "inline-block px-2 py-0.5 rounded-[4px] text-[10px] font-bold",
                        isBis
                          ? "bg-[#D6B66D]/20 text-[#D6B66D] border border-[#D6B66D]/40"
                          : "bg-[#25201A] text-[#8C806F] border border-[#3A3225]"
                      )}
                    >
                      {isBis ? "Recommended" : "Alternative"}
                    </span>
                    {isOwned && (
                      <span className="inline-block px-1.5 py-0.5 rounded-[3px] text-[9px] font-bold bg-[#54D6CF]/20 text-[#54D6CF] border border-[#54D6CF]/40">
                        Owned
                      </span>
                    )}
                  </div>

                  <div className="text-xs font-bold text-[#F0EDE8] truncate">
                    {weapon.name}
                  </div>

                  {renderDiamonds(weapon.star, weapon.star >= 5 ? "#D6B66D" : "#9B7BDB")}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: WEAPON ANALYSIS BOX WITH COLLAPSE/EXPAND */}
      {kuroGuide?.weapons?.analysisHtml && (
        <div className="rounded-[8px] border border-[#3A3226] bg-[#14120F] p-4 space-y-3 text-xs shadow-md">
          <div
            className={cn(
              "kuro-guide-html text-[#B8AEA0] space-y-2 leading-relaxed transition-all overflow-hidden",
              collapsed ? "max-h-20" : "max-h-none"
            )}
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(kuroGuide.weapons.analysisHtml) }}
          />

          <div className="pt-2 border-t border-[#2E281F] flex justify-center">
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="text-xs font-semibold text-[#8C806F] hover:text-[#D6B66D] flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>{collapsed ? "Expand ▼" : "Collapse ▲"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
