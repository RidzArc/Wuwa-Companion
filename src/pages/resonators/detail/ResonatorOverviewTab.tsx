import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EchoImage } from "@/components/domain/EchoImage";
import { RarityStars } from "@/components/domain/RarityStars";
import { cn } from "@/lib/cn";
import {
  Sword,
  Users,
  Sparkles,
  Shield,
  Layers,
} from "lucide-react";
import type {
  CharacterCatalogItem,
  WeaponCatalogItem,
  WeaponInstance,
  EchoInstance,
  EchoCatalogItem,
  ResonatorInstance,
} from "@/domain/types";
import type { KuroResonatorGuide } from "@/services/kuroGuideService";

export interface ResonatorOverviewTabProps {
  resonator?: ResonatorInstance;
  catalogItem: CharacterCatalogItem;
  level: number;
  assignedWeapon?: WeaponInstance;
  weaponCatalog?: WeaponCatalogItem;
  equippedEchoes: (EchoInstance | undefined)[];
  echoCatalogMap: Map<string, EchoCatalogItem>;
  kuroGuide?: KuroResonatorGuide;
  onNavigateToTab: (tabId: "stats" | "weapon" | "echoes" | "forte") => void;
}

export function ResonatorOverviewTab({
  resonator,
  catalogItem,
  level,
  weaponCatalog,
  equippedEchoes,
  echoCatalogMap,
  kuroGuide,
  onNavigateToTab,
}: ResonatorOverviewTabProps) {
  const isOwned = Boolean(resonator && resonator.owned);
  const playerWeapon = isOwned ? resonator?.kuroPlayerData?.weapon : undefined;
  const playerEcho = isOwned ? resonator?.kuroPlayerData?.echo : undefined;

  const hasLocalEchoes = isOwned && equippedEchoes.some(Boolean);
  const hasEquippedEchoes = Boolean((playerEcho?.slots && playerEcho.slots.length > 0) || hasLocalEchoes);
  const hasEquippedWeapon = Boolean(playerWeapon || (isOwned && weaponCatalog));

  const bisWeapon = kuroGuide?.weapons?.bestInSlot;

  const displayWeaponName = hasEquippedWeapon
    ? (playerWeapon?.name || weaponCatalog?.name || "Standard Weapon")
    : bisWeapon?.name
    ? bisWeapon.name
    : "Standard Weapon";

  const displayWeaponRarity = hasEquippedWeapon
    ? (playerWeapon?.star || weaponCatalog?.rarity || 5)
    : (bisWeapon?.star || 5);

  const displayWeaponType = (hasEquippedWeapon && weaponCatalog?.type) || bisWeapon?.weaponType || catalogItem.weaponType;

  const displayWeaponPic = hasEquippedWeapon
    ? playerWeapon?.pictureUrl
    : bisWeapon?.pictureUrl;

  const myTotalCost = playerEcho?.totalCost ?? (hasLocalEchoes ? equippedEchoes.reduce((s, e) => s + (e?.cost || 0), 0) : 0);

  if (catalogItem?.isUpcoming) {
    return (
      <div className="flex flex-col items-center justify-center border border-[#524431]/60 bg-[#1B1B19]/90 p-8 text-center shadow-xl">
        <div className="relative mb-4 flex h-14 w-14 items-center justify-center border border-[#DDBF61]/50 bg-[#DDBF61]/10">
          <Sparkles className="h-7 w-7 text-[#DDBF61] drop-shadow-[0_0_8px_rgba(221,191,97,0.5)]" />
        </div>
        <h3 className="text-xl font-bold tracking-tight text-[#FCEEE3]">No data yet</h3>
        <div className="mt-2 inline-flex items-center gap-2 border border-[#DDBF61]/40 bg-[#DDBF61]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DDBF61]">
          <span>Release: {catalogItem.releasePatch || "Upcoming Patch"}</span>
        </div>
        <p className="mt-4 max-w-sm text-xs leading-relaxed text-[#C1B9AE]">
          Official Kuro build guide, kit progression, and equipment recommendations for{" "}
          <span className="font-semibold text-[#FCEEE3]">{catalogItem.name}</span> have not been published yet.
        </p>
        <div className="mt-5 border border-[#383832]/60 bg-[#0f0f0e]/60 px-3 py-2 text-[11px] leading-relaxed text-[#929290]">
          Detailed stats and recommended builds will be synchronized automatically as soon as Kuro releases the official guide.
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {/* Active In-Game Equipment Loadout */}
        <Card className="border-[#383832] bg-[#1B1B19]">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#DDBF61]" />
                <span>{isOwned ? "Active In-Game Equipment Loadout" : "Equipment Loadout Overview"}</span>
              </CardTitle>
              <Badge variant={isOwned ? "accent" : "default"}>
                {isOwned ? "Official Build" : "Not Owned"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Weapon & Roster Card */}
            <div
              onClick={() => onNavigateToTab("weapon")}
              className="border border-[#383832] bg-[#0f0f0e] p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-[#DDBF61]/70 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-12 w-12 shrink-0 bg-[#242421] flex items-center justify-center border border-[#383832] text-[#DDBF61] overflow-hidden p-1">
                  {displayWeaponPic ? (
                    <img src={displayWeaponPic} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <Sword className="h-6 w-6" />
                  )}
                </div>
                <div className="space-y-0.5 truncate">
                  <span className="text-[10px] uppercase font-bold text-[#929290] font-mono">
                    {hasEquippedWeapon ? "Equipped Weapon" : isOwned ? "No Weapon Equipped" : "Best-in-Slot Weapon"}
                  </span>
                  <div className="text-sm font-bold text-[#FCEEE3] truncate flex items-center gap-2">
                    <span>{displayWeaponName}</span>
                    <RarityStars rarity={displayWeaponRarity as 4 | 5} />
                  </div>
                  <div className="text-xs text-[#DDBF61] font-medium">
                    {displayWeaponType}
                  </div>
                </div>
              </div>
              <span className="text-xs text-[#DDBF61] font-medium shrink-0">
                Inspect Weapon →
              </span>
            </div>

            {/* 5-Echo Slots Preview */}
            <div className="space-y-2 pt-2 border-t border-[#383832]/50">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C1B9AE] font-semibold">
                  Equipped Echo Loadout {hasEquippedEchoes ? `(Cost ${myTotalCost}/12)` : ""}
                </span>
                <span
                  onClick={() => onNavigateToTab("echoes")}
                  className="text-[#DDBF61] hover:underline cursor-pointer text-xs"
                >
                  Manage Echoes →
                </span>
              </div>

              {hasEquippedEchoes ? (
                <div className="grid grid-cols-5 gap-2">
                  {[0, 1, 2, 3, 4].map((idx) => {
                    const echoInst = equippedEchoes[idx];
                    const echoCat = echoInst ? echoCatalogMap.get(echoInst.echoId) : undefined;
                    const playerSlot = playerEcho?.slots?.[idx];
                    const isSlotFilled = Boolean(playerSlot || echoInst);

                    const slotCost = playerSlot?.cost || echoInst?.cost || (idx === 0 ? 4 : idx <= 2 ? 3 : 1);
                    const slotName = echoCat?.name || (idx === 0 && playerEcho?.mainEchoName ? playerEcho.mainEchoName : isSlotFilled ? `Cost ${slotCost} Echo` : "Empty");
                    const slotStat = playerSlot?.mainStat || echoInst?.mainStatKey || (isSlotFilled ? "ATK%" : "—");
                    const slotIcon = echoCat?.icon || (idx === 0 ? playerEcho?.mainEchoIcon : undefined);

                    return (
                      <div
                        key={idx}
                        onClick={() => onNavigateToTab("echoes")}
                        className={cn(
                          "flex flex-col items-center justify-center p-2 border bg-[#0f0f0e] transition-colors cursor-pointer text-center",
                          isSlotFilled
                            ? "border-[#383832] hover:border-[#DDBF61]/70"
                            : "border-dashed border-[#383832]/60 opacity-60"
                        )}
                      >
                        <span className="text-[9px] font-bold text-[#929290] uppercase font-mono">
                          Cost {slotCost}
                        </span>

                        <div className="relative h-11 w-11 my-1 bg-[#1B1B19] border border-[#383832] flex items-center justify-center overflow-hidden p-0.5">
                          {isSlotFilled && slotIcon ? (
                            <EchoImage
                              catalogId={echoInst?.echoId}
                              iconUrl={slotIcon}
                              name={slotName}
                              cost={slotCost}
                              className="h-full w-full"
                            />
                          ) : (
                            <span className="text-[#929290] text-xs font-mono">—</span>
                          )}
                        </div>

                        <span className="text-xs font-semibold text-[#FCEEE3] truncate w-full">
                          {slotName}
                        </span>
                        <span className="text-[10px] text-[#DDBF61] truncate w-full">
                          {slotStat}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  onClick={() => onNavigateToTab("echoes")}
                  className="p-4 border border-dashed border-[#383832] bg-[#0f0f0e]/50 text-center text-xs text-[#929290] cursor-pointer hover:border-[#DDBF61]/50 transition-colors"
                >
                  {isOwned ? "No echoes equipped. Click to equip echoes." : "Resonator not owned. Click to inspect recommended echo sets."}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recommended Teammates Card */}
        {kuroGuide?.teammates && kuroGuide.teammates.length > 0 && (
          <Card className="border-[#383832] bg-[#1B1B19]">
            <CardHeader>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-[#DDBF61]" />
                <span>Recommended Teammates (Kuro Games)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {kuroGuide.teammates.map((slot, idx) => (
                  <div key={idx} className="border border-[#383832] bg-[#0f0f0e] p-3 space-y-2.5">
                    <div className="text-[10px] font-mono uppercase font-bold text-[#929290]">
                      Slot {idx + 1} · {idx === 0 ? "Sub-DPS / Enabler" : "Support / Healer"}
                    </div>
                    {/* Main Teammate */}
                    <div className="flex items-center gap-2.5 border border-[#DDBF61]/30 bg-[#1B1B19] p-2">
                      <div className="h-9 w-7 shrink-0 overflow-hidden border border-[#383832] bg-[#0f0f0e]">
                        {slot.main.cardPictureUrl ? (
                          <img src={slot.main.cardPictureUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full bg-[#242421]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#FCEEE3] truncate">{slot.main.name}</div>
                        <div className="text-[10px] text-[#929290]">{slot.main.star}★</div>
                      </div>
                      <span className="text-[9px] font-bold text-[#DDBF61] bg-[#DDBF61]/15 px-1.5 py-0.5 border border-[#DDBF61]/30">
                        Primary
                      </span>
                    </div>

                    {/* Spare Teammates */}
                    {slot.spares.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[9px] font-mono text-[#929290]">Alternatives:</div>
                        <div className="flex flex-wrap gap-1.5">
                          {slot.spares.map((spare, sIdx) => (
                            <div
                              key={sIdx}
                              className="flex items-center gap-1.5 border border-[#383832] bg-[#1B1B19] px-2 py-1 text-[10px]"
                            >
                              {spare.cardPictureUrl && (
                                <img src={spare.cardPictureUrl} alt="" className="h-4 w-4 rounded-full object-cover" />
                              )}
                              <span className="text-[#C1B9AE]">{spare.name}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Recommended Rotation / Skill Display */}
        {catalogItem.skillDisplay && (
          <Card className="border-[#383832] bg-[#1B1B19]">
            <CardHeader>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#DDBF61]" />
                <span>Official Recommended Combo (Kuro Games)</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="border border-[#383832] bg-[#0f0f0e] p-3.5 text-xs font-mono text-[#DDBF61] whitespace-pre-line leading-relaxed">
                {catalogItem.skillDisplay}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right Column: Base Stats & Attributes */}
      <div className="space-y-6">
        <Card className="border-[#383832] bg-[#1B1B19]">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#DDBF61]" />
              <span>Base Attributes (Lv. {level})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#383832]/40">
              <span className="text-[#C1B9AE]">Base Max HP</span>
              <span className="font-bold text-[#FCEEE3]">{(Math.round((catalogItem.baseHp * level) / 90)).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#383832]/40">
              <span className="text-[#C1B9AE]">Base ATK</span>
              <span className="font-bold text-[#FCEEE3]">{(Math.round((catalogItem.baseAtk * level) / 90)).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#383832]/40">
              <span className="text-[#C1B9AE]">Base DEF</span>
              <span className="font-bold text-[#FCEEE3]">{(Math.round((catalogItem.baseDef * level) / 90)).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-1.5">
              <span className="text-[#C1B9AE]">Combat Attribute</span>
              <span className="font-bold text-[#DDBF61]">{catalogItem.element}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
