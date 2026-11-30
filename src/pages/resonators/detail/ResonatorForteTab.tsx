import { useState } from "react";
import DOMPurify from "dompurify";
import { Check, Sparkles, Shield, Zap, Swords, Flame, Eye, Orbit, Disc3 } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ResonatorInstance } from "@/domain/types";
import type {
  KuroResonatorGuide,
  KuroSkillPriorityItem,
  KuroFixedSkillItem,
  KuroKeynoteSkillItem,
} from "@/services/kuroGuideService";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/Dialog";

export interface ResonatorForteTabProps {
  resonator?: ResonatorInstance;
  kuroGuide?: KuroResonatorGuide;
}

type SkillModalData = {
  name: string;
  type: string;
  icon?: string;
  description?: string;
  recommendLevel?: number;
  currentLevel?: number;
};

export function ResonatorForteTab({ resonator, kuroGuide }: ResonatorForteTabProps) {
  const prioritySkills = kuroGuide?.skills?.priorityOrder || [];
  const fixedSkills = kuroGuide?.skills?.fixedSkills || [];
  const keynoteSkills = kuroGuide?.skills?.keynoteSkills || [];

  // Match specific skill by type
  const normalAtk = prioritySkills.find((s) => s.type === "Normal Attack");
  const resonanceSkill = prioritySkills.find((s) => s.type === "Resonance Skill");
  const forteCircuit = prioritySkills.find((s) => s.type === "Forte Circuit");
  const liberation = prioritySkills.find((s) => s.type === "Resonance Liberation");
  const introSkill = prioritySkills.find((s) => s.type === "Intro Skill");
  const outroSkill = keynoteSkills.find((s) => s.type === "Outro Skill");
  const tuneBreak = keynoteSkills.find((s) => s.type.includes("Tune Break"));

  // Current and target levels (using player's actual Kuro data or fallback)
  const getLevels = (type: string, defCur: number, defRec: number) => {
    const playerSkill = resonator?.kuroPlayerData?.skills?.find((s) => s.type === type);
    const guideSkill = prioritySkills.find((s) => s.type === type);
    return {
      current: playerSkill?.currentLevel ?? defCur,
      recommended: guideSkill?.recommendLevel ?? defRec,
    };
  };

  const normalLvl = getLevels("Normal Attack", 6, 8);
  const skillLvl = getLevels("Resonance Skill", 6, 10);
  const forteLvl = getLevels("Forte Circuit", 10, 10);
  const libLvl = getLevels("Resonance Liberation", 6, 8);
  const introLvl = getLevels("Intro Skill", 6, 1);
  const sequence = Math.max(0, Math.min(6, resonator?.sequence ?? 0));
  const resonanceChain = kuroGuide?.resonanceChain;

  // Skill detail modal
  const [skillModal, setSkillModal] = useState<SkillModalData | null>(null);

  function openSkillModal(skill: KuroSkillPriorityItem | KuroFixedSkillItem | KuroKeynoteSkillItem | null | undefined, extraType?: string) {
    if (!skill) return;
    const playerSkill = resonator?.kuroPlayerData?.skills?.find((s) => s.type === skill.type);
    const guideSkill = prioritySkills.find((s) => s.type === skill.type);
    setSkillModal({
      name: skill.name,
      type: extraType || skill.type,
      icon: skill.icon,
      description: "description" in skill ? (skill as KuroSkillPriorityItem).description : undefined,
      recommendLevel: guideSkill?.recommendLevel,
      currentLevel: playerSkill?.currentLevel,
    });
  }

  return (
    <div className="space-y-6">
      {/* SECTION 1: RECOMMENDED SKILL UPGRADE PRIORITY CARD */}
      <div className="rounded-[10px] border border-[#3A3226] bg-[#161412] p-6 shadow-xl space-y-6">
        {/* Header Title with Icon & Checkmark */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded-[4px] border border-[#C8AA6E] flex items-center justify-center text-[#C8AA6E]">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-base font-bold text-[#E8DFD1]">
              Recommended Skill Upgrade Priority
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

        {/* Tree Arch & Bullet Points Container */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-4">
          {/* Left / Center: Interactive SVG Arched Skill Tree */}
          <div className="lg:col-span-8 flex flex-col items-center justify-center relative min-h-[220px]">
            {/* SVG Connecting Arch */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 600 220"
              fill="none"
              preserveAspectRatio="xMidYMid meet"
            >
              {/* Main Connecting Arch */}
              <path
                d="M 80 140 Q 300 10 520 140"
                stroke="#544736"
                strokeWidth="2.5"
                strokeDasharray="4 2"
              />
              {/* Branch connecting to Outro & Tune Break */}
              <path
                d="M 230 110 L 260 170"
                stroke="#544736"
                strokeWidth="2"
              />
              <path
                d="M 370 110 L 340 170"
                stroke="#544736"
                strokeWidth="2"
              />
            </svg>

            {/* Tree Nodes Cluster */}
            <div className="relative z-10 w-full max-w-[560px] flex justify-between items-end px-2">
              {/* Node 1: Normal Attack */}
              <div
                onClick={() => openSkillModal(normalAtk)}
                className="flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <SkillNode
                  icon={normalAtk?.icon}
                  fallback={<Swords className="h-5 w-5 text-[#E8DFD1]" />}
                  level={`${normalLvl.current}/${normalLvl.recommended}`}
                  active={false}
                />
                <span className="text-[11px] font-bold text-[#E8DFD1] text-center">
                  Normal Attack
                </span>
              </div>

              {/* Node 2: Resonance Skill */}
              <div
                onClick={() => openSkillModal(resonanceSkill)}
                className="flex flex-col items-center gap-1.5 -translate-y-4 cursor-pointer group"
              >
                <SkillNode
                  icon={resonanceSkill?.icon}
                  fallback={<Zap className="h-5 w-5 text-[#E8DFD1]" />}
                  level={`${skillLvl.current}/${skillLvl.recommended}`}
                  active={false}
                />
                <span className="text-[11px] font-bold text-[#E8DFD1] text-center">
                  Resonance Skill
                </span>
              </div>

              {/* Node 3: Forte Circuit (Prominent Center double golden ring) */}
              <div
                onClick={() => openSkillModal(forteCircuit)}
                className="flex flex-col items-center gap-1.5 -translate-y-9 cursor-pointer group"
              >
                <div className="relative h-16 w-16 rounded-full border-2 border-[#D6B66D] bg-[#2A2318] flex items-center justify-center transition-all group-hover:scale-105 shadow-[0_0_16px_rgba(214,182,109,0.4)]">
                  <div className="h-12 w-12 rounded-full border border-[#F5E0A0] flex items-center justify-center">
                    {forteCircuit?.icon ? (
                      <img src={forteCircuit.icon} alt="" className="h-9 w-9 object-contain brightness-[2] contrast-[1.1] saturate-[1.2]" />
                    ) : (
                      <Orbit className="h-6 w-6 text-[#D6B66D]" />
                    )}
                  </div>
                  <span className="absolute -bottom-1.5 px-2 py-0.2 rounded-full text-[10px] font-mono font-bold bg-[#26201A] border border-[#8C7A52] text-[#D6B66D]">
                    {forteLvl.current}/{forteLvl.recommended}
                  </span>
                </div>
                <span className="text-xs font-bold text-[#F5E0A0] text-center">
                  Forte Circuit
                </span>
              </div>

              {/* Node 4: Resonance Liberation */}
              <div
                onClick={() => openSkillModal(liberation)}
                className="flex flex-col items-center gap-1.5 -translate-y-4 cursor-pointer group"
              >
                <SkillNode
                  icon={liberation?.icon}
                  fallback={<Flame className="h-5 w-5 text-[#E8DFD1]" />}
                  level={`${libLvl.current}/${libLvl.recommended}`}
                  active={false}
                />
                <span className="text-[11px] font-bold text-[#E8DFD1] text-center">
                  Resonance Liberation
                </span>
              </div>

              {/* Node 5: Intro Skill (Glowing Golden Circle) */}
              <div
                onClick={() => openSkillModal(introSkill)}
                className="flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <div className="relative h-14 w-14 rounded-full border-2 bg-gradient-to-b from-[#FFF0C8] to-[#D6B66D] flex items-center justify-center transition-all group-hover:scale-105 shadow-[0_0_16px_rgba(255,240,200,0.5)]">
                  {introSkill?.icon ? (
                    <img src={introSkill.icon} alt="" className="h-10 w-10 object-contain brightness-[2] contrast-[1.1]" />
                  ) : (
                    <Eye className="h-5 w-5 text-[#161412]" />
                  )}
                  <span className="absolute -bottom-1.5 px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold bg-[#26201A] border border-[#524534] text-[#D6B66D]">
                    {introLvl.current}/{introLvl.recommended}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#E8DFD1] text-center">
                  Intro Skill
                </span>
              </div>
            </div>

            {/* Sub-Branch Nodes Below (Outro Skill & Tune Break) */}
            <div className="flex items-center gap-12 mt-4 z-10">
              <div
                onClick={() => openSkillModal(outroSkill, "Outro Skill")}
                className="flex flex-col items-center gap-1 text-center cursor-pointer group"
              >
                <div className="h-10 w-10 rounded-full border border-[#4A3F31] bg-[#1C1814] flex items-center justify-center transition-all group-hover:scale-105 group-hover:border-[#D6B66D]">
                  {outroSkill?.icon ? (
                    <img src={outroSkill.icon} alt="" className="h-7 w-7 object-contain brightness-[2] contrast-[1.1] saturate-[1.2]" />
                  ) : (
                    <Disc3 className="h-4 w-4 text-[#A1AFBC]" />
                  )}
                </div>
                <span className="text-[10px] text-[#A1AFBC] group-hover:text-[#E8DFD1] transition-colors">Outro Skill</span>
              </div>

              <div
                onClick={() => openSkillModal(tuneBreak, "Tune Break")}
                className="flex flex-col items-center gap-1 text-center cursor-pointer group"
              >
                <div className="h-10 w-10 rounded-full border border-[#4A3F31] bg-[#1C1814] flex items-center justify-center transition-all group-hover:scale-105 group-hover:border-[#D6B66D]">
                  {tuneBreak?.icon ? (
                    <img src={tuneBreak.icon} alt="" className="h-7 w-7 object-contain brightness-[2] contrast-[1.1] saturate-[1.2]" />
                  ) : (
                    <Shield className="h-4 w-4 text-[#A1AFBC]" />
                  )}
                </div>
                <span className="text-[10px] text-[#A1AFBC] group-hover:text-[#E8DFD1] transition-colors">Tune Break</span>
              </div>
            </div>
          </div>

          {/* Right: Bullet Points Priority List — from player's synced Kuro data */}
          <div className="lg:col-span-4 space-y-4 pl-4 lg:border-l border-[#2E281F]">
            {prioritySkills.map((sk, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs font-semibold text-[#F0EDE8]">
                <span className="text-[#C8AA6E] text-base">✦</span>
                <span>
                  Upgrade <span className="text-[#F5E0A0] font-bold">{sk.type}</span> to{" "}
                  <span className="text-[#F5E0A0] font-bold">Lv.{sk.recommendLevel}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* SECTION 2: Skill Upgrade Priority Chain */}
        <div className="pt-4 border-t border-[#2E281F] space-y-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold text-[#F0EDE8]">Skill Upgrade Priority</span>
            <span className="font-semibold text-[#8C806F]">Upgrade Inherent Skills first</span>
          </div>

          {/* Priority Horizontal Sequence with real circular icons */}
          <div className="flex flex-wrap items-center gap-3 text-xs overflow-x-auto py-1">
            {/* Inherent Skills */}
            {fixedSkills.map((fs, idx) => (
              <div
                key={`fixed-${idx}`}
                onClick={() => openSkillModal(fs, "Inherent Skill")}
                className="flex flex-col items-center gap-1 cursor-pointer group"
              >
                <div className="h-10 w-10 rounded-full bg-[#2A2318] border border-[#4A3F31] flex items-center justify-center transition-all group-hover:scale-105 group-hover:border-[#D6B66D]">
                  {fs.icon ? (
                    <img src={fs.icon} alt="" className="h-7 w-7 object-contain brightness-[2] contrast-[1.1] saturate-[1.2]" />
                  ) : (
                    <Shield className="h-5 w-5 text-[#C8AA6E]" />
                  )}
                </div>
                <span className="text-[10px] text-[#A1AFBC] group-hover:text-[#E8DFD1] transition-colors">Inherent Skill</span>
              </div>
            ))}

            <span className="text-[#8C806F] font-bold text-sm mx-1">&gt;</span>

            {/* Sequence from Kuro guide */}
            {prioritySkills.map((sk: KuroSkillPriorityItem, sIdx: number, arr: KuroSkillPriorityItem[]) => (
              <div key={`priority-${sIdx}`} className="flex items-center gap-3">
                <div
                  onClick={() => openSkillModal(sk)}
                  className="flex flex-col items-center gap-1 cursor-pointer group"
                >
                  <div className="h-10 w-10 rounded-full bg-[#2A2318] border border-[#4A3F31] flex items-center justify-center transition-all group-hover:scale-105 group-hover:border-[#D6B66D]">
                    {sk.icon ? (
                      <img src={sk.icon} alt="" className="h-7 w-7 object-contain brightness-[2] contrast-[1.1] saturate-[1.2]" />
                    ) : (
                      <Zap className="h-5 w-5 text-[#D6B66D]" />
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-[#F0EDE8] group-hover:text-[#D6B66D] transition-colors">{sk.type}</span>
                </div>
                {sIdx < arr.length - 1 && (
                  <span className="text-[#8C806F] font-bold text-sm mx-1">&gt;</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 2: RESONANCE CHAIN / SEQUENCE */}
      <div className="rounded-[10px] border border-[#3A3226] bg-[#161412] p-6 shadow-xl space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="h-5 w-5 rounded-[4px] border border-[#C8AA6E] flex items-center justify-center text-[#C8AA6E]">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <h3 className="text-base font-bold text-[#E8DFD1]">Resonance Chain</h3>
            </div>
            <div className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full border border-[#D6B66D]/40 bg-[#D6B66D]/10 text-[#D6B66D]">
              Owned S{sequence}
            </div>
          </div>
          <div className="relative flex items-center justify-center w-full py-1">
            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#4A4031] to-transparent" />
            <div className="absolute px-2 bg-[#161412] text-[#8C7A52] text-xs">✦</div>
          </div>
          {resonanceChain?.recommendDescriptionHtml && (
            <div
              className="text-[12px] text-[#C4B99A] leading-relaxed [&_p]:m-0 [&_br]:leading-relaxed"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(resonanceChain.recommendDescriptionHtml) }}
            />
          )}
        </div>

        {resonanceChain?.chains?.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {resonanceChain.chains.map((chain) => {
              const unlocked = sequence >= chain.sequence;
              return (
                <div
                  key={chain.sequence}
                  className={cn(
                    "rounded-[8px] border p-3.5 transition-colors",
                    unlocked
                      ? "border-[#D6B66D]/40 bg-[#211B13]"
                      : "border-[#3A3226] bg-[#1A1612] opacity-75"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "h-10 w-10 shrink-0 rounded-full border flex items-center justify-center font-mono text-xs font-bold",
                        unlocked
                          ? "border-[#D6B66D] bg-[#2A2318] text-[#D6B66D] shadow-[0_0_10px_rgba(214,182,109,0.25)]"
                          : "border-[#4A3F31] bg-[#201B16] text-[#8C806F]"
                      )}
                    >
                      S{chain.sequence}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={cn("text-sm font-bold", unlocked ? "text-[#F0EDE8]" : "text-[#A1AFBC]")}>
                          {chain.name}
                        </span>
                        {chain.isRecommended && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#54D6CF]/15 text-[#54D6CF] border border-[#54D6CF]/30 font-semibold">
                            Recommended
                          </span>
                        )}
                        <span className={cn(
                          "text-[10px] px-1.5 py-0.5 rounded-full border font-semibold",
                          unlocked
                            ? "bg-[#7FD68C]/10 text-[#7FD68C] border-[#7FD68C]/30"
                            : "bg-[#2A2318] text-[#8C806F] border-[#4A3F31]"
                        )}>
                          {unlocked ? "Unlocked" : "Locked"}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#C4B99A] leading-relaxed whitespace-pre-line">
                        {chain.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[8px] border border-dashed border-[#3A3226] bg-[#1A1612] p-4 text-sm text-[#8C806F]">
            No official resonance chain data available for this resonator yet.
          </div>
        )}
      </div>

      {/* Skill Detail Modal (Kuro-style) */}
      <Dialog open={!!skillModal} onOpenChange={(open) => { if (!open) setSkillModal(null); }}>
        <DialogContent className="max-w-md rounded-[12px] border-[#3A3226] bg-[#1A1612] p-0 overflow-hidden">
          <DialogTitle className="sr-only">
            {skillModal?.name || "Skill Detail"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Details for {skillModal?.name || "this skill"}
          </DialogDescription>
          {skillModal && (
            <div className="flex flex-col">
              {/* Header with icon and name */}
              <div className="flex items-center gap-4 px-5 pt-5 pb-4 bg-gradient-to-b from-[#221C14] to-[#1A1612]">
                <div className="h-14 w-14 rounded-full border-2 border-[#D6B66D] bg-[#2A2318] flex items-center justify-center flex-shrink-0 shadow-[0_0_12px_rgba(214,182,109,0.3)]">
                  {skillModal.icon ? (
                    <img src={skillModal.icon} alt="" className="h-10 w-10 object-contain brightness-[2] contrast-[1.1]" />
                  ) : (
                    <Zap className="h-6 w-6 text-[#D6B66D]" />
                  )}
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <h3 className="text-base font-bold text-[#F0EDE8] truncate">
                    {skillModal.name}
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#2A2318] text-[#C8AA6E] border border-[#4A3F31] font-semibold">
                      {skillModal.type}
                    </span>
                    {skillModal.recommendLevel != null && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#1C2632] text-[#54D6CF] border border-[#2B3946] font-mono font-bold">
                        {skillModal.currentLevel != null
                          ? `Lv.${skillModal.currentLevel} → ${skillModal.recommendLevel}`
                          : `Rec. Lv.${skillModal.recommendLevel}`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Divider */}
              <div className="h-[1px] bg-gradient-to-r from-transparent via-[#3A3226] to-transparent" />

              {/* Description body */}
              <div className="px-5 py-4 max-h-[300px] overflow-y-auto">
                {skillModal.description ? (
                  <p className="text-[12px] text-[#C4B99A] leading-relaxed whitespace-pre-line">
                    {skillModal.description}
                  </p>
                ) : (
                  <p className="text-[12px] text-[#687887] italic">
                    No detailed description available for this skill.
                  </p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Reusable skill node circle for the tree */
function SkillNode({
  icon,
  fallback,
  level,
  active,
}: {
  icon?: string;
  fallback: React.ReactNode;
  level: string;
  active: boolean;
}) {
  return (
    <div
      className={cn(
        "relative h-14 w-14 rounded-full border-2 bg-[#2A2318] flex items-center justify-center transition-all group-hover:scale-105",
        active
          ? "border-[#D6B66D] shadow-[0_0_12px_rgba(214,182,109,0.5)]"
          : "border-[#4A3F31] group-hover:border-[#D6B66D]"
      )}
    >
      {icon ? (
        <img src={icon} alt="" className="h-10 w-10 object-contain brightness-[2] contrast-[1.1] saturate-[1.2]" />
      ) : (
        fallback
      )}
      <span className="absolute -bottom-1.5 px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold bg-[#26201A] border border-[#524534] text-[#D6B66D]">
        {level}
      </span>
    </div>
  );
}
