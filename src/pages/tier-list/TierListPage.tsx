import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  CheckCircle2,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService } from "@/services/prydwenService";
import type { PrydwenTierCharacter, PrydwenTier, PrydwenRole } from "@/domain/prydwen";
import type { ElementType } from "@/domain/types";
import { accountDb } from "@/data/db/accountDb";
import { cn } from "@/lib/cn";

const TIERS: PrydwenTier[] = ["T0", "T0.5", "T1", "T1.5", "T2", "T3"];

const TIER_COLORS: Record<PrydwenTier, { border: string; bg: string; text: string; label: string }> = {
  T0: { border: "border-[#D6B66D]", bg: "bg-[#D6B66D]/10", text: "text-[#D6B66D]", label: "Apex Meta (T0)" },
  "T0.5": { border: "border-[#54D6CF]", bg: "bg-[#54D6CF]/10", text: "text-[#54D6CF]", label: "Top Competitive (T0.5)" },
  T1: { border: "border-[#A87FFB]", bg: "bg-[#A87FFB]/10", text: "text-[#A87FFB]", label: "Strong Choice (T1)" },
  "T1.5": { border: "border-[#70C99B]", bg: "bg-[#70C99B]/10", text: "text-[#70C99B]", label: "Solid Viable (T1.5)" },
  T2: { border: "border-[#687887]", bg: "bg-[#687887]/10", text: "text-[#A1AFBC]", label: "Niche / Budget (T2)" },
  T3: { border: "border-[#2B3946]", bg: "bg-[#2B3946]/10", text: "text-[#687887]", label: "Situational (T3)" },
};

const ELEMENTS: ElementType[] = ["Glacio", "Fusion", "Electro", "Aero", "Spectro", "Havoc"];

