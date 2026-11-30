import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService } from "@/services/prydwenService";
import { accountDb } from "@/data/db/accountDb";
import { cn } from "@/lib/cn";

export function TeamTierListPage() {
  const [teamData] = useState(() => prydwenService.getTeamTierList());
  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId));

  return (
    <PageContainer maxWidth="wide">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2B3946] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl md:text-2xl font-extrabold text-[#F0F3F6] tracking-tight">
              Prydwen Team Compositions Tier List
            </h1>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-[#D6B66D]/15 text-[#D6B66D] border border-[#D6B66D]/30 uppercase">
              Meta v{teamData.version}
            </span>
          </div>
          <p className="text-xs text-[#A1AFBC] mt-0.5">
            Optimal 3-Resonator meta rotations, teamwide synergies, and substitute pairings.
          </p>
        </div>
      </div>

      {/* TEAMS LIST */}
      <div className="space-y-6">
        {teamData.teams.map((team) => {
          // Check how many of the 3 members player owns
          const ownedMembersCount = team.slots.filter((s) => ownedIdSet.has(s.characterId)).length;

          return (
            <div
              key={team.id}
              className="rounded-[10px] border border-[#2B3946] bg-[#151C25] p-5 shadow-md space-y-4 hover:border-[#54D6CF]/50 transition-colors"
            >
              {/* Team Top Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2B3946]/50 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-0.5 rounded font-mono font-black text-xs border border-[#D6B66D] bg-[#D6B66D]/15 text-[#D6B66D]">
                    {team.tier}
                  </span>
                  <h3 className="font-extrabold text-base text-[#F0F3F6]">
                    {team.name}
                  </h3>
                  <ElementBadge element={team.elementFocus} size="sm" />
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-xs font-mono">
                    <span className="text-[#687887]">Synergy: </span>
                    <span className="text-[#54D6CF] font-bold">{team.synergyScore}/100</span>
                  </div>

                  {/* Account Owned Indicator */}
                  <div className="text-xs font-mono">
                    {ownedMembersCount === 3 ? (
                      <span className="px-2 py-0.5 rounded bg-[#70C99B]/15 text-[#70C99B] border border-[#70C99B]/30 font-bold flex items-center gap-1 text-[10px]">
                        <CheckCircle2 className="h-3 w-3" /> Full Team Acquired
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-[#1C2632] text-[#A1AFBC] border border-[#2B3946] text-[10px]">
                        {ownedMembersCount}/3 Acquired
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 3-MEMBER SLOTS ROW */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {team.slots.map((slot, idx) => {
                  const isOwned = ownedIdSet.has(slot.characterId);

                  return (
                    <div
                      key={slot.characterId}
                      className={cn(
                        "p-3 rounded-[8px] border bg-[#0D1117] flex items-center gap-3 relative overflow-hidden",
                        isOwned ? "border-[#2B3946]" : "border-[#2B3946]/50 opacity-85"
                      )}
                    >
                      {/* Slot Order Badge */}
                      <span className="absolute top-1.5 right-2 text-[9px] font-mono text-[#687887]">
                        Slot {idx + 1} · {slot.role}
                      </span>

                      {/* Character Thumbnail */}
                      <div className="relative h-14 w-12 rounded-[4px] overflow-hidden border border-[#2B3946] bg-[#151C25] shrink-0">
                        <AssetImage
                          catalogId={slot.characterId}
                          kind="resonator"
                          slot="portrait"
                          itemName={slot.name}
                          element={slot.element}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      {/* Meta */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-bold text-xs text-[#F0F3F6] truncate">
                            {slot.name}
                          </h4>
                          <ElementBadge element={slot.element} size="sm" showLabel={false} />
                        </div>
                        <p className="text-[10px] text-[#D6B66D] font-mono mt-0.5">
                          Rec. Sequence: {slot.sequenceRecommendation}
                        </p>
                        {slot.spares && slot.spares.length > 0 && (
                          <p className="text-[9px] text-[#A1AFBC] truncate mt-0.5">
                            Alt: {slot.spares.map((s) => s.name).join(", ")}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Rotation & Strengths */}
              <div className="rounded-[6px] border border-[#2B3946]/50 bg-[#111720] p-3 text-xs space-y-2">
                <div>
                  <span className="text-[#687887] font-bold font-mono uppercase text-[10px] block mb-0.5">
                    Recommended Rotation Cycle:
                  </span>
                  <p className="text-[#D8E1E8] leading-relaxed">
                    {team.rotationSummary}
                  </p>
                </div>

                <div className="pt-1.5 border-t border-[#2B3946]/30 flex flex-wrap gap-2">
                  {team.strengths.map((str, sIdx) => (
                    <span
                      key={sIdx}
                      className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[#1C2632] border border-[#54D6CF]/25 text-[#A1AFBC]"
                    >
                      <Sparkles className="h-2.5 w-2.5 text-[#54D6CF]" />
                      <span>{str}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </PageContainer>
  );
}
