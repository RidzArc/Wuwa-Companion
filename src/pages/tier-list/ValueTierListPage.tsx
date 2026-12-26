import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowUpRight, Check, Gem, LayoutGrid, Rows3, X } from "lucide-react";
import { m } from "motion/react";
import { CountUp } from "@/components/ui/CountUp";
import { ITEM_MOTION, SPRING_LAYOUT, fadeUp } from "@/lib/motion";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService } from "@/services/prydwenService";
import type { PrydwenValueTier, PrydwenValueTierItem, PrydwenValueMode } from "@/domain/prydwen";
import { accountDb } from "@/data/db/accountDb";
import { cn } from "@/lib/cn";
import {
  PortraitTile,
  ROLE_COLUMNS,
  RoleColumns,
  RoleHeaderBar,
  TILE_GRID,
  emptyRoleGroups,
  guidePath,
  roleToColumn,
  type RoleColumn,
} from "./roleColumns";

/* ------------------------------------------------------------------ data */

const VALUE_TIERS: PrydwenValueTier[] = ["T0", "T0.5", "T1", "T1.5", "T2", "T3", "T4"];

const VALUE_TIER_STYLES: Record<PrydwenValueTier, { label: string; note: string; color: string; filled: boolean }> = {
  T0: { label: "Account defining", note: "Must-pull, transformative", color: "#ddbf61", filled: true },
  "T0.5": { label: "Extremely high value", note: "Top-tier account utility", color: "#ddbf61", filled: false },
  T1: { label: "High priority", note: "Core meta value", color: "#c1b9ae", filled: false },
  "T1.5": { label: "Solid value", note: "Strong and capable", color: "#c1b9ae", filled: false },
  T2: { label: "Situational", note: "Specialized value", color: "#929290", filled: false },
  T3: { label: "Niche value", note: "Specific team needs", color: "#777770", filled: false },
  T4: { label: "Entry level", note: "Baseline options", color: "#555550", filled: false },
  SS: { label: "Account defining", note: "Must-pull, transformative", color: "#ddbf61", filled: true },
  S: { label: "High priority", note: "Core meta value", color: "#ddbf61", filled: false },
  A: { label: "Strong choice", note: "Specialized value", color: "#c1b9ae", filled: false },
  B: { label: "Situational", note: "Luxury or niche value", color: "#777770", filled: false },
};

const TIER_FILTERS: (PrydwenValueTier | "all")[] = ["all", "T0", "T0.5", "T1", "T1.5", "T2", "T3", "T4"];

const ROLE_OPTIONS: { id: RoleColumn | "all"; label: string }[] = [
  { id: "all", label: "All" },
  ...ROLE_COLUMNS.map((r) => ({ id: r.id, label: r.label })),
];

const VALUE_MODES: { id: PrydwenValueMode; label: string }[] = [
  { id: "overall", label: "Overall" },
  { id: "toa", label: "Tower of Adversity" },
  { id: "whiwa", label: "Whimpering Wastes" },
];

const OWNERSHIP_FILTERS = [
  { id: "all", label: "All" },
  { id: "missing", label: "Not owned" },
  { id: "owned", label: "In roster" },
] as const;

type Ownership = (typeof OWNERSHIP_FILTERS)[number]["id"];

function normalizeTier(tier: string): PrydwenValueTier {
  if (tier === "SS") return "T0";
  if (tier === "S") return "T0.5";
  if (tier === "A") return "T1";
  if (tier === "B") return "T2";
  return (tier as PrydwenValueTier) || "T4";
}

/* ------------------------------------------------------------ primitives */

function FilterLabel({ children }: { children: string }) {
  return (
    <span className="w-16 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#929290]">
      {children}
    </span>
  );
}

