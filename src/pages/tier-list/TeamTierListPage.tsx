import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Users, X } from "lucide-react";
import { m } from "motion/react";
import { CountUp } from "@/components/ui/CountUp";
import { ITEM_MOTION, SPRING_LAYOUT, fadeUp } from "@/lib/motion";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService } from "@/services/prydwenService";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import type { PrydwenTeamComposition, PrydwenTeamMode, PrydwenTeamSlot } from "@/domain/prydwen";
import type { ElementType } from "@/domain/types";
import { accountDb } from "@/data/db/accountDb";
import { ELEMENT_COLOR } from "@/pages/resonators/stage/stageUtils";
import { cn } from "@/lib/cn";
import { OwnedBadge, ROLE_COLUMNS, guidePath } from "./roleColumns";

/* ------------------------------------------------------------------ data */

const TIER_ORDER = ["T0", "T0.5", "T1", "T1.5", "T2", "T3", "T4"] as const;
type TeamTier = (typeof TIER_ORDER)[number];

/** The tier shows as a solid strip down the left edge of its block. Hot tiers are gold, cool ones fade to grey. */
const TIER_STYLES: Record<TeamTier, { label: string; color: string; text: string }> = {
  T0: { label: "Apex compositions", color: "#ddbf61", text: "#0f0f0e" },
  "T0.5": { label: "Top competitive", color: "#b79f4f", text: "#0f0f0e" },
  T1: { label: "Strong compositions", color: "#c1b9ae", text: "#0f0f0e" },
  "T1.5": { label: "Solid choices", color: "#929290", text: "#0f0f0e" },
  T2: { label: "Viable / Alternative", color: "#777770", text: "#fceee3" },
  T3: { label: "Niche / Legacy", color: "#4f5551", text: "#fceee3" },
  T4: { label: "Entry level", color: "#383832", text: "#fceee3" },
};

const ELEMENTS: ElementType[] = ["Glacio", "Fusion", "Electro", "Aero", "Spectro", "Havoc"];

const TEAM_MODES: { id: PrydwenTeamMode; label: string }[] = [
  { id: "toa", label: "Tower of Adversity" },
  { id: "whiwa", label: "Whimpering Wastes" },
];

/** One pick for a slot: the recommended Resonator first, then Prydwen's alternatives. */
interface SlotOption {
  characterId: string;
  name: string;
  element: ElementType;
}

function slotOptions(slot: PrydwenTeamSlot): SlotOption[] {
  return [
    { characterId: slot.characterId, name: slot.name, element: slot.element },
    ...(slot.spares ?? []).map((s) => ({ characterId: s.characterId, name: s.name, element: s.element })),
  ];
}

/* ------------------------------------------------------------ primitives */

function FilterLabel({ children }: { children: string }) {
  return (
    <span className="w-16 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#929290]">
      {children}
    </span>
  );
}

/** Small square tile for one pick. The recommended pick gets a gold edge, alternatives a grey one. */
function OptionTile({ option, owned, primary }: { option: SlotOption; owned: boolean; primary: boolean }) {
  return (
    <Link
      to={guidePath(option.characterId)}
      title={option.name}
      className="group flex min-w-0 flex-col focus-visible:outline-none"
    >
      <div className="relative aspect-square w-full overflow-hidden border border-[#383832] bg-[#1b1b19] transition-colors group-hover:border-[#ddbf61]/70 group-focus-visible:ring-2 group-focus-visible:ring-[#ddbf61]">
        <AssetImage
          catalogId={option.characterId}
          kind="resonator"
          slot="icon"
          itemName={option.name}
          element={option.element}
          className={cn("h-full w-full object-cover", !owned && "opacity-70")}
        />
        {owned && (
          <div className="absolute left-1 top-1">
            <OwnedBadge />
          </div>
        )}
        <img
          src={ELEMENT_REMOTE_ICONS[option.element]}
          alt={option.element}
          title={option.element}
          className="absolute right-1 top-1 h-4 w-4 object-contain drop-shadow-[0_0_3px_rgba(0,0,0,0.7)]"
        />
        <div className={cn("absolute inset-x-0 bottom-0 h-[2px]", primary ? "bg-[#ddbf61]/80" : "bg-[#4f5551]")} />
      </div>
      <span
        className={cn(
          "mt-1 truncate text-[11px] font-semibold transition-colors group-hover:text-[#ddbf61]",
          primary ? "text-[#fceee3]" : "text-[#c1b9ae]"
        )}
      >
        {option.name}
      </span>
    </Link>
  );
}

