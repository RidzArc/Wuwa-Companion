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
}

export function ResonatorEchoesTab({
  resonator,
  equippedEchoes,
  echoCatalogMap,
  activeSonataSynergies,
  kuroGuide,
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

  return (
    <div className="space-y-6">
      {/* SECTION 1: MY ECHOES */}
      <div className="rounded-[10px] border border-[#3A3226] bg-[#161412] p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#E8DFD1] tracking-wide">
            My Echoes
          </h3>
          <span className="text-xs text-[#8C806F] font-mono">
            {hasEquippedEchoes ? `COST ${myTotalCost}/12` : "Equipped: 0/5"}
          </span>
        </div>

        {!hasEquippedEchoes ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center border border-dashed border-[#3A3226] rounded-[8px] bg-[#0F0D0B]/60 space-y-3">
            <div className="h-14 w-14 rounded-full border border-[#4A3F31] bg-[#1C1814] flex items-center justify-center text-[#8C7A52]">
              <Disc3 className="h-7 w-7 opacity-50" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[#E8DFD1]">No Echoes Equipped</h4>
              <p className="text-xs text-[#8C806F] max-w-md">
                This Resonator currently has no Echoes equipped in-game. See the recommended build below for guidance.
              </p>
            </div>
          </div>
        ) : (

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-1">
          {/* Left: Main Slot Echo Circle Frame */}
          <div className="md:col-span-3 flex flex-col items-center justify-center text-center space-y-2.5">
            <span className="text-xs font-semibold text-[#F0EDE8]">
              Main Slot Echo
            </span>

            <div className="relative h-28 w-28 rounded-full border-2 border-[#D6B66D] bg-[#0F0D0B] p-1.5 shadow-[0_0_20px_rgba(214,182,109,0.25)] flex items-center justify-center overflow-hidden">
              <EchoImage
                name={myMainEchoName}
                iconUrl={myMainEchoIcon}
                cost={myMainEchoCost}
                className="h-full w-full object-contain filter drop-shadow-md"
              />
            </div>

            <span className="text-xs font-bold text-[#F0EDE8] max-w-[140px] truncate">
              {myMainEchoName}
            </span>
          </div>

          {/* Middle: COST x/12 & 5 Slot Rows */}
          <div className="md:col-span-5 space-y-2 border-y md:border-y-0 md:border-x border-[#2E281F] py-3 md:py-0 md:px-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block border border-[#85724B] bg-[#241F18] px-2.5 py-0.5 rounded text-[11px] font-mono font-bold text-[#D6B66D]">
                COST {myTotalCost}/12
              </span>
            </div>

            <div className="space-y-2 text-xs">
              {mySlots.map((slot, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs font-medium text-[#E0D8CB] group">
                  <div className="flex items-center gap-2">
                    <span className="text-[#857866] text-[11px]">☰</span>

                    <span className={cn(
                      "px-1.5 py-0.2 rounded text-[10px] font-mono font-bold",
                      slot.level > 0 ? "bg-[#3A3225] text-[#D6B66D]" : "bg-[#25201A] text-[#8C806F]"
                    )}>
                      LV.{slot.level}
                    </span>

                    <span className="border border-[#4A4031] bg-[#1F1B15] px-1 py-0.2 rounded text-[10px] font-mono text-[#D6B66D]">
                      {slot.cost}
                    </span>

                    <span className="text-[#F0EDE8]">
                      | {slot.mainStat} | {slot.subStat}
                    </span>
                  </div>

                  {slot.isFinished && (
                    <div className="h-4 w-4 rounded-full border border-[#8C7A52] flex items-center justify-center text-[#D6B66D]">
                      <Check className="h-2.5 w-2.5 stroke-[2.5]" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right: Active Sonata Set Effects */}
          <div className="md:col-span-4 space-y-3 md:pl-2">
            <div className="flex items-center gap-2">
              {displaySonataIcon ? (
                <img src={displaySonataIcon} alt="" className="h-5 w-5 object-contain" />
              ) : (
                <div className="h-5 w-5 rounded-full border border-[#D6B66D] flex items-center justify-center text-[#D6B66D]">
                  <Disc3 className="h-3 w-3" />
                </div>
              )}
              <span className="text-sm font-bold text-[#F0EDE8]">
                {displaySonataName}
              </span>
            </div>

              {myPlayerSonata && myPlayerSonata.length > 0 ? (
                myPlayerSonata.map((ss, idx) => (
                  <div key={idx} className="space-y-1 text-xs">
                    <div className="font-bold text-[#F0EDE8]">
                      {ss.name}({ss.pieces}/{ss.pieces})
                    </div>
                    <div className="text-[#A1AFBC] text-[11px] leading-relaxed">
                      {ss.effect}
                    </div>
                  </div>
                ))
              ) : primarySonata ? (
                <>
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[#F0EDE8]">
                      {displaySonataName}(2/2)
                    </div>
                    <div className="text-[#A1AFBC] text-[11px] leading-relaxed">
                      {primarySonata.twoPieceEffect || "Set bonus (2-piece)"}
                    </div>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[#F0EDE8]">
                      {displaySonataName}(5/5)
                    </div>
                    <div className="text-[#A1AFBC] text-[11px] leading-relaxed">
                      {primarySonata.fivePieceEffect || "Set bonus (5-piece)"}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-xs text-[#8C806F] italic">
                  No Sonata Set bonus active
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: RECOMMENDED ECHO */}
      <div className="rounded-[10px] border border-[#3A3226] bg-[#161412] p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-[#E8DFD1]">
            Recomm. Echo
          </span>
          <div className="h-4 w-4 rounded-full border border-[#8C7A52] flex items-center justify-center text-[#D6B66D]">
            <Check className="h-2.5 w-2.5 stroke-[2.5]" />
          </div>
          <span className="text-xs text-[#8C806F] ml-1">
            Consider equipping the following Echoes
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-1">
          {/* Left: Recommended Main Slot Echo */}
          <div className="md:col-span-3 flex flex-col items-center justify-center text-center space-y-2">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#D6B66D]/20 text-[#D6B66D] border border-[#D6B66D]/40">
              Recommended
            </span>
            <span className="text-xs font-semibold text-[#F0EDE8]">
              Main Slot Echo
            </span>

            <div className="relative h-28 w-28 rounded-full border-2 border-[#D6B66D] bg-[#0F0D0B] p-1.5 shadow-[0_0_20px_rgba(214,182,109,0.25)] flex items-center justify-center overflow-hidden">
              <EchoImage
                name={recMainEchoName}
                iconUrl={recMainEchoIcon}
                cost={4}
                className="h-full w-full object-contain filter drop-shadow-md"
              />
            </div>

            <span className="text-xs font-bold text-[#F0EDE8] max-w-[140px] truncate">
              {recMainEchoName}
            </span>
          </div>

          {/* Middle: Recommended 5 Slots */}
          <div className="md:col-span-5 space-y-2 border-y md:border-y-0 md:border-x border-[#2E281F] py-3 md:py-0 md:px-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block border border-[#85724B] bg-[#241F18] px-2.5 py-0.5 rounded text-[11px] font-mono font-bold text-[#D6B66D]">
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
                  <span className="border border-[#4A4031] bg-[#1F1B15] px-1 py-0.2 rounded text-[10px] font-mono text-[#D6B66D]">
                    {sl.cost}
                  </span>
                  <span className="text-[#F0EDE8]">
                    | {sl.mainStat} | {sl.secondaryStat || "ATK"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Recommended Sonata Set */}
          <div className="md:col-span-4 space-y-3 md:pl-2">
            <div className="flex items-center gap-2">
              {recSonata?.icon ? (
                <img src={recSonata.icon} alt="" className="h-5 w-5 object-contain" />
              ) : (
                <div className="h-5 w-5 rounded-full border border-[#D6B66D] flex items-center justify-center text-[#D6B66D]">
                  <Disc3 className="h-3 w-3" />
                </div>
              )}
              <span className="text-sm font-bold text-[#F0EDE8]">
                {recSonata?.name || displaySonataName}
              </span>
            </div>

            <div className="space-y-1 text-xs">
              <div className="font-bold text-[#F0EDE8]">
                {recSonata?.name || displaySonataName}({recSonata?.pieces || 5}/{recSonata?.pieces || 5})
              </div>
              <div className="text-[#A1AFBC] text-[11px] leading-relaxed">
                {recSonata?.effect || primarySonata?.fivePieceEffect || "Set bonus"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
