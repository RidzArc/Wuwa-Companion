import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronDown, Users, X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { CountUp } from "@/components/ui/CountUp";
import { ITEM_MOTION, TRANSITION } from "@/lib/motion";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService } from "@/services/prydwenService";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import type { ElementType } from "@/domain/types";
import { accountDb } from "@/data/db/accountDb";
import { ELEMENT_COLOR } from "@/pages/resonators/stage/stageUtils";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ data */

const TIER_ORDER = ["T0", "T0.5", "T1", "T1.5", "T2", "T3", "T4"] as const;
type TeamTier = (typeof TIER_ORDER)[number];

const TIER_STYLES: Record<TeamTier, { label: string; note: string; color: string; filled: boolean }> = {
  T0: { label: "Apex compositions", note: "Define the meta", color: "#ddbf61", filled: true },
  "T0.5": { label: "Top competitive", note: "Exceptional performance", color: "#ddbf61", filled: false },
  T1: { label: "Strong compositions", note: "Reliable endgame teams", color: "#c1b9ae", filled: false },
  "T1.5": { label: "Solid choices", note: "High capability", color: "#c1b9ae", filled: false },
  T2: { label: "Viable / Alternative", note: "Good performance", color: "#929290", filled: false },
  T3: { label: "Niche / Legacy", note: "Requires heavy investment", color: "#777770", filled: false },
  T4: { label: "Entry level", note: "Baseline options", color: "#555550", filled: false },
};

const ELEMENTS: ElementType[] = ["Glacio", "Fusion", "Electro", "Aero", "Spectro", "Havoc"];

const TEAM_MODES = [
  {
    id: "toa",
    label: "Tower of Adversity",
    bgImage: "https://cdn.prydwen.gg/images/wuthering-waves/teams/team_hiyuki.webp",
  },
  {
    id: "whiwa",
    label: "Whimpering Wastes",
    bgImage: "https://cdn.prydwen.gg/images/ww/bannners/1793981273459-d4b1ecabfc124354610e11f3dd84feaf.webp",
  },
] as const;

type TeamMode = (typeof TEAM_MODES)[number]["id"];

/* ------------------------------------------------------------ primitives */

function FilterLabel({ children }: { children: string }) {
  return (
    <span className="w-16 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#929290]">
      {children}
    </span>
  );
}