/** First slot: the big splash of the recommended carry, with any alternatives under it. */
function SplashSlot({ options, ownedIdSet }: { options: SlotOption[]; ownedIdSet: Set<string> }) {
  const [main, ...rest] = options;
  const owned = ownedIdSet.has(main.characterId);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Link
        to={guidePath(main.characterId)}
        title={main.name}
        className="group relative block min-h-[230px] flex-1 overflow-hidden border border-[#383832] bg-[#1b1b19] transition-colors hover:border-[#ddbf61]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
      >
        <AssetImage
          catalogId={main.characterId}
          kind="resonator"
          slot="splash"
          itemName={main.name}
          element={main.element}
          className={cn(
            "absolute inset-0 h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]",
            !owned && "opacity-80"
          )}
        />
        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#0f0f0e] via-[#0f0f0e]/70 to-transparent" />
        {owned && (
          <div className="absolute right-1.5 top-1.5">
            <OwnedBadge />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 px-2.5 pb-2">
          <img
            src={ELEMENT_REMOTE_ICONS[main.element]}
            alt={main.element}
            className="h-4 w-4 shrink-0 object-contain"
          />
          <span className="truncate text-xs font-semibold text-[#fceee3] transition-colors group-hover:text-[#ddbf61]">
            {main.name}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[#ddbf61]/80" />
      </Link>

      {rest.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {rest.map((o) => (
            <OptionTile key={o.characterId} option={o} owned={ownedIdSet.has(o.characterId)} primary={false} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Slots 2 and 3: a stack of tiles, recommended pick on top. */
function StackSlot({ options, ownedIdSet }: { options: SlotOption[]; ownedIdSet: Set<string> }) {
  return (
    <div className="grid min-w-0 grid-cols-2 content-start gap-1.5">
      {options.map((o, i) => (
        <OptionTile key={o.characterId} option={o} owned={ownedIdSet.has(o.characterId)} primary={i === 0} />
      ))}
    </div>
  );
}

function TeamCard({ team, ownedIdSet }: { team: PrydwenTeamComposition; ownedIdSet: Set<string> }) {
  const color = ELEMENT_COLOR[team.elementFocus];
  const slots = team.slots.map(slotOptions);
  // A slot counts as covered when you own any of its picks, since the alternatives are meant to be swapped in.
  const covered = slots.filter((opts) => opts.some((o) => ownedIdSet.has(o.characterId))).length;
  const complete = covered === slots.length;

  return (
    <m.article
      {...ITEM_MOTION}
      className="flex min-w-0 flex-col border border-[#383832] bg-[#0f0f0e]/80 transition-colors hover:border-[#929290]/50"
      style={{ borderTopColor: color, borderTopWidth: 2 }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 pt-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="text-[15px] font-semibold leading-tight text-[#fceee3]">{team.name}</h3>
          <ElementBadge element={team.elementFocus} size="sm" />
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 border px-2 py-1 font-mono text-[10px] font-semibold",
            complete ? "border-[#70c99b]/40 bg-[#70c99b]/10 text-[#70c99b]" : "border-[#383832] text-[#929290]"
          )}
          title="A slot is ready when you own at least one of its picks"
        >
          {complete && <Check className="h-3 w-3" strokeWidth={3} />}
          {complete ? "You can run this" : `${covered}/${slots.length} slots ready`}
        </span>
      </div>

      {/* Prydwen lays every team out as three columns: DPS, Hybrid, Support. Slot 1/2/3 are those columns. */}
      <div className="grid flex-1 grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-2 gap-y-2 p-3">
        {ROLE_COLUMNS.map(({ id, label, Icon }) => (
          <div
            key={id}
            className="flex items-center gap-1.5 border-b border-[#383832] pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#c1b9ae]"
          >
            <Icon className="h-3 w-3 text-[#ddbf61]" />
            {label}
          </div>
        ))}
        {slots.map((options, i) =>
          i === 0 ? (
            <SplashSlot key={i} options={options} ownedIdSet={ownedIdSet} />
          ) : (
            <StackSlot key={i} options={options} ownedIdSet={ownedIdSet} />
          )
        )}
      </div>
    </m.article>
  );
}

/* ------------------------------------------------------------------ page */

export function TeamTierListPage() {
  const [teamData] = useState(() => prydwenService.getTeamTierList());
  const [activeMode, setActiveMode] = useState<PrydwenTeamMode>("toa");
  const [selectedElement, setSelectedElement] = useState<ElementType | "all">("all");
  const [runnableOnly, setRunnableOnly] = useState(false);

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = useMemo(
    () => new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId)),
    [ownedResonators]
  );

  const isRunnable = (team: PrydwenTeamComposition) =>
    team.slots.every((slot) => slotOptions(slot).some((o) => ownedIdSet.has(o.characterId)));

  // Teams of the selected endgame mode. Older seed data has no `modes`, so fall back to the flat list.
  const activeTeams = useMemo(
    () => teamData.modes?.[activeMode]?.teams ?? teamData.teams,
    [teamData, activeMode]
  );

  const filteredTeams = useMemo(
    () =>
      activeTeams.filter(
        (t) => (selectedElement === "all" || t.elementFocus === selectedElement) && (!runnableOnly || isRunnable(t))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTeams, selectedElement, runnableOnly, ownedIdSet]
  );

  const teamsByTier = useMemo(
    () => TIER_ORDER.map((tier) => ({ tier, teams: filteredTeams.filter((t) => t.tier === tier) })),
    [filteredTeams]
  );

  const runnableCount = activeTeams.filter(isRunnable).length;
  const elementCount = new Set(activeTeams.map((t) => t.elementFocus)).size;
  const modeLabel = TEAM_MODES.find((mode) => mode.id === activeMode)?.label ?? "";

  const filtersActive = selectedElement !== "all" || runnableOnly;

  function clearFilters() {
    setSelectedElement("all");
    setRunnableOnly(false);
  }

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
              Team tier list
            </h1>
            <span className="border border-[#ddbf61]/30 bg-[#ddbf61]/10 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#ddbf61]">
              Version {teamData.version}
            </span>
          </div>
          <p className="mt-3 max-w-[56ch] text-[13px] leading-relaxed text-[#929290]">
            Three-Resonator teams ranked for {modeLabel}, by Prydwen. Each slot lists the recommended pick first,
            then alternatives. Updated {teamData.lastUpdated}.
          </p>
        </div>

        <dl className="flex gap-8 border-l border-[#383832] pl-8">
          {[
            { k: "Teams", v: activeTeams.length, tone: "text-[#fceee3]" },
            { k: "You can run", v: runnableCount, tone: "text-[#70c99b]" },
            { k: "Elements", v: elementCount, tone: "text-[#ddbf61]" },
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

      {/* Mode tabs: same look as the Tier List */}
      <div role="tablist" aria-label="Endgame mode" className="mb-0! flex flex-wrap items-center gap-2 border-b border-[#383832]">
        {TEAM_MODES.map((mode) => (
          <button
            key={mode.id}
            role="tab"
            type="button"
            aria-selected={activeMode === mode.id}
            onClick={() => setActiveMode(mode.id)}
            className={cn(
              "relative -mb-px cursor-pointer px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#ddbf61]",
              activeMode === mode.id ? "text-[#fceee3]" : "text-[#929290] hover:text-[#fceee3]"
            )}
          >
            {mode.label}
            {activeMode === mode.id && (
              <m.span
                layoutId="team-mode-underline"
                transition={SPRING_LAYOUT}
                className="absolute inset-x-0 bottom-0 h-0.5 bg-[#ddbf61]"
              />
            )}
          </button>
        ))}
      </div>

      {/* Filters */}
      <section aria-label="Team filters" className="mt-0! space-y-3 border-b border-[#383832] pb-5 pt-5">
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
        </div>
      </section>

      {/* Tiers */}
      <div className="space-y-6">
        {teamsByTier.map(({ tier, teams }) => {
          if (teams.length === 0) return null;
          const style = TIER_STYLES[tier];

          return (
            <m.section
              key={tier}
              layout="position"
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "0px 0px -40px 0px" }}
              aria-labelledby={`team-tier-${tier}`}
              className="flex border border-[#383832] bg-[#1b1b19]/50"
            >
              <h2
                id={`team-tier-${tier}`}
                title={`${tier}: ${style.label} (${teams.length} team${teams.length === 1 ? "" : "s"})`}
                className="flex w-12 shrink-0 items-center justify-center font-mono text-lg font-bold tracking-tight sm:w-14 sm:text-xl"
                style={{ backgroundColor: style.color, color: style.text }}
              >
                {tier}
              </h2>

              <div className="grid min-w-0 flex-1 gap-3 p-3 sm:p-4 xl:grid-cols-2">
                {teams.map((team) => (
                  <TeamCard key={team.id} team={team} ownedIdSet={ownedIdSet} />
                ))}
              </div>
            </m.section>
          );
        })}

        {filteredTeams.length === 0 && (
          <div className="border border-dashed border-[#383832] px-5 py-14 text-center">
            <Users className="mx-auto h-5 w-5 text-[#929290]" />
            <p className="mt-3 text-sm font-medium text-[#fceee3]">No teams match these filters</p>
            <p className="mt-1 text-xs text-[#929290]">Try another element, or turn off "Only teams I can run".</p>
            {filtersActive && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 cursor-pointer border border-[#ddbf61]/50 px-3 py-1.5 font-mono text-[11px] text-[#ddbf61] transition-colors hover:bg-[#ddbf61]/10"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
