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
 <Card className="border-[#383832] bg-[#1B1B19]">
 <CardHeader>
 <div className="flex items-center justify-between">
 <CardTitle className="text-sm font-semibold flex items-center gap-2">
 <Layers className="h-4 w-4 text-[#DDBF61]" />
 <span>Active In-Game Equipment Loadout</span>
 </CardTitle>
 <Badge variant="accent">Official Build</Badge>
 </div>
 </CardHeader>
 <CardContent className="space-y-4">
 {/* Weapon & Roster Card */}
 <div
 onClick={() => onNavigateToTab("weapon")}
 className="-[6px] border border-[#383832] bg-[#0f0f0e] p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-[#DDBF61]/70 transition-colors"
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
 Equipped Weapon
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
 Equipped Echo Loadout {hasEquippedEchoes ? `(Cost ${myTotalCost}/12)` : "(Cost 0/12)"}
 </span>
 <button
 type="button"
 onClick={() => onNavigateToTab("echoes")}
 className="text-[#DDBF61] hover:underline text-[11px] cursor-pointer"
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
 className="flex items-center justify-between p-3.5 border border-dashed border-[#383832] bg-[#0f0f0e] hover:border-[#DDBF61]/70 transition-colors cursor-pointer"
 >
 <div className="flex items-center gap-3">
 <div className="h-10 w-10 bg-[#1B1B19] border border-[#383832] flex items-center justify-center text-[#929290]">
 <Disc3 className="h-5 w-5 opacity-60" />
 </div>
 <div>
 <div className="text-xs font-bold text-[#FCEEE3]">No Echoes Equipped</div>
 <div className="text-[11px] text-[#929290]">
 {kuroGuide?.echo?.mainEchoName
 ? `Recommended: ${kuroGuide.echo.mainEchoName} (${kuroGuide.echo.sonataSets?.[0]?.name || "Sonata"})`
 : "This character has no Echoes equipped in-game."}
 </div>
 </div>
 </div>
 <span className="text-xs text-[#DDBF61] font-medium shrink-0">
 View Guide →
 </span>
 </div>
 )}
 </div>
 </CardContent>
 </Card>

 {/* Recommended Teammates (Kuro Games) */}
 {kuroGuide?.teammates && kuroGuide.teammates.length > 0 && (
 <Card className="border-[#383832] bg-[#1B1B19]">
 <CardHeader>
 <div className="flex items-center justify-between">
 <CardTitle className="text-sm font-semibold flex items-center gap-2">
 <Users className="h-4 w-4 text-[#DDBF61]" />
 <span>Recommended Teammates (Kuro Games)</span>
 </CardTitle>
 {kuroGuide.author && (
 <span className="text-[10px] text-[#929290] font-normal">
 Guide by {kuroGuide.author} ({kuroGuide.likeCount.toLocaleString()} Likes)
 </span>
 )}
 </div>
 </CardHeader>
 <CardContent>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
 {kuroGuide.teammates.map((slot, idx) => (
 <div key={idx} className="-[6px] border border-[#383832] bg-[#0f0f0e] p-3 space-y-2">
 <div className="text-[10px] font-bold uppercase tracking-wider text-[#929290] font-mono">
 Slot {idx + 1} Synergy · {idx === 0 ? "Sub-DPS / Enabler" : "Support / Healer"}
 </div>

 {/* Primary Pick */}
 <div className="flex items-center gap-2.5 p-2 bg-[#1B1B19] border border-[#DDBF61]/40">
 <div className="h-10 w-8 overflow-hidden bg-[#0f0f0e] border border-[#383832] shrink-0">
 {slot.main.cardPictureUrl ? (
 <img src={slot.main.cardPictureUrl} alt="" className="h-full w-full object-cover" />
 ) : (
 <Users className="h-5 w-5 text-[#DDBF61] m-auto" />
 )}
 </div>
 <div>
 <div className="flex items-center gap-1.5">
 <span className="text-xs font-bold text-[#FCEEE3]">{slot.main.name}</span>
 <span className="text-[9px] px-1 bg-[#DDBF61]/20 text-[#DDBF61] font-bold">Main Pick</span>
 </div>
 <RarityStars rarity={slot.main.star as 4 | 5} />
 </div>
 </div>

 {/* Alternates */}
 {slot.spares.length > 0 && (
 <div className="pt-1">
 <span className="text-[10px] text-[#929290] font-semibold block mb-1">
 Alternative Options:
 </span>
 <div className="flex flex-wrap gap-1.5">
 {slot.spares.map((spare, sIdx) => (
 <div
 key={sIdx}
 className="flex items-center gap-1.5 px-2 py-1 bg-[#1B1B19]/60 border border-[#383832] text-[11px]"
 >
 {spare.cardPictureUrl && (
 <img src={spare.cardPictureUrl} alt="" className="h-4 w-4-full object-cover" />
 )}
 <span className="text-[#C1B9AE] font-medium">{spare.name}</span>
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
 <Card className="border-[#383832] bg-[#1B1B19]">
 <CardHeader>
 <CardTitle className="text-sm font-semibold flex items-center gap-2">
 <Sparkles className="h-4 w-4 text-[#DDBF61]" />
 <span>Official Recommended Combo (Kuro Games)</span>
 </CardTitle>
 </CardHeader>
 <CardContent>
 <div className="-[4px] border border-[#383832] bg-[#0f0f0e] p-3.5 text-xs font-mono text-[#DDBF61] whitespace-pre-line leading-relaxed">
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
 <span className="font-bold text-[#FCEEE3]">{Math.round((catalogItem.baseHp * level) / 90).toLocaleString()}</span>
 </div>
 <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#383832]/40">
 <span className="text-[#C1B9AE]">Base ATK</span>
 <span className="font-bold text-[#FCEEE3]">{Math.round((catalogItem.baseAtk * level) / 90)}</span>
 </div>
 <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#383832]/40">
 <span className="text-[#C1B9AE]">Base DEF</span>
 <span className="font-bold text-[#FCEEE3]">{Math.round((catalogItem.baseDef * level) / 90)}</span>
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
