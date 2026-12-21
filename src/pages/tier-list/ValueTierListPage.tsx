import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowUpRight, Check, Gem, X } from "lucide-react";
import { m } from "motion/react";
import { CountUp } from "@/components/ui/CountUp";
import { ITEM_MOTION, fadeUp } from "@/lib/motion";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService } from "@/services/prydwenService";
import type { PrydwenValueTier, PrydwenValueTierItem } from "@/domain/prydwen";
import { accountDb } from "@/data/db/accountDb";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ data */

const VALUE_TIERS: PrydwenValueTier[] = ["SS", "S", "A", "B"];

const VALUE_TIER_STYLES: Record<PrydwenValueTier, { label: string; note: string; color: string; filled: boolean }> = {
  SS: { label: "Account defining", note: "Must-pull, transformative", color: "#ddbf61", filled: true },
  S: { label: "High priority", note: "Core meta value", color: "#ddbf61", filled: false },
  A: { label: "Strong choice", note: "Specialized value", color: "#c1b9ae", filled: false },
  B: { label: "Situational", note: "Luxury or niche value", color: "#777770", filled: false },
};

const TIER_FILTERS: (PrydwenValueTier | "all")[] = ["all", "SS", "S", "A", "B"];

const OWNERSHIP_FILTERS = [
  { id: "all", label: "All" },
  { id: "missing", label: "Not owned" },
  { id: "owned", label: "In roster" },
] as const;

type Ownership = (typeof OWNERSHIP_FILTERS)[number]["id"];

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
            slot="portrait"
            itemName={item.name}
            element={item.element}
            className="h-full w-full object-contain"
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
  const [selectedTier, setSelectedTier] = useState<PrydwenValueTier | "all">("all");
  const [ownership, setOwnership] = useState<Ownership>("all");
  const [f2pOnly, setF2pOnly] = useState(false);

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = useMemo(
    () => new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId)),
    [ownedResonators]
  );

  const filteredItems = useMemo(
    () =>
      valueData.items.filter((item) => {
        if (selectedTier !== "all" && item.tier !== selectedTier) return false;
        if (f2pOnly && !item.f2pFriendly) return false;
        const owned = ownedIdSet.has(item.characterId);
        if (ownership === "missing" && owned) return false;
        if (ownership === "owned" && !owned) return false;
        return true;
      }),
    [valueData.items, selectedTier, ownership, f2pOnly, ownedIdSet]
  );

  const itemsByTier = useMemo(() => {
    const groups: Record<PrydwenValueTier, PrydwenValueTierItem[]> = { SS: [], S: [], A: [], B: [] };
    for (const item of filteredItems) groups[item.tier].push(item);
    return groups;
  }, [filteredItems]);

  const ownedCount = valueData.items.filter((i) => ownedIdSet.has(i.characterId)).length;
  const missingCount = valueData.items.length - ownedCount;
  const filtersActive = selectedTier !== "all" || ownership !== "all" || f2pOnly;

  function clearFilters() {
    setSelectedTier("all");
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
            Which Resonators are worth your Astrite, by Prydwen. Use it to decide what to pull next.
          </p>
        </div>

        <dl className="flex gap-8 border-l border-[#383832] pl-8">
          {[
            { k: "Ranked", v: valueData.items.length, tone: "text-[#fceee3]" },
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

      {/* Filters */}
      <section aria-label="Value tier filters" className="space-y-3 border-y border-[#383832] py-5">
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
              "ml-2 flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]",
              f2pOnly
                ? "border-[#70c99b]/60 bg-[#70c99b]/10 font-semibold text-[#70c99b]"
                : "border-[#383832] text-[#929290] hover:border-[#929290]/60 hover:text-[#fceee3]"
            )}
          >
            <span
              className={cn(
                "flex h-3.5 w-3.5 items-center justify-center border",
                f2pOnly ? "border-[#70c99b] bg-[#70c99b] text-[#0f0f0e]" : "border-[#4f5551]"
              )}
            >
              {f2pOnly && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
            </span>
            F2P friendly only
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
        {VALUE_TIERS.map((tier) => {
          const items = itemsByTier[tier];
          if (items.length === 0) return null;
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
                    {items.length} Resonator{items.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {items.map((item) => (
                  <ValueCard key={item.characterId} item={item} owned={ownedIdSet.has(item.characterId)} />
                ))}
              </div>
            </m.section>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="border border-dashed border-[#383832] px-5 py-14 text-center">
            <Gem className="mx-auto h-5 w-5 text-[#929290]" />
            <p className="mt-3 text-sm font-medium text-[#fceee3]">No Resonators match these filters</p>
            <p className="mt-1 text-xs text-[#929290]">Try another priority, or switch the roster filter.</p>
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
