import { Check, Disc3 } from "lucide-react";
import { EchoImage } from "@/components/domain/EchoImage";
import { cn } from "@/lib/cn";
import type { EchoInstance, EchoCatalogItem, SonataCatalogItem, ResonatorInstance } from "@/domain/types";
import type { KuroResonatorGuide } from "@/services/kuroGuideService";

export interface ResonatorEchoesTabProps {
  resonator?: ResonatorInstance;
  equippedEchoes: (EchoInstance | undefined)[];
  echoCatalogMap: Map<string, EchoCatalogItem>;
  sonataMap: Map<string, SonataCatalogItem>;
  activeSonataSynergies: {
    sonata: SonataCatalogItem;
    count: number;
    active5: boolean;
    active2: boolean;
  }[];
  totalEchoCost: number;
  kuroGuide?: KuroResonatorGuide;
  /**
   * Narrow layout for side panels: main echo and slot rows sit side by side
   * and the Sonata set effect drops underneath instead of squeezing in as a column.
   */
  compact?: boolean;
}

const normStat = (s: string | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9%]/g, "");

export function ResonatorEchoesTab({
  resonator,
  equippedEchoes,
  echoCatalogMap,
  activeSonataSynergies,
  kuroGuide,
  compact = false,
}: ResonatorEchoesTabProps) {
  const playerEcho = resonator?.kuroPlayerData?.echo;
  const hasPlayerEchoData = Boolean(playerEcho?.slots && playerEcho.slots.length > 0);
  const hasLocalEchoes = equippedEchoes.some(Boolean);
  const hasEquippedEchoes = hasPlayerEchoData || hasLocalEchoes;

  // Main Slot Echo: ONLY from player data or local equipped — NEVER fallback to guide
  const myMainEchoName = playerEcho?.mainEchoName
    || (equippedEchoes[0] ? echoCatalogMap.get(equippedEchoes[0].echoId)?.name : undefined)
    || "Echo";

  const myMainEchoIcon = playerEcho?.mainEchoIcon
    || (equippedEchoes[0] ? echoCatalogMap.get(equippedEchoes[0].echoId)?.icon : undefined);

  const myMainEchoCost = playerEcho?.mainEchoCost
    || equippedEchoes[0]?.cost
    || 4;

  const myTotalCost = playerEcho?.totalCost
    || (hasLocalEchoes ? equippedEchoes.reduce((s, e) => s + (e?.cost || 0), 0) : 0);

  // Sonata sets: ONLY from player data or local synergies — NEVER fallback to guide
  const myPlayerSonata = playerEcho?.sonataSets;
  const primarySonata = activeSonataSynergies[0]?.sonata;

  const displaySonataName = myPlayerSonata?.[0]?.name || primarySonata?.name || "None";
  const displaySonataIcon = myPlayerSonata?.[0]?.icon || primarySonata?.icon;

  // Slots: from player data or equipped echoes
  const mySlots = hasPlayerEchoData
    ? (playerEcho!.slots || []).map((s) => ({
        level: s.level,
        cost: s.cost,
        mainStat: s.mainStat,
        subStat: s.subStat,
        isFinished: s.isFinished,
      }))
    : [0, 1, 2, 3, 4].map((idx) => {
        const echoInst = equippedEchoes[idx];
        const isEquipped = Boolean(echoInst);
        return {
          level: echoInst?.level ?? 0,
          cost: echoInst?.cost ?? (idx === 0 ? 4 : idx <= 2 ? 3 : 1),
          mainStat: echoInst?.mainStatKey ?? (isEquipped ? "ATK%" : "—"),
          subStat: "—",
          isFinished: false,
        };
      });

  // Recomm Echo Section
  const recMainEchoName = kuroGuide?.echo?.mainEchoName || "Echo";
  const recMainEchoIcon = kuroGuide?.echo?.mainEchoIcon;
  const recSonata = kuroGuide?.echo?.sonataSets?.[0];

  // Layout classes: three columns normally, stacked sections when compact.
  const gridCls = compact
    ? "grid grid-cols-[112px_minmax(0,1fr)] items-start gap-x-5 gap-y-4 pt-1"
    : "grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-1";
  const leftCls = cn(
    "flex flex-col items-center justify-center text-center",
    compact ? "space-y-2" : "md:col-span-3 space-y-2.5"
  );
  const midCls = compact
    ? "min-w-0 space-y-2"
    : "md:col-span-5 space-y-2 border-y md:border-y-0 md:border-x border-[#383832] py-3 md:py-0 md:px-5";
  const rightCls = compact
    ? "col-span-2 space-y-3 border-t border-[#383832] pt-4"
    : "md:col-span-4 space-y-3 md:pl-2";
  const cardCls = cn("border border-[#383832] bg-[#1B1B19] shadow-xl space-y-4", compact ? "p-4" : "p-6");

  return (
    <div className="space-y-6">
      {/* SECTION 1: MY ECHOES */}
      <div className={cardCls}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#FCEEE3] tracking-wide">
            My Echoes
          </h3>
          <span className="text-xs text-[#929290] font-mono">
            {hasEquippedEchoes ? `COST ${myTotalCost}/12` : "Equipped: 0/5"}
          </span>
        </div>

        {!hasEquippedEchoes ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center border border-dashed border-[#383832] bg-[#0f0f0e]/60 space-y-3">
            <div className="h-14 w-14 border border-[#4A3F31] bg-[#1C1814] flex items-center justify-center text-[#8C7A52]">
              <Disc3 className="h-7 w-7 opacity-50" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[#FCEEE3]">No Echoes Equipped</h4>
              <p className="text-xs text-[#929290] max-w-md">
                This Resonator currently has no Echoes equipped in-game. See the recommended build below for guidance.
              </p>
            </div>
          </div>
        ) : (
          <div className={gridCls}>
            {/* Left: Main Slot Echo Frame */}
            <div className={leftCls}>
              <span className="text-xs font-semibold text-[#FCEEE3]">
                Main Slot Echo
              </span>

              <div className="relative h-28 w-28 border-2 border-[#DDBF61] bg-[#0f0f0e] p-1.5 shadow-[0_0_20px_rgba(214,182,109,0.25)] flex items-center justify-center overflow-hidden">
                <EchoImage
                  name={myMainEchoName}
                  iconUrl={myMainEchoIcon}
                  cost={myMainEchoCost}
                  className="h-full w-full object-contain filter drop-shadow-md"
                />
              </div>

              <span className={cn("text-xs font-bold text-[#FCEEE3] truncate", compact ? "max-w-[112px]" : "max-w-[140px]")}>
                {myMainEchoName}
              </span>
            </div>

            {/* Middle: COST x/12 & 5 Slot Rows */}
            <div className={midCls}>
              <div className="flex items-center gap-2 mb-2">
                <span className="inline-block border border-[#DDBF61] bg-[#241F18] px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#DDBF61]">
                  COST {myTotalCost}/12
                </span>
              </div>

              <div className="space-y-2 text-xs">
                {mySlots.map((slot, idx) => {
                  // Ticked when this slot's main stat is the same as the recommended one for the same slot.
                  // (Kuro's own `isFinished` flag is not used: it does not mean "matches the recommendation".)
                  const recSlot = kuroGuide?.echo?.slots?.[idx];
                  const matchesRecommended =
                    Boolean(recSlot) && normStat(slot.mainStat) === normStat(recSlot?.mainStat);
                  return (
                  <div key={idx} className="flex items-center justify-between gap-2 text-xs font-medium text-[#E0D8CB] group">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-[#857866] text-[11px]">☰</span>

                      <span className={cn(
                        "shrink-0 px-1.5 py-0.5 text-[10px] font-mono font-bold",
                        slot.level > 0 ? "bg-[#3A3225] text-[#DDBF61]" : "bg-[#25201A] text-[#929290]"
                      )}>
                        LV.{slot.level}
                      </span>

                      <span className="shrink-0 border border-[#383832] bg-[#1F1B15] px-1 py-0.5 text-[10px] font-mono text-[#DDBF61]">
                        {slot.cost}
                      </span>

                      <span className="truncate text-[#FCEEE3]" title={`${slot.mainStat} | ${slot.subStat}`}>
                        {slot.mainStat} | {slot.subStat}
                      </span>
                    </div>

                    {matchesRecommended && (
                      <div
                        title="Main stat matches the recommendation"
                        className="h-4 w-4 shrink-0 border border-[#8C7A52] flex items-center justify-center text-[#DDBF61]"
                      >
                        <Check className="h-2.5 w-2.5 stroke-[2.5]" />
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            </div>

            {/* Right / below: Active Sonata Set Effects */}
            <div className={rightCls}>
              <div className="flex items-center gap-2">
                {displaySonataIcon ? (
                  <img src={displaySonataIcon} alt="" className="h-5 w-5 object-contain" />
                ) : (
                  <div className="h-5 w-5 border border-[#DDBF61] flex items-center justify-center text-[#DDBF61]">
                    <Disc3 className="h-3 w-3" />
                  </div>
                )}
                <span className="text-sm font-bold text-[#FCEEE3]">
                  {displaySonataName}
                </span>
              </div>

              {myPlayerSonata && myPlayerSonata.length > 0 ? (
                myPlayerSonata.map((ss, idx) => (
                  <div key={idx} className="space-y-1 text-xs">
                    <div className="font-bold text-[#FCEEE3]">
                      {ss.name}({ss.pieces}/{ss.pieces})
                    </div>
                    <div className="text-[#C1B9AE] text-[11px] leading-relaxed">
                      {ss.effect}
                    </div>
                  </div>
                ))
              ) : primarySonata ? (
                <>
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[#FCEEE3]">
                      {displaySonataName}(2/2)
                    </div>
                    <div className="text-[#C1B9AE] text-[11px] leading-relaxed">
                      {primarySonata.twoPieceEffect || "Set bonus (2-piece)"}
                    </div>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[#FCEEE3]">
                      {displaySonataName}(5/5)
                    </div>
                    <div className="text-[#C1B9AE] text-[11px] leading-relaxed">
                      {primarySonata.fivePieceEffect || "Set bonus (5-piece)"}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-xs text-[#929290] italic">
                  No Sonata Set bonus active
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: RECOMMENDED ECHO */}
      <div className={cardCls}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-bold text-[#FCEEE3]">
            Recomm. Echo
          </span>
          <div className="h-4 w-4 border border-[#8C7A52] flex items-center justify-center text-[#DDBF61]">
            <Check className="h-2.5 w-2.5 stroke-[2.5]" />
          </div>
          <span className="text-xs text-[#929290] ml-1">
            Consider equipping the following Echoes
          </span>
        </div>

        <div className={gridCls}>
          {/* Left: Recommended Main Slot Echo */}
          <div className={leftCls}>
            <span className="px-2.5 py-0.5 text-[10px] font-bold bg-[#DDBF61]/20 text-[#DDBF61] border border-[#DDBF61]/40">
              Recommended
            </span>
            <span className="text-xs font-semibold text-[#FCEEE3]">
              Main Slot Echo
            </span>

            <div className="relative h-28 w-28 border-2 border-[#DDBF61] bg-[#0f0f0e] p-1.5 shadow-[0_0_20px_rgba(214,182,109,0.25)] flex items-center justify-center overflow-hidden">
              <EchoImage
                name={recMainEchoName}
                iconUrl={recMainEchoIcon}
                cost={4}
                className="h-full w-full object-contain filter drop-shadow-md"
              />
            </div>

            <span className={cn("text-xs font-bold text-[#FCEEE3] truncate", compact ? "max-w-[112px]" : "max-w-[140px]")}>
              {recMainEchoName}
            </span>
          </div>

          {/* Middle: Recommended 5 Slots */}
          <div className={midCls}>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block border border-[#DDBF61] bg-[#241F18] px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#DDBF61]">
                COST 12/12
              </span>
            </div>

            <div className="space-y-2 text-xs">
              {(kuroGuide?.echo?.slots || [
                { cost: 4, mainStat: "Crit. Rate", secondaryStat: "ATK" },
                { cost: 3, mainStat: "Element DMG Bonus", secondaryStat: "ATK" },
                { cost: 3, mainStat: "ATK%", secondaryStat: "ATK" },
                { cost: 1, mainStat: "ATK%", secondaryStat: "HP" },
                { cost: 1, mainStat: "ATK%", secondaryStat: "HP" },
              ]).map((sl, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs font-medium text-[#E0D8CB]">
                  <span className="shrink-0 border border-[#383832] bg-[#1F1B15] px-1 py-0.5 text-[10px] font-mono text-[#DDBF61]">
                    {sl.cost}
                  </span>
                  <span className="min-w-0 truncate text-[#FCEEE3]" title={`${sl.mainStat} | ${sl.secondaryStat || "ATK"}`}>
                    {sl.mainStat} | {sl.secondaryStat || "ATK"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Right / below: Recommended Sonata Set */}
          <div className={rightCls}>
            <div className="flex items-center gap-2">
              {recSonata?.icon ? (
                <img src={recSonata.icon} alt="" className="h-5 w-5 object-contain" />
              ) : (
                <div className="h-5 w-5 border border-[#DDBF61] flex items-center justify-center text-[#DDBF61]">
                  <Disc3 className="h-3 w-3" />
                </div>
              )}
              <span className="text-sm font-bold text-[#FCEEE3]">
                {recSonata?.name || displaySonataName}
              </span>
            </div>

            <div className="space-y-1 text-xs">
              <div className="font-bold text-[#FCEEE3]">
                {recSonata?.name || displaySonataName}({recSonata?.pieces || 5}/{recSonata?.pieces || 5})
              </div>
              <div className="text-[#C1B9AE] text-[11px] leading-relaxed">
                {recSonata?.effect || primarySonata?.fivePieceEffect || "Set bonus"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
