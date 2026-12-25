import { ResonatorProficiencyCard } from "./ResonatorProficiencyCard";
import { Check, Shield } from "lucide-react";
import { cn } from "@/lib/cn";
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
  const isOwned = Boolean(resonator && resonator.owned);
  const playerStats = isOwned ? resonator?.kuroPlayerData?.stats : undefined;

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
    : (kuroGuide?.recommendedStats || []).map((s) => {
        const targetClean = s.target.replace(/^[≥>=]/, "").trim();
        const targetNum = parseFloat(s.target.replace(/[^0-9.]/g, "")) || 0;
        const sNorm = s.name.toLowerCase().replace(/[^a-z]/g, "");
        const match = isOwned
          ? Object.entries(calculatedStats).find(([k]) => {
              const kNorm = k.toLowerCase().replace(/[^a-z]/g, "");
              return kNorm.includes(sNorm) || sNorm.includes(kNorm);
            })
          : undefined;
        const currentVal = match ? match[1].value : 0;
        const currentFormatted = isOwned && match ? match[1].formatted : "—";
        return {
          label: s.name,
          icon: s.icon,
          current: currentVal,
          currentFormatted,
          recommended: targetClean || "—",
          targetNum,
          isFinished: isOwned && targetNum > 0 && currentVal >= targetNum,
        };
      });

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
      <div className="border border-[#383832] bg-[#1B1B19] p-6 shadow-xl space-y-4">
        {/* Header Title with Icon & Checkmark */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 border border-[#DDBF61] flex items-center justify-center text-[#DDBF61]">
              <Shield className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-base font-bold text-[#FCEEE3]">
              Recommended Stats
            </h3>
            <div className="h-4 w-4 border border-[#8C7A52] flex items-center justify-center text-[#DDBF61]">
              <Check className="h-2.5 w-2.5 stroke-[2.5]" />
            </div>
          </div>

          {/* Wavy Kuro divider line with center diamond flourish */}
          <div className="relative flex items-center justify-center w-full py-1">
            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#383832] to-transparent" />
            <div className="absolute px-2 bg-[#0f0f0e] text-[#8C7A52] text-xs">
              ✦
            </div>
          </div>
        </div>

        {/* Dynamic 2-column or 4-column Stat Items */}
        {statRows.length === 0 ? (
          <div className="border border-dashed border-[#383832] p-4 text-xs text-[#C1B9AE]">
            No recommended stats published for this Resonator yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {statRows.map((stat, idx) => (
              <div
                key={idx}
                className={cn(
                  "relative flex items-center justify-between p-3.5 border transition-all duration-300",
                  stat.isFinished
                    ? "border-[#DDBF61] bg-[#242421] shadow-lg"
                    : "border-[#3A3225] bg-[#1B1B19]"
                )}
              >
                {/* Left Column: Icon + Label + Current Value */}
                <div className="flex items-center gap-2.5 min-w-0">
                  {stat.icon && (
                    <img
                      src={stat.icon}
                      alt=""
                      className="h-6 w-6 object-contain filter drop-shadow-[0_0_2px_rgba(0,0,0,0.8)] shrink-0"
                    />
                  )}
                  <div className="space-y-0.5 truncate">
                    <span className="text-[11px] font-medium text-[#C1B9AE] block truncate">
                      {stat.label}
                    </span>
                    <div
                      className={cn(
                        "text-sm font-bold font-mono tracking-wide",
                        stat.isFinished ? "text-[#DDBF61]" : "text-[#FCEEE3]"
                      )}
                    >
                      {stat.currentFormatted}
                    </div>
                  </div>
                </div>

                {/* Right Column: Target Value */}
                <div className="text-right shrink-0 pl-2">
                  <span className="text-[10px] text-[#929290] uppercase block">
                    Target
                  </span>
                  <span className="text-xs font-bold text-[#C1B9AE] font-mono">
                    {stat.recommended}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
