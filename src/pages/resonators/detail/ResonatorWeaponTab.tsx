import DOMPurify from "dompurify";
import { useState } from "react";
import { Sword, Check } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ResonatorInstance, CharacterCatalogItem, WeaponCatalogItem, WeaponInstance } from "@/domain/types";
import type { KuroResonatorGuide, KuroWeaponRec } from "@/services/kuroGuideService";
import { useKuroLoggedIn } from "@/services/kuroSession";

export interface ResonatorWeaponTabProps {
  resonator?: ResonatorInstance;
  catalogItem?: CharacterCatalogItem;
  assignedWeapon?: WeaponInstance;
  weaponCatalog?: WeaponCatalogItem;
  kuroGuide?: KuroResonatorGuide;
  /** Narrow layout for side panels: recommended weapons go in two columns instead of four. */
  compact?: boolean;
}

function renderDiamonds(count: number, color = "#DDBF61") {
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
  compact = false,
}: ResonatorWeaponTabProps) {
  const [collapsed, setCollapsed] = useState(false);
  const isOwned = Boolean(resonator && resonator.owned);
  const kuroLoggedIn = useKuroLoggedIn();

  // My Weapon from player's Kuro data (or local fallback)
  const playerWeapon = isOwned ? resonator?.kuroPlayerData?.weapon : undefined;
  const hasEquipped = Boolean(playerWeapon || (isOwned && assignedWeapon));

  const myWeaponName =
    playerWeapon?.name ||
    (isOwned ? weaponCatalog?.name : undefined) ||
    (isOwned && assignedWeapon && catalogItem ? `Basic ${catalogItem.weaponType}` : undefined);

  const myWeaponStar =
    playerWeapon?.star ||
    (isOwned ? weaponCatalog?.rarity : undefined) ||
    1;

  const myWeaponPic = playerWeapon?.pictureUrl;

  // Only show "My Weapons" if user is logged in to Kuro AND the resonator is owned with an equipped weapon.
  const showMyWeapon = isOwned && kuroLoggedIn && hasEquipped && Boolean(myWeaponName);

  // Recomm Weapons List (up to 4)
  const bis = kuroGuide?.weapons?.bestInSlot;
  const alternatives = kuroGuide?.weapons?.alternatives || [];

  const allRecomm: { weapon: KuroWeaponRec; isBis: boolean }[] = [];
  if (bis) allRecomm.push({ weapon: bis, isBis: true });
  for (const alt of alternatives.slice(0, 3)) {
    allRecomm.push({ weapon: alt, isBis: false });
  }

  return (
    <div className={cn("space-y-6", compact && "p-2")}>
      {/* HEADER SECTION */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Sword className="h-4 w-4 text-[#DDBF61]" />
          <h3 className="text-base font-bold text-[#FCEEE3]">
            Recomm. Weapons
          </h3>
          <div className="h-4 w-4 border border-[#8C7A52] flex items-center justify-center text-[#DDBF61]">
            <Check className="h-2.5 w-2.5 stroke-[2.5]" />
          </div>
        </div>

        {/* Divider line with center diamond flourish */}
        <div className="relative flex items-center justify-center w-full py-1">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#383832] to-transparent" />
          <div className="absolute px-2 bg-[#0f0f0e] text-[#8C7A52] text-xs">
            ✦
          </div>
        </div>
      </div>

      {/* SECTION 1: MY WEAPONS (hidden when not logged in or not owned) */}
      {showMyWeapon && (
        <div className="space-y-2.5">
          <span className="text-xs font-bold text-[#FCEEE3] block tracking-wide">
            My Weapons
          </span>

          <div className="border border-[#524431] bg-[#1B1B19] p-3.5 flex items-center gap-3.5 max-w-sm shadow-md">
            <div className="relative h-14 w-12 border border-[#4A3D2C] bg-[#110E0C] p-1 flex items-center justify-center shrink-0 overflow-hidden">
              {myWeaponPic ? (
                <img src={myWeaponPic} alt="" className="h-full w-full object-contain" />
              ) : (
                <Sword className="h-7 w-7 text-[#857866]" />
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="text-sm font-bold text-[#FCEEE3]">
                {myWeaponName}
              </div>
              {renderDiamonds(myWeaponStar, myWeaponStar >= 5 ? "#DDBF61" : myWeaponStar === 4 ? "#9B7BDB" : "#C1B9AE")}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: RECOMM. WEAPONS */}
      <div className="space-y-3">
        <span className="text-xs font-bold text-[#FCEEE3] block tracking-wide">
          Recomm. Weapons
        </span>

        <div
          className={cn(
            "grid gap-3",
            compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          )}
        >
          {allRecomm.map(({ weapon, isBis }, idx) => {
            const isEquipped = hasEquipped && myWeaponName === weapon.name;

            return (
              <div
                key={idx}
                className={cn(
                  "flex min-w-0 items-start gap-3 border p-3 shadow-md transition-colors",
                  isBis
                    ? "border-[#DDBF61] bg-[#242421]"
                    : "border-[#3A3225] bg-[#1B1B19]"
                )}
              >
                {/* Weapon image */}
                <div
                  className={cn(
                    "relative h-14 w-12 border p-1 flex items-center justify-center shrink-0 overflow-hidden",
                    weapon.star >= 5
                      ? "border-[#DDBF61] bg-gradient-to-b from-[#2A2216] to-[#120F0B]"
                      : "border-[#4A3D2C] bg-[#110E0C]"
                  )}
                >
                  {weapon.pictureUrl ? (
                    <img src={weapon.pictureUrl} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <Sword className="h-7 w-7 text-[#DDBF61]" />
                  )}
                </div>

                {/* Weapon info */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={cn(
                        "inline-block px-2 py-0.5 text-[10px] font-bold whitespace-nowrap",
                        isBis
                          ? "bg-[#DDBF61]/20 text-[#DDBF61] border border-[#DDBF61]/40"
                          : "bg-[#25201A] text-[#929290] border border-[#3A3225]"
                      )}
                    >
                      {isBis ? "Recommended" : "Alternative"}
                    </span>
                    {isEquipped && (
                      <span className="inline-block px-1.5 py-0.5 text-[9px] font-bold whitespace-nowrap bg-[#70C99B]/20 text-[#70C99B] border border-[#70C99B]/40">
                        Equipped
                      </span>
                    )}
                  </div>

                  <div className="text-xs font-bold text-[#FCEEE3] leading-snug break-words" title={weapon.name}>
                    {weapon.name}
                  </div>

                  {renderDiamonds(weapon.star, weapon.star >= 5 ? "#DDBF61" : "#9B7BDB")}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: WEAPON ANALYSIS BOX WITH COLLAPSE/EXPAND */}
      {kuroGuide?.weapons?.analysisHtml && (
        <div className="border border-[#383832] bg-[#1B1B19] p-4 space-y-3 text-xs shadow-md">
          <div
            className={cn(
              "kuro-guide-html text-[#B8AEA0] space-y-2 leading-relaxed transition-all overflow-hidden",
              collapsed ? "max-h-20" : "max-h-none"
            )}
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(kuroGuide.weapons.analysisHtml) }}
          />

          <div className="pt-2 border-t border-[#383832] flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              className="text-xs font-semibold text-[#929290] hover:text-[#DDBF61] flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>{collapsed ? "Expand ▼" : "Collapse ▲"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