function ValueCard({ item, owned }: { item: PrydwenValueTierItem; owned: boolean }) {
  return (
    <m.article
      {...ITEM_MOTION}
      className={cn(
        "flex min-w-0 flex-col border bg-[#0f0f0e]/80 transition-colors",
        owned ? "border-[#383832] hover:border-[#929290]/50" : "border-[#ddbf61]/30 hover:border-[#ddbf61]/60"
      )}
    >
      <div className="flex gap-4 p-4">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden border border-[#383832] bg-[#1b1b19]">
          <AssetImage
            catalogId={item.characterId}
            kind="resonator"
            slot="icon"
            itemName={item.name}
            element={item.element}
            className="h-full w-full object-cover"
          />
          <div className={cn("absolute inset-x-0 bottom-0 h-[3px]", item.rarity === 5 ? "bg-[#ddbf61]" : "bg-[#9b7bdb]")} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <h3 className="truncate text-base font-semibold text-[#fceee3]">{item.name}</h3>
                <ElementBadge element={item.element} size="sm" showLabel={false} />
              </div>
              <p className="mt-0.5 text-[12px] text-[#929290]">
                {item.rarity}★ {item.weaponType}
              </p>
            </div>
            {owned ? (
              <span className="inline-flex shrink-0 items-center gap-1 border border-[#70c99b]/40 bg-[#70c99b]/10 px-2 py-1 font-mono text-[10px] font-semibold text-[#70c99b]">
                <Check className="h-3 w-3" strokeWidth={3} /> Owned
              </span>
            ) : (
              <span className="shrink-0 border border-[#383832] px-2 py-1 font-mono text-[10px] text-[#929290]">
                Not owned
              </span>
            )}
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929290]">Pull priority</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#ddbf61]">{item.pullPriority}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929290]">Investment</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#c1b9ae]">{item.investmentTier}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="border-t border-[#383832] bg-[#1b1b19]/60 px-4 py-3.5">
        <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#ddbf61]">
          Should you pull
        </div>
        <p className="text-[13px] leading-[1.7] text-[#c1b9ae]">{item.pullVerdict}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#383832] px-4 py-2.5">
        <span className={cn("text-[12px]", item.f2pFriendly ? "text-[#70c99b]" : "text-[#929290]")}>
          {item.f2pFriendly ? "F2P friendly" : "Signature weapon preferred"}
        </span>
        <Link
          to={guidePath(item.characterId)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#ddbf61] transition-colors hover:text-[#fceee3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
        >
          Build guide <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </m.article>
  );
}

/* ------------------------------------------------------------------ page */

