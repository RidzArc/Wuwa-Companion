import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, LayoutGrid, Rows3, Swords, X } from "lucide-react";
import { m } from "motion/react";
import { CountUp } from "@/components/ui/CountUp";
import { ITEM_MOTION, SPRING_LAYOUT, fadeUp } from "@/lib/motion";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService } from "@/services/prydwenService";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import type { PrydwenTierCharacter, PrydwenTier, PrydwenRole } from "@/domain/prydwen";
import type { ElementType } from "@/domain/types";
import { accountDb } from "@/data/db/accountDb";
import { ELEMENT_COLOR } from "@/pages/resonators/stage/stageUtils";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ data */

const TIERS: PrydwenTier[] = ["T0", "T0.5", "T1", "T1.5", "T2", "T3", "T4"];

/** Marker look per tier. The hotter the tier, the more gold; lower tiers fade to grey. */
const TIER_STYLES: Record<PrydwenTier, { label: string; color: string; filled: boolean }> = {
  T0: { label: "Apex meta", color: "#ddbf61", filled: true },
  "T0.5": { label: "Top competitive", color: "#ddbf61", filled: false },
  T1: { label: "Strong choice", color: "#c1b9ae", filled: false },
  "T1.5": { label: "Solid, viable", color: "#929290", filled: false },
  T2: { label: "Niche or budget", color: "#777770", filled: false },
  T3: { label: "Situational", color: "#4f5551", filled: false },
  T4: { label: "Entry / Baseline", color: "#383832", filled: false },
};

const ELEMENTS: ElementType[] = ["Glacio", "Fusion", "Electro", "Aero", "Spectro", "Havoc"];

const ROLE_OPTIONS: { id: PrydwenRole | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "main_dps", label: "Main DPS" },
  { id: "sub_dps", label: "Sub DPS" },
  { id: "support", label: "Support" },
  { id: "hybrid", label: "Hybrid" },
];

const ROLE_LABEL: Record<string, string> = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.id, r.label]));

const MODES = [
  { id: "toa", label: "Tower of Adversity" },
  { id: "whiwa", label: "Whimpering Wastes" },
] as const;

function guidePath(characterId: string) {
  return `/resonators/${characterId.replace(/^resonator:/, "")}`;
}

/* ------------------------------------------------------------ primitives */

function FilterLabel({ children }: { children: string }) {
  return (
    <span className="w-16 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#929290]">
      {children}
    </span>
  );
}

function OwnedBadge() {
  return (
    <span
      title="In your roster"
      className="flex h-4 w-4 items-center justify-center bg-[#70c99b] text-[#0f0f0e]"
      aria-label="Owned"
    >
      <Check className="h-3 w-3" strokeWidth={3} />
    </span>
  );
}

/** Compact portrait tile: the default view, built for scanning a whole tier at a glance. */
function CharacterTile({ character, owned }: { character: PrydwenTierCharacter; owned: boolean }) {
  const elementIcon = ELEMENT_REMOTE_ICONS[character.element];
  return (
    <Link
      to={guidePath(character.characterId)}
      title={character.ratingSummary}
      className="group flex min-w-0 flex-col focus-visible:outline-none"
    >
      <div className="relative aspect-square w-full overflow-hidden border border-[#383832] bg-[#1b1b19] transition-colors group-hover:border-[#ddbf61]/70 group-focus-visible:border-[#ddbf61] group-focus-visible:ring-2 group-focus-visible:ring-[#ddbf61]">
        <AssetImage
          catalogId={character.characterId}
          kind="resonator"
          slot="portrait"
          itemName={character.name}
          element={character.element}
          className="h-full w-full object-contain"
        />
        {owned && (
          <div className="absolute left-1.5 top-1.5">
            <OwnedBadge />
          </div>
        )}
        {elementIcon && (
          <img
            src={elementIcon}
            alt={character.element}
            title={character.element}
            className="absolute right-1.5 top-1.5 h-6 w-6 object-contain drop-shadow-[0_0_3px_rgba(0,0,0,0.7)]"
          />
        )}
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 h-[3px]",
            character.rarity === 5 ? "bg-gradient-to-r from-[#ddbf61]/80 via-[#ffe072] to-[#ddbf61]/80" : "bg-[#9b7bdb]"
          )}
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-xs font-semibold text-[#fceee3] transition-colors group-hover:text-[#ddbf61]">
          {character.name}
        </span>
        <span className="shrink-0 font-mono text-[10px] font-semibold text-[#ddbf61]">
          {character.recommendedSequence}
        </span>
      </div>
      <span className="truncate font-mono text-[10px] uppercase tracking-wider text-[#929290]">
        {ROLE_LABEL[character.role] ?? character.role.replace("_", " ")}
      </span>
    </Link>
  );
}