export function TierListPage() {
  const [tierData] = useState(() => prydwenService.getTierList());
  const [selectedMode, setSelectedMode] = useState<"toa" | "whiwa">("toa");
  const [selectedRole, setSelectedRole] = useState<PrydwenRole | "all">("all");
  const [selectedElement, setSelectedElement] = useState<ElementType | "all">("all");

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = useMemo(() => {
    return new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId));
  }, [ownedResonators]);

  const activeCharacters = tierData.modes[selectedMode].characters;

  const filteredCharacters = useMemo(() => {
    return activeCharacters.filter((c) => {
      if (selectedRole !== "all" && c.role !== selectedRole) return false;
      if (selectedElement !== "all" && c.element !== selectedElement) return false;
      return true;
    });
  }, [activeCharacters, selectedRole, selectedElement]);

  // Group characters by tier
  const charactersByTier = useMemo(() => {
    const map: Record<PrydwenTier, PrydwenTierCharacter[]> = {
      T0: [],
      "T0.5": [],
      T1: [],
      "T1.5": [],
      T2: [],
      T3: [],
    };
    for (const char of filteredCharacters) {
      if (map[char.tier]) {
        map[char.tier].push(char);
      }
    }
    return map;
  }, [filteredCharacters]);

  return (
    <PageContainer maxWidth="wide">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2B3946] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl md:text-2xl font-extrabold text-[#F0F3F6] tracking-tight">
              Prydwen Character Tier List
            </h1>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-[#D6B66D]/15 text-[#D6B66D] border border-[#D6B66D]/30 uppercase">
              v{tierData.version}
            </span>
          </div>
          <p className="text-xs text-[#A1AFBC] mt-0.5">
            Meta rankings and evaluations for endgame combat content ({tierData.lastUpdated}).
          </p>
        </div>

        {/* Mode Selector Segmented Tabs */}
        <div className="flex items-center rounded-[6px] border border-[#2B3946] bg-[#151C25] p-1">
          <button
            type="button"
            onClick={() => setSelectedMode("toa")}
            className={cn(
              "px-3.5 py-1.5 rounded-[4px] text-xs font-bold transition-colors cursor-pointer",
              selectedMode === "toa"
                ? "bg-[#1C2632] text-[#54D6CF] shadow-sm"
                : "text-[#A1AFBC] hover:text-[#F0F3F6]"
            )}
          >
            Tower of Adversity
          </button>
          <button
            type="button"
            onClick={() => setSelectedMode("whiwa")}
            className={cn(
              "px-3.5 py-1.5 rounded-[4px] text-xs font-bold transition-colors cursor-pointer",
              selectedMode === "whiwa"
                ? "bg-[#1C2632] text-[#54D6CF] shadow-sm"
                : "text-[#A1AFBC] hover:text-[#F0F3F6]"
            )}
          >
            Whimpering Wastes
          </button>
        </div>
      </div>

      {/* FILTER CONTROLS */}
      <div className="p-3.5 rounded-[8px] border border-[#2B3946] bg-[#151C25] flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Role Filters */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-[#687887] uppercase font-mono mr-1">Role:</span>
          {(
            [
              { id: "all", label: "All Roles" },
              { id: "main_dps", label: "Main DPS" },
              { id: "sub_dps", label: "Sub DPS" },
              { id: "support", label: "Support" },
              { id: "hybrid", label: "Hybrid" },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRole(r.id)}
              className={cn(
                "px-2.5 py-1 rounded-[4px] font-medium transition-colors cursor-pointer",
                selectedRole === r.id
                  ? "bg-[#54D6CF]/20 text-[#54D6CF] font-bold border border-[#54D6CF]/40"
                  : "bg-[#0D1117] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
              )}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Element Filter Pills */}
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedElement("all")}
            className={cn(
              "px-2 py-0.5 rounded-[3px] text-[11px] transition-colors cursor-pointer",
              selectedElement === "all"
                ? "bg-[#1C2632] text-[#54D6CF] font-bold border border-[#54D6CF]/40"
                : "text-[#A1AFBC] hover:text-[#F0F3F6]"
            )}
          >
            All Elements
          </button>
          {ELEMENTS.map((el) => (
            <button
              key={el}
              type="button"
              onClick={() => setSelectedElement(selectedElement === el ? "all" : el)}
              className={cn(
                "px-2 py-0.5 rounded-[3px] text-[11px] transition-colors cursor-pointer",
                selectedElement === el
                  ? "bg-[#54D6CF]/20 text-[#54D6CF] font-bold border border-[#54D6CF]"
                  : "bg-[#0D1117] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
              )}
            >
              {el}
            </button>
          ))}
        </div>
      </div>

      {/* TIER BRACKETS */}
      <div className="space-y-6">
        {TIERS.map((tier) => {
          const chars = charactersByTier[tier];
          if (!chars || chars.length === 0) return null;

          const colors = TIER_COLORS[tier];

          return (
            <div key={tier} className="space-y-3">
              {/* Bracket Header */}
              <div className="flex items-center gap-2.5 border-b border-[#2B3946]/50 pb-2">
                <span className={cn("px-2.5 py-0.5 rounded font-mono font-black text-sm border", colors.border, colors.bg, colors.text)}>
                  {tier}
                </span>
                <span className="text-xs font-bold text-[#F0F3F6] uppercase tracking-wide">
                  {colors.label}
                </span>
                <span className="text-xs text-[#687887]">({chars.length} Resonators)</span>
              </div>

              {/* Character Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {chars.map((char) => {
                  const isOwned = ownedIdSet.has(char.characterId);

                  return (
                    <Link
                      key={char.characterId}
                      to={`/resonators/${char.characterId.replace(/^resonator:/, "")}`}
                      className="group flex gap-3 p-3 rounded-[8px] border border-[#2B3946] bg-[#151C25] hover:border-[#54D6CF]/60 hover:bg-[#1C2632] transition-all shadow-sm cursor-pointer select-none"
                    >
                      {/* Portrait Thumbnail */}
                      <div className="relative h-16 w-14 rounded-[4px] overflow-hidden border border-[#2B3946] bg-[#0D1117] shrink-0 group-hover:scale-105 transition-transform">
                        <AssetImage
                          catalogId={char.characterId}
                          kind="resonator"
                          slot="portrait"
                          itemName={char.name}
                          element={char.element}
                          className="h-full w-full object-cover"
                        />
                        <div
                          className={`absolute bottom-0 inset-x-0 h-1 ${
                            char.rarity === 5 ? "bg-[#D6B66D]" : "bg-[#A87FFB]"
                          }`}
                        />
                      </div>

                      {/* Info & Summary */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5 truncate">
                              <h4 className="font-bold text-xs text-[#F0F3F6] group-hover:text-[#54D6CF] transition-colors truncate">
                                {char.name}
                              </h4>
                              <ElementBadge element={char.element} size="sm" showLabel={false} />
                            </div>
                            <span className="text-[10px] font-mono font-bold text-[#D6B66D] bg-[#D6B66D]/15 px-1.5 py-0.5 rounded border border-[#D6B66D]/30 shrink-0">
                              {char.recommendedSequence}
                            </span>
                          </div>

                          <p className="text-[11px] text-[#A1AFBC] line-clamp-2 mt-1 leading-snug">
                            {char.ratingSummary}
                          </p>
                        </div>

                        {/* Bottom Meta */}
                        <div className="flex items-center justify-between pt-1 text-[10px]">
                          <span className="text-[#687887] capitalize font-mono">
                            {char.role.replace("_", " ")}
                          </span>
                          {isOwned ? (
                            <span className="text-[#70C99B] font-bold flex items-center gap-0.5">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Owned</span>
                            </span>
                          ) : (
                            <span className="text-[#687887]">Not in Roster</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </PageContainer>
  );
}
