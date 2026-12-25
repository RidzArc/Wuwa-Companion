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

/** Icons on a lit (gold) circle. */
const ICON_FILTER = "brightness-[2] contrast-[1.1] saturate-[1.2]";
/**
 * Icons on a dark circle. The Kuro skill icons are near-black glyphs on transparent PNGs, and
 * brightness() cannot lighten black, so they are inverted to white (alpha is untouched).
 */
const ICON_IDLE = "invert opacity-90";

/** Circle styles: lit once the recommended level is reached, dim otherwise. */
const DONE_RING =
  "border-[#FFF0C8] bg-gradient-to-b from-[#FFF0C8] to-[#DDBF61] shadow-[0_0_22px_rgba(255,240,200,0.6)]";
const IDLE_RING = "border-[#4A3F31] bg-[#2A2318]";

export function ResonatorForteTab({ resonator, kuroGuide }: ResonatorForteTabProps) {
  const isOwned = Boolean(resonator && resonator.owned);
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

  // Current and target levels (only show player's level when owned)
  const getLevels = (type: string, defRec: number) => {
    const playerSkill = isOwned ? resonator?.kuroPlayerData?.skills?.find((s) => s.type === type) : undefined;
    const guideSkill = prioritySkills.find((s) => s.type === type);
    return {
      current: playerSkill?.currentLevel,
      recommended: guideSkill?.recommendLevel ?? (kuroGuide ? undefined : defRec),
    };
  };

  const normalLvl = getLevels("Normal Attack", 8);
  const skillLvl = getLevels("Resonance Skill", 10);
  const forteLvl = getLevels("Forte Circuit", 10);
  const libLvl = getLevels("Resonance Liberation", 8);
  const introLvl = getLevels("Intro Skill", 1);
  // A node "lights up" once the player's level has reached the recommended level (owned only).
  const isDone = (l: { current: number | undefined; recommended: number | undefined }) =>
    Boolean(l.current && l.recommended && l.current >= l.recommended);
  const sequence = isOwned ? Math.max(0, Math.min(6, resonator?.sequence ?? 0)) : 0;
  const resonanceChain = kuroGuide?.resonanceChain;

  // Skill detail modal
  const [skillModal, setSkillModal] = useState<SkillModalData | null>(null);

  function openSkillModal(
    skill: KuroSkillPriorityItem | KuroFixedSkillItem | KuroKeynoteSkillItem | null | undefined,
    extraType?: string
  ) {
    if (!skill) return;
    const playerSkill = isOwned ? resonator?.kuroPlayerData?.skills?.find((s) => s.type === skill.type) : undefined;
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
      <div className="space-y-6 border border-[#383832] bg-[#1B1B19] p-6 shadow-xl">
        {/* Header Title with Icon & Checkmark */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex h-5 w-5 items-center justify-center border border-[#DDBF61] text-[#DDBF61]">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-base font-bold text-[#FCEEE3]">Recommended Skill Upgrade Priority</h3>
            <div className="flex h-4 w-4 items-center justify-center border border-[#8C7A52] text-[#DDBF61]">
              <Check className="h-2.5 w-2.5 stroke-[2.5]" />
            </div>
          </div>

          {/* Divider with center diamond flourish */}
          <div className="relative flex w-full items-center justify-center py-1">
            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#383832] to-transparent" />
            <div className="absolute bg-[#1B1B19] px-2 text-xs text-[#8C7A52]">✦</div>
          </div>
        </div>

        {/* Tree Arch & Bullet Points Container */}
        <div className="grid grid-cols-1 items-center gap-8 py-4 lg:grid-cols-12">
          {/* Left / Center: Interactive SVG Arched Skill Tree */}
          <div className="relative flex min-h-[220px] flex-col items-center justify-center lg:col-span-8">
            {/* SVG Connecting Arch */}
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 600 220"
              fill="none"
              preserveAspectRatio="xMidYMid meet"
            >
              <path d="M 80 140 Q 300 10 520 140" stroke="#544736" strokeWidth="2.5" strokeDasharray="4 2" />
              <path d="M 230 110 L 260 170" stroke="#544736" strokeWidth="2" />
              <path d="M 370 110 L 340 170" stroke="#544736" strokeWidth="2" />
            </svg>

            {/* Tree Nodes Cluster */}
            <div className="relative z-10 flex w-full max-w-[560px] items-end justify-between px-2">
              {/* Node 1: Normal Attack */}
              <div onClick={() => openSkillModal(normalAtk)} className="group flex cursor-pointer flex-col items-center gap-2">
                <SkillNode
                  icon={normalAtk?.icon}
                  fallback={<Swords className="h-5 w-5 text-[#FCEEE3]" />}
                  level={
                    isOwned && normalLvl.current != null
                      ? normalLvl.recommended != null
                        ? `${normalLvl.current}/${normalLvl.recommended}`
                        : `Lv.${normalLvl.current}`
                      : normalLvl.recommended != null
                      ? `Rec. ${normalLvl.recommended}`
                      : "—"
                  }
                  done={isDone(normalLvl)}
                />
                <span className="text-center text-[11px] font-bold text-[#FCEEE3]">Normal Attack</span>
              </div>

              {/* Node 2: Resonance Skill */}
              <div
                onClick={() => openSkillModal(resonanceSkill)}
                className="group flex -translate-y-4 cursor-pointer flex-col items-center gap-2"
              >
                <SkillNode
                  icon={resonanceSkill?.icon}
                  fallback={<Zap className="h-5 w-5 text-[#FCEEE3]" />}
                  level={
                    isOwned && skillLvl.current != null
                      ? skillLvl.recommended != null
                        ? `${skillLvl.current}/${skillLvl.recommended}`
                        : `Lv.${skillLvl.current}`
                      : skillLvl.recommended != null
                      ? `Rec. ${skillLvl.recommended}`
                      : "—"
                  }
                  done={isDone(skillLvl)}
                />
                <span className="text-center text-[11px] font-bold text-[#FCEEE3]">Resonance Skill</span>
              </div>

              {/* Node 3: Forte Circuit (prominent double golden ring) */}
              <div
                onClick={() => openSkillModal(forteCircuit)}
                className="group flex -translate-y-9 cursor-pointer flex-col items-center gap-2"
              >
                <div
                  className={cn(
                    "relative flex h-16 w-16 items-center justify-center rounded-full border-2 transition-all group-hover:scale-105",
                    isDone(forteLvl) ? DONE_RING : IDLE_RING
                  )}
                >
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border",
                      isDone(forteLvl) ? "border-[#FFF0C8]/80" : "border-[#4A3F31]"
                    )}
                  >
                    {forteCircuit?.icon ? (
                      <img
                        src={forteCircuit.icon}
                        alt=""
                        className={cn("h-9 w-9 object-contain", isDone(forteLvl) ? ICON_FILTER : ICON_IDLE)}
                      />
                    ) : (
                      <Orbit className="h-6 w-6 text-[#DDBF61]" />
                    )}
                  </div>
                  <LevelBadge
                    level={
                      isOwned && forteLvl.current != null
                        ? forteLvl.recommended != null
                          ? `${forteLvl.current}/${forteLvl.recommended}`
                          : `Lv.${forteLvl.current}`
                        : forteLvl.recommended != null
                        ? `Rec. ${forteLvl.recommended}`
                        : "—"
                    }
                    done={isDone(forteLvl)}
                  />
                </div>
                <span className="text-center text-xs font-bold text-[#FCEEE3]">Forte Circuit</span>
              </div>

              {/* Node 4: Resonance Liberation */}
              <div
                onClick={() => openSkillModal(liberation)}
                className="group flex -translate-y-4 cursor-pointer flex-col items-center gap-2"
              >
                <SkillNode
                  icon={liberation?.icon}
                  fallback={<Flame className="h-5 w-5 text-[#FCEEE3]" />}
                  level={
                    isOwned && libLvl.current != null
                      ? libLvl.recommended != null
                        ? `${libLvl.current}/${libLvl.recommended}`
                        : `Lv.${libLvl.current}`
                      : libLvl.recommended != null
                      ? `Rec. ${libLvl.recommended}`
                      : "—"
                  }
                  done={isDone(libLvl)}
                />
                <span className="text-center text-[11px] font-bold text-[#FCEEE3]">Resonance Liberation</span>
              </div>

              {/* Node 5: Intro Skill (glowing golden circle) */}
              <div onClick={() => openSkillModal(introSkill)} className="group flex cursor-pointer flex-col items-center gap-2">
                <SkillNode
                  icon={introSkill?.icon}
                  fallback={<Eye className="h-5 w-5 text-[#FCEEE3]" />}
                  level={
                    isOwned && introLvl.current != null
                      ? introLvl.recommended != null
                        ? `${introLvl.current}/${introLvl.recommended}`
                        : `Lv.${introLvl.current}`
                      : introLvl.recommended != null
                      ? `Rec. ${introLvl.recommended}`
                      : "—"
                  }
                  done={isDone(introLvl)}
                />
                <span className="text-center text-[11px] font-bold text-[#FCEEE3]">Intro Skill</span>
              </div>
            </div>

            {/* Sub-branch nodes below (Outro Skill & Tune Break) */}
            <div className="z-10 mt-4 flex items-center gap-12">
              <SmallNode
                label="Outro Skill"
                icon={outroSkill?.icon}
                fallback={<Disc3 className="h-4 w-4 text-[#C1B9AE]" />}
                onClick={() => openSkillModal(outroSkill, "Outro Skill")}
              />
              <SmallNode
                label="Tune Break"
                icon={tuneBreak?.icon}
                fallback={<Shield className="h-4 w-4 text-[#C1B9AE]" />}
                onClick={() => openSkillModal(tuneBreak, "Tune Break")}
              />
            </div>
          </div>

          {/* Right: Bullet Points Priority List, from the player's synced Kuro data */}
          <div className="space-y-4 border-[#383832] pl-4 lg:col-span-4 lg:border-l">
            {prioritySkills.map((sk, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs font-semibold text-[#FCEEE3]">
                <span className="text-base text-[#DDBF61]">✦</span>
                <span>
                  Upgrade <span className="font-bold text-[#FCEEE3]">{sk.type}</span> to{" "}
                  <span className="font-bold text-[#FCEEE3]">Lv.{sk.recommendLevel}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* SECTION 2: Skill Upgrade Priority Chain */}
        <div className="space-y-3 border-t border-[#383832] pt-4">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold text-[#FCEEE3]">Skill Upgrade Priority</span>
            <span className="font-semibold text-[#929290]">Upgrade Inherent Skills first</span>
          </div>

          {/* Priority sequence with circular icons */}
          <div className="flex flex-wrap items-start gap-x-2 gap-y-3 py-1 text-xs">
            {/* Inherent Skills */}
            {fixedSkills.map((fs, idx) => (
              <ChainNode
                key={`fixed-${idx}`}
                label="Inherent Skill"
                icon={fs.icon}
                fallback={<Shield className="h-5 w-5 text-[#DDBF61]" />}
                onClick={() => openSkillModal(fs, "Inherent Skill")}
              />
            ))}

            <ChainArrow />

            {/* Sequence from Kuro guide */}
            {prioritySkills.map((sk: KuroSkillPriorityItem, sIdx: number, arr: KuroSkillPriorityItem[]) => (
              <div key={`priority-${sIdx}`} className="flex items-start gap-2">
                <ChainNode
                  label={sk.type}
                  icon={sk.icon}
                  fallback={<Zap className="h-5 w-5 text-[#DDBF61]" />}
                  onClick={() => openSkillModal(sk)}
                  bold
                />
                {sIdx < arr.length - 1 && <ChainArrow />}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 3: RESONANCE CHAIN / SEQUENCE */}
      <div className="space-y-5 border border-[#383832] bg-[#1B1B19] p-6 shadow-xl">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center border border-[#DDBF61] text-[#DDBF61]">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <h3 className="text-base font-bold text-[#FCEEE3]">Resonance Chain</h3>
            </div>
            <div className="border border-[#DDBF61]/40 bg-[#DDBF61]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#DDBF61]">
              Owned S{sequence}
            </div>
          </div>
          <div className="relative flex w-full items-center justify-center py-1">
            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#383832] to-transparent" />
            <div className="absolute bg-[#1B1B19] px-2 text-xs text-[#8C7A52]">✦</div>
          </div>
          {resonanceChain?.recommendDescriptionHtml && (
            <div
              className="text-[12px] leading-relaxed text-[#C1B9AE] [&_*]:!text-inherit [&_br]:leading-relaxed [&_p]:m-0"
              dangerouslySetInnerHTML={{
                // The official HTML carries its own inline colours (made for a light UI, some are near-black),
                // so strip them and let our text colour apply to every line.
                __html: DOMPurify.sanitize(resonanceChain.recommendDescriptionHtml, {
                  FORBID_ATTR: ["style", "color", "class"],
                }),
              }}
            />
          )}
        </div>

        {resonanceChain?.chains?.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {resonanceChain.chains.map((chain) => {
              const unlocked = sequence >= chain.sequence;
              return (
                <div
                  key={chain.sequence}
                  className={cn(
                    "border p-3.5 transition-colors",
                    unlocked ? "border-[#DDBF61]/40 bg-[#211B13]" : "border-[#383832] bg-[#1B1B19] opacity-75"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold",
                        unlocked
                          ? "border-[#DDBF61] bg-[#2A2318] text-[#DDBF61] shadow-[0_0_10px_rgba(214,182,109,0.25)]"
                          : "border-[#4A3F31] bg-[#201B16] text-[#929290]"
                      )}
                    >
                      S{chain.sequence}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("text-sm font-bold", unlocked ? "text-[#FCEEE3]" : "text-[#C1B9AE]")}>
                          {chain.name}
                        </span>
                        {chain.isRecommended && (
                          <span className="border border-[#DDBF61]/30 bg-[#DDBF61]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#DDBF61]">
                            Recommended
                          </span>
                        )}
                        <span
                          className={cn(
                            "border px-1.5 py-0.5 text-[10px] font-semibold",
                            unlocked
                              ? "border-[#70C99B]/30 bg-[#70C99B]/10 text-[#70C99B]"
                              : "border-[#4A3F31] bg-[#2A2318] text-[#929290]"
                          )}
                        >
                          {unlocked ? "Unlocked" : "Locked"}
                        </span>
                      </div>
                      <p className="whitespace-pre-line text-[12px] leading-relaxed text-[#C1B9AE]">{chain.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="border border-dashed border-[#383832] bg-[#1B1B19] p-4 text-sm text-[#929290]">
            No official resonance chain data available for this resonator yet.
          </div>
        )}
      </div>

      {/* Skill Detail Modal */}
      <Dialog
        open={!!skillModal}
        onOpenChange={(open) => {
          if (!open) setSkillModal(null);
        }}
      >
        <DialogContent className="max-w-md overflow-hidden border-[#383832] bg-[#1B1B19] p-0">
          <DialogTitle className="sr-only">{skillModal?.name || "Skill Detail"}</DialogTitle>
          <DialogDescription className="sr-only">Details for {skillModal?.name || "this skill"}</DialogDescription>
          {skillModal && (
            <div className="flex flex-col">
              {/* Header with icon and name */}
              <div className="flex items-center gap-4 bg-gradient-to-b from-[#221C14] to-[#1B1B19] px-5 pb-4 pt-5">
                <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full border-2 border-[#DDBF61] bg-[#2A2318] shadow-[0_0_12px_rgba(214,182,109,0.3)]">
                  {skillModal.icon ? (
                    <img src={skillModal.icon} alt="" className={cn("h-10 w-10 object-contain", ICON_IDLE)} />
                  ) : (
                    <Zap className="h-6 w-6 text-[#DDBF61]" />
                  )}
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="truncate text-base font-bold text-[#FCEEE3]">{skillModal.name}</h3>
                  <div className="flex items-center gap-2">
                    <span className="border border-[#4A3F31] bg-[#2A2318] px-2 py-0.5 text-[11px] font-semibold text-[#DDBF61]">
                      {skillModal.type}
                    </span>
                    {skillModal.recommendLevel != null && (
                      <span className="border border-[#383832] bg-[#242421] px-2 py-0.5 font-mono text-[11px] font-bold text-[#DDBF61]">
                        {skillModal.currentLevel != null
                          ? `Lv.${skillModal.currentLevel} → ${skillModal.recommendLevel}`
                          : `Rec. Lv.${skillModal.recommendLevel}`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="h-[1px] bg-gradient-to-r from-transparent via-[#383832] to-transparent" />

              {/* Description body */}
              <div className="max-h-[300px] overflow-y-auto px-5 py-4">
                {skillModal.description ? (
                  <p className="whitespace-pre-line text-[12px] leading-relaxed text-[#C1B9AE]">{skillModal.description}</p>
                ) : (
                  <p className="text-[12px] italic text-[#929290]">No detailed description available for this skill.</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Small "6/10" pill that sits on the bottom edge of a skill circle. */
function LevelBadge({ level, done }: { level: string; done?: boolean }) {
  return (
    <span
      className={cn(
        "absolute -bottom-2 whitespace-nowrap rounded-full border bg-[#26201A] px-1.5 py-px font-mono text-[9px] font-bold",
        done ? "border-[#DDBF61] text-[#DDBF61]" : "border-[#524534] text-[#C1B9AE]"
      )}
    >
      {level}
    </span>
  );
}

/** Circular skill node for the tree. */
function SkillNode({
  icon,
  fallback,
  level,
  done,
}: {
  icon?: string;
  fallback: React.ReactNode;
  level: string;
  done?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex h-14 w-14 items-center justify-center rounded-full border-2 transition-all group-hover:scale-105",
        done ? DONE_RING : cn(IDLE_RING, "group-hover:border-[#DDBF61]")
      )}
    >
      {icon ? (
        <img src={icon} alt="" className={cn("h-10 w-10 object-contain", done ? ICON_FILTER : ICON_IDLE)} />
      ) : (
        fallback
      )}
      <LevelBadge level={level} done={done} />
    </div>
  );
}

/** Smaller circular node under the arch (Outro Skill, Tune Break). */
function SmallNode({
  label,
  icon,
  fallback,
  onClick,
}: {
  label: string;
  icon?: string;
  fallback: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <div onClick={onClick} className="group flex cursor-pointer flex-col items-center gap-1 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#4A3F31] bg-[#1C1814] transition-all group-hover:scale-105 group-hover:border-[#DDBF61]">
        {icon ? <img src={icon} alt="" className={cn("h-7 w-7 object-contain", ICON_IDLE)} /> : fallback}
      </div>
      <span className="text-[10px] text-[#C1B9AE] transition-colors group-hover:text-[#FCEEE3]">{label}</span>
    </div>
  );
}

/** Circular node used in the "Skill Upgrade Priority" chain. */
function ChainNode({
  label,
  icon,
  fallback,
  onClick,
  bold,
}: {
  label: string;
  icon?: string;
  fallback: React.ReactNode;
  onClick: () => void;
  bold?: boolean;
}) {
  return (
    <div onClick={onClick} className="group flex w-[72px] cursor-pointer flex-col items-center gap-1 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#4A3F31] bg-[#2A2318] transition-all group-hover:scale-105 group-hover:border-[#DDBF61]">
        {icon ? <img src={icon} alt="" className={cn("h-8 w-8 object-contain", ICON_IDLE)} /> : fallback}
      </div>
      <span
        className={cn(
          "text-[10px] leading-tight transition-colors",
          bold ? "font-bold text-[#FCEEE3] group-hover:text-[#DDBF61]" : "text-[#C1B9AE] group-hover:text-[#FCEEE3]"
        )}
      >
        {label}
      </span>
    </div>
  );
}

function ChainArrow() {
  return <span className="mt-2.5 text-sm font-bold text-[#929290]">&gt;</span>;
}
