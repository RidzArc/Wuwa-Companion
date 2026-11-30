import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Check,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService } from "@/services/prydwenService";
import type { PrydwenValueTier, PrydwenValueTierItem } from "@/domain/prydwen";
import { accountDb } from "@/data/db/accountDb";
import { cn } from "@/lib/cn";

const VALUE_TIERS: PrydwenValueTier[] = ["SS", "S", "A", "B"];

const VALUE_TIER_STYLES: Record<PrydwenValueTier, { border: string; bg: string; text: string; label: string }> = {
  SS: { border: "border-[#D6B66D]", bg: "bg-[#D6B66D]/15", text: "text-[#D6B66D]", label: "Must-Pull / Account Transformative (SS)" },
  S: { border: "border-[#54D6CF]", bg: "bg-[#54D6CF]/15", text: "text-[#54D6CF]", label: "High Priority / Core Meta (S)" },
  A: { border: "border-[#A87FFB]", bg: "bg-[#A87FFB]/15", text: "text-[#A87FFB]", label: "Strong Choice / Specialized (A)" },
  B: { border: "border-[#687887]", bg: "bg-[#687887]/15", text: "text-[#A1AFBC]", label: "Situational / Luxury (B)" },
};

export function ValueTierListPage() {
  const [valueData] = useState(() => prydwenService.getValueTierList());
  const [selectedTier, setSelectedTier] = useState<PrydwenValueTier | "all">("all");
  const [filterOwnership, setFilterOwnership] = useState<"all" | "missing" | "owned">("all");

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = useMemo(() => {
    return new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId));
  }, [ownedResonators]);

  const filteredItems = useMemo(() => {
    return valueData.items.filter((item) => {
      if (selectedTier !== "all" && item.tier !== selectedTier) return false;
      const isOwned = ownedIdSet.has(item.characterId);
      if (filterOwnership === "missing" && isOwned) return false;
      if (filterOwnership === "owned" && !isOwned) return false;
      return true;
    });
  }, [valueData.items, selectedTier, filterOwnership, ownedIdSet]);

  const itemsByTier = useMemo(() => {
    const map: Record<PrydwenValueTier, PrydwenValueTierItem[]> = {
      SS: [],
      S: [],
      A: [],
      B: [],
    };
    for (const item of filteredItems) {
      if (map[item.tier]) {
        map[item.tier].push(item);
      }
    }
    return map;
  }, [filteredItems]);

  return (
    <PageContainer maxWidth="wide">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2B3946] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl md:text-2xl font-extrabold text-[#F0F3F6] tracking-tight">
              Account Pull Value & Investment Priority
            </h1>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-[#D6B66D]/15 text-[#D6B66D] border border-[#D6B66D]/30 uppercase">
              Prydwen v{valueData.version}
            </span>
          </div>
          <p className="text-xs text-[#A1AFBC] mt-0.5">
            Objective evaluation of Astrite investment value, future-proofing, and team versatility cross-referenced with your roster.
          </p>
        </div>
      </div>

      {/* FILTER CONTROLS */}
      <div className="p-3.5 rounded-[8px] border border-[#2B3946] bg-[#151C25] flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Tier filter */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-[#687887] uppercase font-mono mr-1">Tier:</span>
          {(["all", "SS", "S", "A", "B"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedTier(t)}
              className={cn(
                "px-2.5 py-1 rounded-[4px] font-mono font-bold text-xs transition-colors cursor-pointer",
                selectedTier === t
                  ? "bg-[#54D6CF]/20 text-[#54D6CF] border border-[#54D6CF]/40"
                  : "bg-[#0D1117] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
              )}
            >
              {t === "all" ? "All Tiers" : t}
            </button>
          ))}
        </div>

        {/* Ownership filter */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-bold text-[#687887] uppercase font-mono mr-1">Account:</span>
          {(
            [
              { id: "all", label: "All" },
              { id: "missing", label: "Missing Only" },
              { id: "owned", label: "Owned Only" },
            ] as const
          ).map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setFilterOwnership(o.id)}
              className={cn(
                "px-2.5 py-1 rounded-[4px] text-xs font-medium transition-colors cursor-pointer",
                filterOwnership === o.id
                  ? "bg-[#1C2632] text-[#54D6CF] font-bold border border-[#54D6CF]/40"
                  : "bg-[#0D1117] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* TIER SECTIONS */}
      <div className="space-y-6">
        {VALUE_TIERS.map((tier) => {
          const items = itemsByTier[tier];
          if (!items || items.length === 0) return null;

          const styles = VALUE_TIER_STYLES[tier];

          return (
            <div key={tier} className="space-y-3">
              <div className="flex items-center gap-2.5 border-b border-[#2B3946]/50 pb-2">
                <span className={cn("px-2.5 py-0.5 rounded font-mono font-black text-sm border", styles.border, styles.bg, styles.text)}>
                  {tier}
                </span>
                <span className="text-xs font-bold text-[#F0F3F6] uppercase tracking-wide">
                  {styles.label}
                </span>
                <span className="text-xs text-[#687887]">({items.length} Resonators)</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {items.map((item) => {
                  const isOwned = ownedIdSet.has(item.characterId);

                  return (
                    <div
                      key={item.characterId}
                      className={cn(
                        "rounded-[10px] border bg-[#151C25] p-4 shadow-sm flex flex-col justify-between gap-3 transition-colors",
                        isOwned ? "border-[#2B3946]" : "border-[#D6B66D]/40 bg-[#151C25]/90"
                      )}
                    >
                      <div>
                        {/* Top Meta Line */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative h-14 w-12 rounded-[4px] overflow-hidden border border-[#2B3946] bg-[#0D1117] shrink-0">
                              <AssetImage
                                catalogId={item.characterId}
                                kind="resonator"
                                slot="portrait"
                                itemName={item.name}
                                element={item.element}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h4 className="font-extrabold text-sm text-[#F0F3F6] truncate">
                                  {item.name}
                                </h4>
                                <ElementBadge element={item.element} size="sm" showLabel={false} />
                              </div>
                              <p className="text-[11px] text-[#A1AFBC] mt-0.5">
                                {item.rarity}★ {item.weaponType} · Investment: {item.investmentTier}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-[#D6B66D]/15 text-[#D6B66D] border border-[#D6B66D]/30">
                              {item.pullPriority}
                            </span>
                            {isOwned ? (
                              <span className="text-[10px] text-[#70C99B] font-mono font-bold flex items-center gap-1">
                                <Check className="h-3 w-3" /> In Roster
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#E5B76D] font-mono font-bold">
                                Missing
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Verdict / Evaluation */}
                        <p className="text-xs text-[#D8E1E8] leading-relaxed mt-3 bg-[#0D1117] p-2.5 rounded-[6px] border border-[#2B3946]/50">
                          {item.pullVerdict}
                        </p>
                      </div>

                      {/* Specs Tags */}
                      <div className="pt-2 border-t border-[#2B3946]/40 flex items-center justify-between text-[11px]">
                        <span className="text-[#687887]">
                          F2P: {item.f2pFriendly ? "Friendly" : "Demands Sig Weapon"}
                        </span>
                        <Link
                          to={`/resonators/${item.characterId.replace(/^resonator:/, "")}`}
                          className="text-[#54D6CF] hover:underline font-bold text-xs"
                        >
                          View Build Guide →
                        </Link>
                      </div>
                    </div>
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
