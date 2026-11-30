import { ResonatorProficiencyCard } from "./ResonatorProficiencyCard";
import { Check, Shield } from "lucide-react";
import type { CharacterCatalogItem, ResonatorInstance } from "@/domain/types";
import type { KuroResonatorGuide } from "@/services/kuroGuideService";

export interface ResonatorStatsTabProps {
  resonator?: ResonatorInstance;
  catalogItem: CharacterCatalogItem;
  level?: number;
  calculatedStats: Record<string, { value: number; formatted: string }>;
  proficiency: {
    score: number;
    grade: string;
    tier: string;
    color: string;
    notes: string[];
  };
  kuroGuide?: KuroResonatorGuide;
}

export function ResonatorStatsTab({
  resonator,
  calculatedStats,
  proficiency,
  kuroGuide,
}: ResonatorStatsTabProps) {
  const playerStats = resonator?.kuroPlayerData?.stats;

  const statRows = playerStats && playerStats.length > 0
    ? playerStats.map((s) => {
        const currentVal = parseFloat(s.current.replace(/[^0-9.]/g, "")) || 0;
        const recVal = parseFloat(s.recommended.replace(/[^0-9.≥>=]/g, "")) || 0;
        return {
          label: s.name,
          icon: s.icon,
          current: currentVal,
          currentFormatted: s.current,
          recommended: s.recommended.replace(/^[≥>=]/, ""),
          targetNum: recVal,
          isFinished: s.isFinished,
        };
      })
    : [
        {
          label: "ATK",
          icon: kuroGuide?.recommendedStats.find((s) => s.name === "ATK")?.icon,
          current: calculatedStats["Total ATK"]?.value || calculatedStats["ATK"]?.value || 246,
          currentFormatted: calculatedStats["Total ATK"]?.formatted || calculatedStats["ATK"]?.formatted || "246",
          recommended: kuroGuide?.recommendedStats.find((s) => s.name === "ATK")?.target || "1800",
          targetNum: parseFloat(kuroGuide?.recommendedStats.find((s) => s.name === "ATK")?.target?.replace(/[^0-9.]/g, "") || "1800"),
          isFinished: false,
        },
        {
          label: "Crit. Rate",
          icon: kuroGuide?.recommendedStats.find((s) => s.name.includes("Crit. Rate"))?.icon,
          current: calculatedStats["Crit. Rate"]?.value || 5.0,
          currentFormatted: calculatedStats["Crit. Rate"]?.formatted || "5.0%",
          recommended: kuroGuide?.recommendedStats.find((s) => s.name.includes("Crit. Rate"))?.target || "50.0%",
          targetNum: parseFloat(kuroGuide?.recommendedStats.find((s) => s.name.includes("Crit. Rate"))?.target?.replace(/[^0-9.]/g, "") || "50"),
          isFinished: false,
        },
        {
          label: "Crit. DMG",
          icon: kuroGuide?.recommendedStats.find((s) => s.name.includes("Crit. DMG"))?.icon,
          current: calculatedStats["Crit. DMG"]?.value || 194.0,
          currentFormatted: calculatedStats["Crit. DMG"]?.formatted || "194.0%",
          recommended: kuroGuide?.recommendedStats.find((s) => s.name.includes("Crit. DMG"))?.target || "180.0%",
          targetNum: parseFloat(kuroGuide?.recommendedStats.find((s) => s.name.includes("Crit. DMG"))?.target?.replace(/[^0-9.]/g, "") || "180"),
          isFinished: false,
        },
        {
          label: "Energy Regen",
          icon: kuroGuide?.recommendedStats.find((s) => s.name.includes("Energy Regen"))?.icon,
          current: calculatedStats["Energy Regen"]?.value || 120.0,
          currentFormatted: calculatedStats["Energy Regen"]?.formatted || "120.0%",
          recommended: kuroGuide?.recommendedStats.find((s) => s.name.includes("Energy Regen"))?.target || "130.0%",
          targetNum: parseFloat(kuroGuide?.recommendedStats.find((s) => s.name.includes("Energy Regen"))?.target?.replace(/[^0-9.]/g, "") || "130"),
          isFinished: false,
        },
      ].map((r) => ({ ...r, isFinished: r.targetNum > 0 && r.current >= r.targetNum }));

  return (
    <div className="space-y-6">
      {/* Official Kuro Proficiency Card */}
      <ResonatorProficiencyCard
        score={proficiency.score}
        grade={proficiency.grade}
        tier={proficiency.tier}
        color={proficiency.color}
        notes={proficiency.notes}
      />

      {/* RECOMMENDED STATS CARD (Matching Kuro web Image 3) */}
      <div className="rounded-[10px] border border-[#3A3226] bg-[#161412] p-6 shadow-xl space-y-4">
        {/* Header Title with Icon & Checkmark */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded-[4px] border border-[#C8AA6E] flex items-center justify-center text-[#C8AA6E]">
              <Shield className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-base font-bold text-[#E8DFD1]">
              Recommended Stats
            </h3>
            <div className="h-4 w-4 rounded-full border border-[#8C7A52] flex items-center justify-center text-[#D6B66D]">
              <Check className="h-2.5 w-2.5 stroke-[2.5]" />
            </div>
          </div>

          {/* Wavy Kuro divider line with center diamond flourish */}
          <div className="relative flex items-center justify-center w-full py-1">
            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#4A4031] to-transparent" />
            <div className="absolute px-2 bg-[#161412] text-[#8C7A52] text-xs">
              ✦
            </div>
          </div>
        </div>

        {/* Subtitle */}
        <div className="text-sm font-semibold text-[#E8DFD1]">
          Stats of Recommended Level <span className="text-[#F5E0A0] font-bold">(Lv.90)</span>
        </div>

        {/* 3-Column Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2E281F] text-[#8C806F] text-xs font-semibold">
                <th className="py-2.5 text-left font-semibold">Stats</th>
                <th className="py-2.5 text-center font-semibold">Current</th>
                <th className="py-2.5 text-right font-semibold">Recommended</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#241F18]">
              {statRows.map((row, idx) => {
                const isMet = row.isFinished || (row.targetNum > 0 && row.current >= row.targetNum);

                return (
                  <tr key={idx} className="hover:bg-[#1E1913]/50 transition-colors">
                    {/* Stat Icon & Label */}
                    <td className="py-3.5 text-left">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#F0EDE8]">
                        <div className="h-6 w-6 rounded bg-[#201A14] flex items-center justify-center shrink-0 overflow-hidden">
                          {row.icon ? (
                            <img src={row.icon} alt="" className="h-5 w-5 object-contain" />
                          ) : (
                            <Shield className="h-4 w-4 text-[#C8AA6E]" />
                          )}
                        </div>
                        <span>{row.label}</span>
                      </div>
                    </td>

                    {/* Current Value */}
                    <td className="py-3.5 text-center font-mono text-xs font-bold text-[#E8DFD1]">
                      {row.currentFormatted}
                    </td>

                    {/* Recommended Value (≥Target with Checkmark if met) */}
                    <td className="py-3.5 text-right font-mono text-xs font-bold text-[#F0EDE8]">
                      <div className="flex items-center justify-end gap-1.5">
                        <span>≥{row.recommended.replace(/^[≥>=]/, "")}</span>
                        {isMet && (
                          <div className="h-4 w-4 rounded-full border border-[#8C7A52] flex items-center justify-center text-[#D6B66D] shrink-0">
                            <Check className="h-2.5 w-2.5 stroke-[2.5]" />
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
