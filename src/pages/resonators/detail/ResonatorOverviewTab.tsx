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
  Disc3,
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
  const playerWeapon = resonator?.kuroPlayerData?.weapon;
  const playerEcho = resonator?.kuroPlayerData?.echo;

  const hasLocalEchoes = equippedEchoes.some(Boolean);
  const hasEquippedEchoes = Boolean((playerEcho?.slots && playerEcho.slots.length > 0) || hasLocalEchoes);

  const displayWeaponName = playerWeapon?.name || weaponCatalog?.name || kuroGuide?.weapons?.bestInSlot?.name || "Standard Weapon";
  const displayWeaponRarity = playerWeapon?.star || weaponCatalog?.rarity || kuroGuide?.weapons?.bestInSlot?.star || 5;
  const displayWeaponType = weaponCatalog?.type || catalogItem.weaponType;
  const displayWeaponPic = playerWeapon?.pictureUrl || kuroGuide?.weapons?.bestInSlot?.pictureUrl;

  const myTotalCost = playerEcho?.totalCost ?? (hasLocalEchoes ? equippedEchoes.reduce((s, e) => s + (e?.cost || 0), 0) : 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {/* Active In-Game Equipment Loadout */}
        <Card className="border-[#2B3946] bg-[#151C25]">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#54D6CF]" />
                <span>Active In-Game Equipment Loadout</span>
              </CardTitle>
              <Badge variant="accent">Official Build</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Weapon & Roster Card */}
            <div
              onClick={() => onNavigateToTab("weapon")}
              className="rounded-[6px] border border-[#2B3946] bg-[#0D1117] p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-[#54D6CF]/70 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-12 w-12 shrink-0 rounded-[4px] bg-[#1C2632] flex items-center justify-center border border-[#2B3946] text-[#54D6CF] overflow-hidden p-1">
                  {displayWeaponPic ? (
                    <img src={displayWeaponPic} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <Sword className="h-6 w-6" />
                  )}
                </div>
                <div className="space-y-0.5 truncate">
                  <span className="text-[10px] uppercase font-bold text-[#687887] font-mono">
                    Equipped Weapon
                  </span>
                  <div className="text-sm font-bold text-[#F0F3F6] truncate flex items-center gap-2">
                    <span>{displayWeaponName}</span>
                    <RarityStars rarity={displayWeaponRarity as 4 | 5} />
                  </div>
                  <div className="text-xs text-[#54D6CF] font-medium">
                    {displayWeaponType}
                  </div>
                </div>
              </div>
              <span className="text-xs text-[#54D6CF] font-medium shrink-0">
                Inspect Weapon →
              </span>
            </div>

            {/* 5-Echo Slots Preview */}
            <div className="space-y-2 pt-2 border-t border-[#2B3946]/50">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#A1AFBC] font-semibold">
                  Equipped Echo Loadout {hasEquippedEchoes ? `(Cost ${myTotalCost}/12)` : "(Cost 0/12)"}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateToTab("echoes")}
                  className="text-[#54D6CF] hover:underline text-[11px] cursor-pointer"
                >
                  Inspect Echoes →
                </button>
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
                          "flex flex-col items-center justify-center p-2 rounded-[6px] border bg-[#0D1117] transition-colors cursor-pointer text-center",
                          isSlotFilled
                            ? "border-[#2B3946] hover:border-[#54D6CF]/70"
                            : "border-dashed border-[#2B3946]/60 opacity-60"
                        )}
                      >
                        <span className="text-[9px] font-bold text-[#687887] uppercase font-mono">
                          Cost {slotCost}
                        </span>

                        <div className="relative h-11 w-11 my-1 rounded-[4px] bg-[#151C25] border border-[#2B3946] flex items-center justify-center overflow-hidden p-0.5">
                          {isSlotFilled && slotIcon ? (
                            <EchoImage
                              catalogId={echoInst?.echoId}
                              iconUrl={slotIcon}
                              name={slotName}
                              cost={slotCost}
                              className="h-full w-full"
                            />
                          ) : (
                            <span className="text-[#687887] text-xs font-mono">—</span>
                          )}
                        </div>

                        <span className="text-xs font-semibold text-[#F0F3F6] truncate w-full">
                          {slotName}
                        </span>
                        <span className="text-[10px] text-[#54D6CF] truncate w-full">
                          {slotStat}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  onClick={() => onNavigateToTab("echoes")}
                  className="flex items-center justify-between p-3.5 rounded-[6px] border border-dashed border-[#2B3946] bg-[#0D1117] hover:border-[#54D6CF]/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-[4px] bg-[#151C25] border border-[#2B3946] flex items-center justify-center text-[#687887]">
                      <Disc3 className="h-5 w-5 opacity-60" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#F0F3F6]">No Echoes Equipped</div>
                      <div className="text-[11px] text-[#687887]">
                        {kuroGuide?.echo?.mainEchoName
                          ? `Recommended: ${kuroGuide.echo.mainEchoName} (${kuroGuide.echo.sonataSets?.[0]?.name || "Sonata"})`
                          : "This character has no Echoes equipped in-game."}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-[#54D6CF] font-medium shrink-0">
                    View Guide →
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recommended Teammates (Kuro Games) */}
        {kuroGuide?.teammates && kuroGuide.teammates.length > 0 && (
          <Card className="border-[#2B3946] bg-[#151C25]">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#54D6CF]" />
                  <span>Recommended Teammates (Kuro Games)</span>
                </CardTitle>
                {kuroGuide.author && (
                  <span className="text-[10px] text-[#687887] font-normal">
                    Guide by {kuroGuide.author} ({kuroGuide.likeCount.toLocaleString()} Likes)
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {kuroGuide.teammates.map((slot, idx) => (
                  <div key={idx} className="rounded-[6px] border border-[#2B3946] bg-[#0D1117] p-3 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#687887] font-mono">
                      Slot {idx + 1} Synergy · {idx === 0 ? "Sub-DPS / Enabler" : "Support / Healer"}
                    </div>

                    {/* Primary Pick */}
                    <div className="flex items-center gap-2.5 p-2 rounded bg-[#151C25] border border-[#54D6CF]/40">
                      <div className="h-10 w-8 rounded overflow-hidden bg-[#0D1117] border border-[#2B3946] shrink-0">
                        {slot.main.cardPictureUrl ? (
                          <img src={slot.main.cardPictureUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Users className="h-5 w-5 text-[#54D6CF] m-auto" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#F0F3F6]">{slot.main.name}</span>
                          <span className="text-[9px] px-1 rounded bg-[#54D6CF]/20 text-[#54D6CF] font-bold">Main Pick</span>
                        </div>
                        <RarityStars rarity={slot.main.star as 4 | 5} />
                      </div>
                    </div>

                    {/* Alternates */}
                    {slot.spares.length > 0 && (
                      <div className="pt-1">
                        <span className="text-[10px] text-[#687887] font-semibold block mb-1">
                          Alternative Options:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {slot.spares.map((spare, sIdx) => (
                            <div
                              key={sIdx}
                              className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#151C25]/60 border border-[#2B3946] text-[11px]"
                            >
                              {spare.cardPictureUrl && (
                                <img src={spare.cardPictureUrl} alt="" className="h-4 w-4 rounded-full object-cover" />
                              )}
                              <span className="text-[#A1AFBC] font-medium">{spare.name}</span>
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

        {/* Official Combat Combo from Kuro Games */}
        {catalogItem.skillDisplay && (
          <Card className="border-[#2B3946] bg-[#151C25]">
            <CardHeader>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#54D6CF]" />
                <span>Official Recommended Combo (Kuro Games)</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-[4px] border border-[#2B3946] bg-[#0D1117] p-3.5 text-xs font-mono text-[#54D6CF] whitespace-pre-line leading-relaxed">
                {catalogItem.skillDisplay}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right Column: Base Stats & Attributes */}
      <div className="space-y-6">
        <Card className="border-[#2B3946] bg-[#151C25]">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#54D6CF]" />
              <span>Base Attributes (Lv. {level})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#2B3946]/40">
              <span className="text-[#A1AFBC]">Base Max HP</span>
              <span className="font-bold text-[#F0F3F6]">{Math.round((catalogItem.baseHp * level) / 90).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#2B3946]/40">
              <span className="text-[#A1AFBC]">Base ATK</span>
              <span className="font-bold text-[#F0F3F6]">{Math.round((catalogItem.baseAtk * level) / 90)}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#2B3946]/40">
              <span className="text-[#A1AFBC]">Base DEF</span>
              <span className="font-bold text-[#F0F3F6]">{Math.round((catalogItem.baseDef * level) / 90)}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-1.5">
              <span className="text-[#A1AFBC]">Combat Attribute</span>
              <span className="font-bold text-[#54D6CF]">{catalogItem.element}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