export function ValueTierListPage() {
  const [valueData] = useState(() => prydwenService.getValueTierList());
  const [tierData] = useState(() => prydwenService.getTierList());
  const [activeMode, setActiveMode] = useState<PrydwenValueMode>("overall");
  const [selectedTier, setSelectedTier] = useState<PrydwenValueTier | "all">("all");
  const [selectedRole, setSelectedRole] = useState<RoleColumn | "all">("all");
  const [ownership, setOwnership] = useState<Ownership>("all");
  const [f2pOnly, setF2pOnly] = useState(false);
  const [view, setView] = useState<"tiles" | "details">("tiles");

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = useMemo(
    () => new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId)),
    [ownedResonators]
  );

  /**
   * The value seed has no DPS / Hybrid / Support column of its own, so each Resonator takes the
   * column Prydwen gives it in the Tier List (Tower of Adversity first). An item that carries its
   * own `role` wins, which lets the sync script fill this in later without touching the UI.
   */
  const roleById = useMemo(() => {
    const map = new Map<string, RoleColumn>();
    for (const mode of ["toa", "whiwa"] as const) {
      for (const c of tierData.modes[mode].characters) {
        if (!map.has(c.characterId)) map.set(c.characterId, roleToColumn(c.role));
      }
    }
    return map;
  }, [tierData]);

  function roleOf(item: PrydwenValueTierItem): RoleColumn {
    if (item.role) return roleToColumn(item.role);
    return roleById.get(item.characterId) ?? "hybrid";
  }

  // Active items based on selected mode (Overall, ToA, or WhiWa), one entry per Resonator.
  const currentItems = useMemo(() => {
    const raw = valueData.modes?.[activeMode]?.items ?? valueData.items ?? [];
    const seen = new Set<string>();
    return raw.filter((item) => {
      if (seen.has(item.characterId)) return false;
      seen.add(item.characterId);
      return true;
    });
  }, [valueData, activeMode]);

  const filteredItems = useMemo(
    () =>
      currentItems.filter((item) => {
        const itemTier = normalizeTier(item.tier);
        if (selectedTier !== "all" && itemTier !== selectedTier) return false;
        if (selectedRole !== "all" && roleOf(item) !== selectedRole) return false;
        if (f2pOnly && !item.f2pFriendly) return false;
        const owned = ownedIdSet.has(item.characterId);
        if (ownership === "missing" && owned) return false;
        if (ownership === "owned" && !owned) return false;
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentItems, selectedTier, selectedRole, ownership, f2pOnly, ownedIdSet, roleById]
  );

  /** Tier -> role column -> items. */
  const itemsByTier = useMemo(() => {
    const groups = new Map<PrydwenValueTier, Record<RoleColumn, PrydwenValueTierItem[]>>();
    for (const tier of VALUE_TIERS) groups.set(tier, emptyRoleGroups<PrydwenValueTierItem>());
    for (const item of filteredItems) {
      groups.get(normalizeTier(item.tier))?.[roleOf(item)].push(item);
    }
    return groups;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredItems, roleById]);

  const roleCounts = useMemo(() => {
    const counts: Record<RoleColumn, number> = { dps: 0, hybrid: 0, support: 0 };
    for (const item of filteredItems) counts[roleOf(item)] += 1;
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredItems, roleById]);

  const visibleRoles: RoleColumn[] = selectedRole === "all" ? ROLE_COLUMNS.map((r) => r.id) : [selectedRole];

  const ownedCount = currentItems.filter((i) => ownedIdSet.has(i.characterId)).length;
  const missingCount = currentItems.length - ownedCount;
  const filtersActive = selectedTier !== "all" || selectedRole !== "all" || ownership !== "all" || f2pOnly;

  function clearFilters() {
    setSelectedTier("all");
    setSelectedRole("all");
    setOwnership("all");
    setF2pOnly(false);
  }

  return (
    <PageContainer className="space-y-8 md:space-y-10" maxWidth="wide">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <div className="mb-3 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddbf61]">
            <span className="h-px w-8 bg-[#ddbf61]" />
            Pull priority
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-4xl font-semibold leading-none tracking-tight text-[#fceee3] md:text-5xl">
              Value tier list
            </h1>
            <span className="border border-[#ddbf61]/30 bg-[#ddbf61]/10 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#ddbf61]">
              Version {valueData.version}
            </span>
          </div>
          <p className="mt-3 max-w-[56ch] text-[13px] leading-relaxed text-[#929290]">
            Which Resonators are worth your Astrite, by Prydwen. Compare overall account pull value, Tower of Adversity, or Whimpering Wastes priority.
          </p>
        </div>

        <dl className="flex gap-8 border-l border-[#383832] pl-8">
          {[
            { k: "Ranked", v: currentItems.length, tone: "text-[#fceee3]" },
            { k: "You own", v: ownedCount, tone: "text-[#70c99b]" },
            { k: "Missing", v: missingCount, tone: "text-[#ddbf61]" },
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
      <div role="tablist" aria-label="Value mode" className="mb-0! flex flex-wrap items-center gap-2 border-b border-[#383832]">
        {VALUE_MODES.map((mode) => (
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
                layoutId="value-mode-underline"
                transition={SPRING_LAYOUT}
                className="absolute inset-x-0 bottom-0 h-0.5 bg-[#ddbf61]"
              />
            )}
          </button>
        ))}
      </div>

      {/* Filters */}
      <section aria-label="Value tier filters" className="mt-0! space-y-3 border-b border-[#383832] pb-5 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <FilterLabel>Priority</FilterLabel>
          {TIER_FILTERS.map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setSelectedTier(tier)}
              aria-pressed={selectedTier === tier}
              className={cn(
                "cursor-pointer border px-3 py-1.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]",
                selectedTier === tier
                  ? "border-[#ddbf61]/60 bg-[#ddbf61]/10 font-bold text-[#ddbf61]"
                  : "border-[#383832] text-[#929290] hover:border-[#929290]/60 hover:text-[#fceee3]"
              )}
            >
              {tier === "all" ? "All" : tier}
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
                  "flex cursor-pointer items-center gap-1.5 border-l border-[#383832] px-3 py-1.5 font-mono text-[11px] transition-colors first:border-l-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#ddbf61]",
                  view === id ? "bg-[#ddbf61]/12 font-bold text-[#ddbf61]" : "bg-[#1b1b19] text-[#929290] hover:text-[#fceee3]"
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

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
          <FilterLabel>Roster</FilterLabel>
          <div role="group" aria-label="Roster" className="flex border border-[#383832]">
            {OWNERSHIP_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setOwnership(f.id)}
                aria-pressed={ownership === f.id}
                className={cn(
                  "cursor-pointer border-l border-[#383832] px-3 py-1.5 text-xs transition-colors first:border-l-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#ddbf61]",
                  ownership === f.id
                    ? "bg-[#ddbf61]/12 font-semibold text-[#ddbf61]"
                    : "bg-[#1b1b19] text-[#929290] hover:text-[#fceee3]"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setF2pOnly((v) => !v)}
            aria-pressed={f2pOnly}
            className={cn(
              "cursor-pointer border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]",
              f2pOnly
                ? "border-[#70c99b]/60 bg-[#70c99b]/12 font-semibold text-[#70c99b]"
                : "border-[#383832] bg-[#1b1b19] text-[#929290] hover:border-[#929290]/60 hover:text-[#fceee3]"
            )}
          >
            F2P friendly only
          </button>

          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex cursor-pointer items-center gap-1 border border-transparent px-2 py-1.5 font-mono text-[11px] text-[#929290] transition-colors hover:text-[#fceee3] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#ddbf61]"
            >
              <X className="h-3 w-3" /> Reset
            </button>
          )}
        </div>
      </section>

      {/* Tier sections */}
      <div className="space-y-6">
        {filteredItems.length > 0 && <RoleHeaderBar roles={visibleRoles} counts={roleCounts} />}

        {VALUE_TIERS.map((tier) => {
          const byRole = itemsByTier.get(tier);
          if (!byRole) return null;
          const total = byRole.dps.length + byRole.hybrid.length + byRole.support.length;
          if (total === 0) return null;
          const style = VALUE_TIER_STYLES[tier];

          return (
            <m.section
              key={tier}
              layout="position"
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "0px 0px -40px 0px" }}
              aria-labelledby={`value-tier-${tier}`}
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
                  <h2 id={`value-tier-${tier}`} className="text-sm font-semibold text-[#fceee3]">
                    {style.label}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#929290]">{style.note}</p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-[#929290]">
                    {total} Resonator{total === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <RoleColumns
                roles={visibleRoles}
                byRole={byRole}
                render={(items) =>
                  view === "tiles" ? (
                    <div className={TILE_GRID}>
                      {items.map((item) => (
                        <m.div key={item.characterId} {...ITEM_MOTION} className="min-w-0">
                          <PortraitTile
                            characterId={item.characterId}
                            name={item.name}
                            element={item.element}
                            rarity={item.rarity}
                            owned={ownedIdSet.has(item.characterId)}
                            title={`${item.pullPriority}. ${item.pullVerdict}`}
                            tag={item.f2pFriendly ? <span className="text-[#70c99b]">F2P</span> : undefined}
                            sub={`${item.investmentTier} invest`}
                          />
                        </m.div>
                      ))}
                    </div>
                  ) : (
                    <div className={cn("grid grid-cols-1 gap-4", visibleRoles.length === 1 && "2xl:grid-cols-2")}>
                      {items.map((item) => (
                        <ValueCard key={item.characterId} item={item} owned={ownedIdSet.has(item.characterId)} />
                      ))}
                    </div>
                  )
                }
              />
            </m.section>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="border border-dashed border-[#383832] px-5 py-14 text-center">
            <Gem className="mx-auto h-5 w-5 text-[#929290]" />
            <p className="mt-3 text-sm font-medium text-[#fceee3]">No Resonators match these filters</p>
            <p className="mt-1 text-xs text-[#929290]">Try another priority or role, or switch the roster filter.</p>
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