/** Detailed row: portrait plus the written rating. Slower to scan, better to read. */
function CharacterRow({ character, owned }: { character: PrydwenTierCharacter; owned: boolean }) {
  return (
    <Link
      to={guidePath(character.characterId)}
      className="group flex min-w-0 gap-3 border border-[#383832] bg-[#0f0f0e]/70 p-3 transition-colors hover:border-[#ddbf61]/55 hover:bg-[#242421] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
    >
      <div className="relative h-16 w-16 shrink-0 overflow-hidden border border-[#383832] bg-[#1b1b19]">
        <AssetImage
          catalogId={character.characterId}
          kind="resonator"
          slot="portrait"
          itemName={character.name}
          element={character.element}
          className="h-full w-full object-contain"
        />
        <div className={cn("absolute inset-x-0 bottom-0 h-[2px]", character.rarity === 5 ? "bg-[#ddbf61]" : "bg-[#9b7bdb]")} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-[13px] font-semibold text-[#fceee3] transition-colors group-hover:text-[#ddbf61]">
            {character.name}
          </h3>
          <ElementBadge element={character.element} size="sm" showLabel={false} />
          {owned && <OwnedBadge />}
        </div>
        <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#929290]">
          <span>{ROLE_LABEL[character.role] ?? character.role.replace("_", " ")}</span>
          <span className="text-[#4f5551]">·</span>
          <span className="text-[#ddbf61]">{character.recommendedSequence}</span>
        </div>
        <p className="mt-1.5 line-clamp-3 text-[12px] leading-relaxed text-[#c1b9ae]">{character.ratingSummary}</p>
      </div>
    </Link>
  );
}

/* ------------------------------------------------------------------ page */

export function TierListPage() {
  const [tierData] = useState(() => prydwenService.getTierList());
  const [selectedMode, setSelectedMode] = useState<"toa" | "whiwa">("toa");
  const [selectedRole, setSelectedRole] = useState<PrydwenRole | "all">("all");
  const [selectedElement, setSelectedElement] = useState<ElementType | "all">("all");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [view, setView] = useState<"tiles" | "details">("tiles");

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = useMemo(
    () => new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId)),
    [ownedResonators]
  );

  const activeCharacters = tierData.modes[selectedMode].characters;
  const filteredCharacters = useMemo(
    () =>
      activeCharacters.filter(
        (c) =>
          (selectedRole === "all" || c.role === selectedRole) &&
          (selectedElement === "all" || c.element === selectedElement) &&
          (!ownedOnly || ownedIdSet.has(c.characterId))
      ),
    [activeCharacters, selectedRole, selectedElement, ownedOnly, ownedIdSet]
  );

  const charactersByTier = useMemo(() => {
    const groups: Record<PrydwenTier, PrydwenTierCharacter[]> = {
      T0: [], "T0.5": [], T1: [], "T1.5": [], T2: [], T3: [], T4: [],
    };
    for (const c of filteredCharacters) if (groups[c.tier]) groups[c.tier].push(c);
    return groups;
  }, [filteredCharacters]);

  const ownedCount = activeCharacters.filter((c) => ownedIdSet.has(c.characterId)).length;
  const filtersActive = selectedRole !== "all" || selectedElement !== "all" || ownedOnly;

  function clearFilters() {
    setSelectedRole("all");
    setSelectedElement("all");
    setOwnedOnly(false);
  }

  return (
    <PageContainer className="space-y-8 md:space-y-10" maxWidth="wide">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <div className="mb-3 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddbf61]">
            <span className="h-px w-8 bg-[#ddbf61]" />
            Combat index
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-4xl font-semibold leading-none tracking-tight text-[#fceee3] md:text-5xl">Tier list</h1>
            <span className="border border-[#ddbf61]/30 bg-[#ddbf61]/10 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#ddbf61]">
              Version {tierData.version}
            </span>
          </div>
          <p className="mt-3 max-w-[56ch] text-[13px] leading-relaxed text-[#929290]">
            Resonator rankings for endgame, by Prydwen. Updated {tierData.lastUpdated}.
          </p>
        </div>

        <dl className="flex gap-8 border-l border-[#383832] pl-8">
          {[
            { k: "Ranked", v: activeCharacters.length, tone: "text-[#fceee3]" },
            { k: "In view", v: filteredCharacters.length, tone: "text-[#ddbf61]" },
            { k: "You own", v: ownedCount, tone: "text-[#fceee3]" },
          ].map((s) => (
            <div key={s.k}>
              <dd className={cn("font-mono text-3xl font-semibold tabular-nums leading-none", s.tone)}>
                <CountUp value={s.v} duration={0.6} />
              </dd>
              <dt className="mt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">{s.k}</dt>
            </div>
          ))}
        </dl>
      </header>

      {/* Mode tabs + filters */}
      <section aria-label="Tier list controls" className="space-y-5">
        <div role="tablist" aria-label="Ranking mode" className="flex flex-wrap items-center gap-2 border-b border-[#383832]">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              role="tab"
              type="button"
              aria-selected={selectedMode === mode.id}
              onClick={() => setSelectedMode(mode.id)}
              className={cn(
                "relative -mb-px cursor-pointer px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#ddbf61]",
                selectedMode === mode.id ? "text-[#fceee3]" : "text-[#929290] hover:text-[#fceee3]"
              )}
            >
              {mode.label}
              {selectedMode === mode.id && (
                <m.span
                  layoutId="tier-mode-underline"
                  transition={SPRING_LAYOUT}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[#ddbf61]"
                />
              )}
            </button>
          ))}

          {/* View switch */}
          <div className="ml-auto flex border border-[#383832]" role="group" aria-label="View">
            {(
              [
                { id: "tiles", label: "Tiles", Icon: LayoutGrid },
                { id: "details", label: "Details", Icon: Rows3 },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => setView(id)}
                className={cn(
                  "mb-0 flex cursor-pointer items-center gap-1.5 border-l border-[#383832] px-3 py-1.5 font-mono text-[11px] transition-colors first:border-l-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#ddbf61]",
                  view === id ? "bg-[#ddbf61]/12 font-bold text-[#ddbf61]" : "bg-[#1b1b19] text-[#929290] hover:text-[#fceee3]"
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <FilterLabel>Role</FilterLabel>
            {ROLE_OPTIONS.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRole(role.id)}
                aria-pressed={selectedRole === role.id}
                className={cn(
                  "cursor-pointer border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]",
                  selectedRole === role.id
                    ? "border-[#ddbf61]/60 bg-[#ddbf61]/10 font-semibold text-[#ddbf61]"
                    : "border-[#383832] text-[#929290] hover:border-[#929290]/60 hover:text-[#fceee3]"
                )}
              >
                {role.label}
              </button>
            ))}
          </div>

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
                  title={element}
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
              onClick={() => setOwnedOnly((v) => !v)}
              aria-pressed={ownedOnly}
              className={cn(
                "flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]",
                ownedOnly
                  ? "border-[#70c99b]/60 bg-[#70c99b]/10 font-semibold text-[#70c99b]"
                  : "border-[#383832] text-[#929290] hover:border-[#929290]/60 hover:text-[#fceee3]"
              )}
            >
              <span
                className={cn(
                  "flex h-3.5 w-3.5 items-center justify-center border",
                  ownedOnly ? "border-[#70c99b] bg-[#70c99b] text-[#0f0f0e]" : "border-[#4f5551]"
                )}
              >
                {ownedOnly && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
              </span>
              Only what I own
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
        </div>
      </section>

      {/* Tiers */}
      <div className="space-y-6">
        {TIERS.map((tier) => {
          const characters = charactersByTier[tier];
          if (characters.length === 0) return null;
          const style = TIER_STYLES[tier];

          return (
            <m.section
              key={tier}
              layout="position"
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "0px 0px -40px 0px" }}
              aria-labelledby={`tier-${tier}`}
              className="grid gap-x-6 gap-y-4 border border-[#383832] bg-[#1b1b19]/50 p-4 sm:p-5 lg:grid-cols-[148px_minmax(0,1fr)]"
              style={{ borderLeftColor: style.color, borderLeftWidth: 3 }}
            >
              <div className="flex items-center gap-4 lg:flex-col lg:items-start lg:gap-3">
                <div
                  className="flex h-14 min-w-[72px] items-center justify-center px-3 font-mono text-2xl font-bold tracking-tight"
                  style={
                    style.filled
                      ? { backgroundColor: style.color, color: "#0f0f0e" }
                      : { border: `1px solid ${style.color}`, color: style.color }
                  }
                >
                  {tier}
                </div>
                <div className="min-w-0">
                  <h2 id={`tier-${tier}`} className="text-sm font-semibold text-[#fceee3]">
                    {style.label}
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#929290]">
                    {characters.length} Resonator{characters.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              {view === "tiles" ? (
                <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
                  {characters.map((c) => (
                    <m.div key={c.characterId} {...ITEM_MOTION} className="min-w-0">
                      <CharacterTile character={c} owned={ownedIdSet.has(c.characterId)} />
                    </m.div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
                  {characters.map((c) => (
                    <m.div key={c.characterId} {...ITEM_MOTION} className="min-w-0 [&>a]:h-full">
                      <CharacterRow character={c} owned={ownedIdSet.has(c.characterId)} />
                    </m.div>
                  ))}
                </div>
              )}
            </m.section>
          );
        })}

        {filteredCharacters.length === 0 && (
          <div className="border border-dashed border-[#383832] px-5 py-14 text-center">
            <Swords className="mx-auto h-5 w-5 text-[#929290]" />
            <p className="mt-3 text-sm font-medium text-[#fceee3]">No Resonators match these filters</p>
            <p className="mt-1 text-xs text-[#929290]">Try another role or element, or turn off "Only what I own".</p>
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