function SynergyMeter({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  return (
    <div className="flex items-center gap-2.5" title={`Synergy ${score}/100`}>
      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929290]">Synergy</span>
      <div className="h-1 w-24 bg-[#383832]">
        {/* Fills from the left the first time the card scrolls into view. */}
        <m.div
          className="h-full bg-[#ddbf61]"
          initial={{ width: 0 }}
          whileInView={{ width: `${clamped}%` }}
          viewport={{ once: true }}
          transition={{ ...TRANSITION.slow, duration: 0.7, delay: 0.15 }}
        />
      </div>
      <span className="font-mono text-xs font-semibold tabular-nums text-[#ddbf61]">{score}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

export function TeamTierListPage() {
  const [teamData] = useState(() => prydwenService.getTeamTierList());
  const [selectedMode, setSelectedMode] = useState<TeamMode>("toa");
  const [selectedElement, setSelectedElement] = useState<ElementType | "all">("all");
  const [runnableOnly, setRunnableOnly] = useState(false);
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = useMemo(
    () => new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId)),
    [ownedResonators]
  );

  const isComplete = (slots: { characterId: string }[]) => slots.every((s) => ownedIdSet.has(s.characterId));

  const activeTeams = useMemo(() => {
    if (teamData.modes?.[selectedMode]?.teams?.length) {
      return teamData.modes[selectedMode].teams;
    }
    return teamData.teams;
  }, [teamData, selectedMode]);

  const filteredTeams = useMemo(
    () =>
      activeTeams.filter(
        (t) =>
          (selectedElement === "all" || t.elementFocus === selectedElement) &&
          (!runnableOnly || t.slots.every((s) => ownedIdSet.has(s.characterId)))
      ),
    [activeTeams, selectedElement, runnableOnly, ownedIdSet]
  );

  const teamsByTier = useMemo(
    () => TIER_ORDER.map((tier) => ({ tier, teams: filteredTeams.filter((t) => t.tier === tier) })),
    [filteredTeams]
  );

  const completeTeams = activeTeams.filter((t) => isComplete(t.slots)).length;
  const averageSynergy = activeTeams.length
    ? Math.round(activeTeams.reduce((sum, t) => sum + t.synergyScore, 0) / activeTeams.length)
    : 0;

  const filtersActive = selectedElement !== "all" || runnableOnly;
  const allOpen = filteredTeams.length > 0 && filteredTeams.every((t) => openIds.has(t.id));

  function toggleOne(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setOpenIds(allOpen ? new Set() : new Set(filteredTeams.map((t) => t.id)));
  }

  function clearFilters() {
    setSelectedElement("all");
    setRunnableOnly(false);
  }

  const modeName = selectedMode === "toa" ? "Tower of Adversity" : "Whimpering Wastes";

  return (
    <PageContainer className="space-y-8 md:space-y-10" maxWidth="wide">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <div className="mb-3 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddbf61]">
            <span className="h-px w-8 bg-[#ddbf61]" />
            Team index
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-4xl font-semibold leading-none tracking-tight text-[#fceee3] md:text-5xl">
              Team tier list <span className="text-2xl sm:text-3xl font-normal text-[#38bdf8]">({modeName})</span>
            </h1>
            <span className="border border-[#ddbf61]/30 bg-[#ddbf61]/10 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#ddbf61]">
              Version {teamData.version}
            </span>
          </div>
          <p className="mt-3 max-w-[65ch] text-[13px] leading-relaxed text-[#929290]">
            You're currently viewing the <strong className="text-[#fceee3]">{modeName}</strong> team tier list. It shows how the teams perform in the {modeName} endgame mode. Use the switcher below to view a different tier list.
          </p>
        </div>

        <dl className="flex gap-8 border-l border-[#383832] pl-8">
          {[
            { k: "Teams", v: activeTeams.length, tone: "text-[#fceee3]" },
            { k: "You can run", v: completeTeams, tone: "text-[#70c99b]" },
            { k: "Avg synergy", v: averageSynergy, tone: "text-[#ddbf61]" },
          ].map((s) => (
            <div key={s.k}>
              <dd className={cn("font-mono text-3xl font-semibold tabular-nums leading-none", s.tone)}>
                <CountUp value={s.v} duration={0.7} />
              </dd>
              <dt className="mt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">{s.k}</dt>
            </div>
          ))}
        </dl>
      </header>

      {/* 2-WAY ENDGAME MODE SWITCHER (Matching Prydwen UI) */}
      <section aria-label="Endgame modes" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="tablist" aria-label="Endgame mode switcher">
          {TEAM_MODES.map((mode) => {
            const isSelected = selectedMode === mode.id;
            return (
              <button
                key={mode.id}
                role="tab"
                aria-selected={isSelected}
                type="button"
                onClick={() => setSelectedMode(mode.id)}
                className={cn(
                  "relative h-20 sm:h-24 overflow-hidden border p-4 flex items-center justify-center text-center cursor-pointer transition-all duration-300 group select-none",
                  isSelected
                    ? "border-[#ff6a00] ring-2 ring-[#ff6a00]/40 shadow-[0_0_20px_rgba(255,106,0,0.25)]"
                    : "border-[#383832] opacity-65 hover:opacity-100 hover:border-[#ddbf61]/60"
                )}
              >
                {/* Background Image Texture */}
                {mode.bgImage && (
                  <img
                    src={mode.bgImage}
                    alt={mode.label}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                )}
                {/* Vignette Overlay */}
                <div
                  className={cn(
                    "absolute inset-0 transition-colors",
                    isSelected
                      ? "bg-gradient-to-t from-black/85 via-black/60 to-black/70"
                      : "bg-black/75 group-hover:bg-black/60"
                  )}
                />
                {/* Title */}
                <div className="relative z-10">
                  <h3
                    className={cn(
                      "font-extrabold text-base sm:text-lg tracking-wide transition-colors drop-shadow-md",
                      isSelected ? "text-white scale-105" : "text-[#d0d0d0] group-hover:text-white"
                    )}
                  >
                    {mode.label}
                  </h3>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filters */}
      <section aria-label="Team filters" className="space-y-3 border-y border-[#383832] py-5">
        <div className="flex flex-wrap items-center gap-2">
          <FilterLabel>Element</FilterLabel>
          <button
            type="button"
            onClick={() => setSelectedElement("all")}
            aria-pressed={selectedElement === "all"}
            className={cn(
              "cursor-pointer border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]",
              selectedElement === "all"
                ? "border-[#ddbf61]/60 bg-[#ddbf61]/10 font-semibold text-[#ddbf61]"
                : "border-[#383832] text-[#929290] hover:border-[#929290]/60 hover:text-[#fceee3]"
            )}
          >
            All
          </button>
          {ELEMENTS.map((element) => {
            const active = selectedElement === element;
            const color = ELEMENT_COLOR[element];
            return (
              <button
                key={element}
                type="button"
                onClick={() => setSelectedElement(active ? "all" : element)}
                aria-pressed={active}
                className={cn(
                  "flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]",
                  active ? "font-semibold text-[#fceee3]" : "border-[#383832] text-[#929290] hover:border-[#929290]/60 hover:text-[#fceee3]"
                )}
                style={active ? { borderColor: `${color}99`, backgroundColor: `${color}1f` } : undefined}
              >
                <img src={ELEMENT_REMOTE_ICONS[element]} alt="" aria-hidden="true" className="h-4 w-4 object-contain" />
                {element}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FilterLabel>Roster</FilterLabel>
          <button
            type="button"
            onClick={() => setRunnableOnly((v) => !v)}
            aria-pressed={runnableOnly}
            className={cn(
              "flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]",
              runnableOnly
                ? "border-[#70c99b]/60 bg-[#70c99b]/10 font-semibold text-[#70c99b]"
                : "border-[#383832] text-[#929290] hover:border-[#929290]/60 hover:text-[#fceee3]"
            )}
          >
            <span
              className={cn(
                "flex h-3.5 w-3.5 items-center justify-center border",
                runnableOnly ? "border-[#70c99b] bg-[#70c99b] text-[#0f0f0e]" : "border-[#4f5551]"
              )}
            >
              {runnableOnly && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
            </span>
            Only teams I can run
          </button>

          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-1 flex cursor-pointer items-center gap-1 px-2 py-1.5 font-mono text-[11px] text-[#929290] transition-colors hover:text-[#ddbf61]"
            >
              <X className="h-3 w-3" /> Clear filters
            </button>
          )}

          <button
            type="button"
            onClick={toggleAll}
            disabled={filteredTeams.length === 0}
            className="ml-auto flex cursor-pointer items-center gap-1.5 border border-[#383832] px-3 py-1.5 font-mono text-[11px] text-[#929290] transition-colors hover:border-[#929290]/60 hover:text-[#fceee3] disabled:cursor-default disabled:opacity-40"
          >
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", allOpen && "rotate-180")} />
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>
      </section>

      {/* Tiers */}
      <div className="space-y-10">
        {teamsByTier.map(({ tier, teams }) => {
          if (teams.length === 0) return null;
          const style = TIER_STYLES[tier];
          return (
            <section key={tier} aria-labelledby={`team-tier-${tier}`} className="space-y-4">
              <div className="flex items-center gap-4 border-b border-[#383832] pb-3">
                <div
                  className={cn(
                    "flex h-11 w-14 shrink-0 items-center justify-center font-mono text-sm font-bold uppercase",
                    style.filled ? "bg-[#ddbf61] text-[#0f0f0e]" : "border border-[#383832] text-[#fceee3]"
                  )}
                  style={
                    style.filled
                      ? undefined
                      : { borderColor: `${style.color}55`, color: style.color }
                  }
                >
                  {tier}
                </div>
                <div className="min-w-0">
                  <h2 id={`team-tier-${tier}`} className="text-sm font-semibold text-[#fceee3]">
                    {style.label}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#929290]">{style.note}</p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-[#929290]">
                    {teams.length} team{teams.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 xl:grid-cols-2">
                {teams.map((team) => {
                  const ownedCount = team.slots.filter((s) => ownedIdSet.has(s.characterId)).length;
                  const complete = ownedCount === team.slots.length;
                  const open = openIds.has(team.id);
                  const subs = team.slots.filter((s) => s.spares && s.spares.length > 0);

                  return (
                    <m.article
                      key={team.id}
                      {...ITEM_MOTION}
                      className="flex min-w-0 flex-col border border-[#383832] bg-[#0f0f0e]/80 transition-colors hover:border-[#929290]/50"
                    >
                      {/* Title row */}
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 pt-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[15px] font-semibold leading-tight text-[#fceee3]">{team.name}</h3>
                            <ElementBadge element={team.elementFocus} size="sm" />
                          </div>
                          <p className="mt-1 text-[11px] text-[#929290]">
                            Best for <span className="text-[#c1b9ae]">{team.optimalMode}</span>
                          </p>
                        </div>
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 border px-2 py-1 font-mono text-[10px] font-semibold",
                            complete
                              ? "border-[#70c99b]/40 bg-[#70c99b]/10 text-[#70c99b]"
                              : "border-[#383832] text-[#929290]"
                          )}
                        >
                          {complete && <Check className="h-3 w-3" strokeWidth={3} />}
                          {complete ? "You can run this" : `${ownedCount}/${team.slots.length} owned`}
                        </span>
                      </div>

                      <div className="px-4 pt-3">
                        <SynergyMeter score={team.synergyScore} />
                      </div>

                      {/* Members */}
                      <div className="grid grid-cols-3 gap-3 px-4 pt-4">
                        {team.slots.map((slot, i) => {
                          const owned = ownedIdSet.has(slot.characterId);
                          return (
                            <div key={slot.characterId} className="min-w-0">
                              <div className="relative aspect-square w-full overflow-hidden border border-[#383832] bg-[#1b1b19]">
                                <AssetImage
                                  catalogId={slot.characterId}
                                  kind="resonator"
                                  slot="icon"
                                  itemName={slot.name}
                                  element={slot.element}
                                  className={cn("h-full w-full object-cover", !owned && "opacity-60")}
                                />
                                <span className="absolute left-1.5 top-1.5 bg-[#0f0f0e]/80 px-1 font-mono text-[9px] text-[#929290]">
                                  0{i + 1}
                                </span>
                                {owned && (
                                  <span
                                    title="In your roster"
                                    className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center bg-[#70c99b] text-[#0f0f0e]"
                                  >
                                    <Check className="h-3 w-3" strokeWidth={3} />
                                  </span>
                                )}
                                <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[#ddbf61]/70" />
                              </div>
                              <div className="mt-2 flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-[#fceee3]">{slot.name}</span>
                                <ElementBadge element={slot.element} size="sm" showLabel={false} />
                              </div>
                              <div className="truncate font-mono text-[10px] uppercase tracking-wider text-[#929290]">
                                {slot.role}
                              </div>
                              <div className="font-mono text-[10px] text-[#ddbf61]">{slot.sequenceRecommendation}</div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Rotation toggle */}
                      <div className="mt-4 border-t border-[#383832]/60 px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => toggleOne(team.id)}
                          aria-expanded={open}
                          className="flex w-full cursor-pointer items-center justify-between text-left text-xs font-medium text-[#929290] transition-colors hover:text-[#fceee3] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#ddbf61]"
                        >
                          <span>Rotation and details</span>
                          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
                        </button>

                        <AnimatePresence>
                          {open && (
                            <m.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={TRANSITION.fast}
                              className="overflow-hidden"
                            >
                              <div className="space-y-3 pt-3 text-xs leading-relaxed text-[#c1b9ae]">
                                <div className="border border-[#383832] bg-[#141413] p-3">
                                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#ddbf61]">
                                    Suggested rotation
                                  </div>
                                  <p className="mt-1 font-mono text-[11px] text-[#fceee3]">{team.rotationSummary}</p>
                                </div>

                                {team.strengths.length > 0 && (
                                  <div>
                                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#929290]">
                                      Strengths
                                    </div>
                                    <ul className="mt-1.5 space-y-1">
                                      {team.strengths.map((s, idx) => (
                                        <li key={idx} className="flex items-start gap-2">
                                          <span className="text-[#ddbf61]">▪</span>
                                          <span>{s}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {subs.length > 0 && (
                                  <div>
                                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#929290]">
                                      Substitutions
                                    </div>
                                    <div className="mt-1.5 flex flex-wrap gap-2">
                                      {subs.flatMap((s) =>
                                        (s.spares || []).map((spare) => (
                                          <span
                                            key={spare.characterId}
                                            className="inline-flex items-center gap-1 border border-[#383832] bg-[#1b1b19] px-2 py-0.5 text-[11px]"
                                          >
                                            <span className="text-[#929290]">for {s.name}:</span>
                                            <span className="font-semibold text-[#fceee3]">{spare.name}</span>
                                            <ElementBadge element={spare.element} size="sm" showLabel={false} />
                                          </span>
                                        ))
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </m.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </m.article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {filteredTeams.length === 0 && (
        <div className="flex flex-col items-center justify-center border border-dashed border-[#383832] py-16 text-center">
          <Users className="h-8 w-8 text-[#4f5551]" />
          <h2 className="mt-3 text-base font-semibold text-[#fceee3]">No teams match your filters</h2>
          <p className="mt-1 max-w-sm text-xs text-[#929290]">
            Try relaxing the element or roster constraints to see available team compositions.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 border border-[#ddbf61] bg-[#ddbf61] px-4 py-2 font-mono text-xs font-semibold text-[#0f0f0e] transition-colors hover:bg-[#ead17f]"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Attribution footer */}
      <footer className="border-t border-[#383832] pt-6 font-mono text-[11px] text-[#929290]">
        Data source: Prydwen Institute Wuthering Waves Team Tier List. Team synergies and sequence recommendations
        reflect competitive endgame evaluations.
      </footer>
    </PageContainer>
  );
}
