import { useState, useEffect, useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { m } from "motion/react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowUpRight, Check, Globe } from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { prydwenService, type CountdownResult } from "@/services/prydwenService";
import type { RegionKey, PrydwenPhaseData, PhaseStatus } from "@/domain/prydwen";
import type { ElementType } from "@/domain/types";
import { accountDb } from "@/data/db/accountDb";
import { ELEMENT_COLOR } from "@/pages/resonators/stage/stageUtils";
import { cn } from "@/lib/cn";
import { SPRING_LAYOUT, TRANSITION, fadeUp, stagger } from "@/lib/motion";

/* ------------------------------------------------------------------ look */

// Brown sepia + dimmed treatment for ended banners (same look as the dashboard hero)
const ENDED_TINT =
  "opacity-80 [filter:grayscale(1)_sepia(0.65)_saturate(1.1)_brightness(0.58)_contrast(1.1)]";

const GOLD = "#ddbf61";
const AMBER = "#e5b76d";
const MUTED = "#929290";

/** Element accent for the featured banner. Same colors as the Resonator page, so Havoc looks the same everywhere. */
const ELEMENT_ACCENT: Record<string, string> = ELEMENT_COLOR;

const STATUS_META: Record<PhaseStatus, { label: string; color: string }> = {
  active: { label: "Live", color: GOLD },
  upcoming: { label: "Upcoming", color: AMBER },
  ended: { label: "Ended", color: MUTED },
};

const REGIONS: { key: RegionKey | "auto"; label: string }[] = [
  { key: "auto", label: "Auto" },
  { key: "asia", label: "Asia" },
  { key: "america", label: "America" },
  { key: "europe", label: "Europe" },
];

function guidePath(characterId: string) {
  return `/resonators/${characterId.replace(/^resonator:/, "")}`;
}

/* ------------------------------------------------------------ primitives */

function SectionHeading({ eyebrow, title, note }: { eyebrow: string; title: string; note?: ReactNode }) {
  return (
    <div className="mb-5 border-b border-[#383832] pb-4">
      <div className="mb-2 flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#ddbf61]">
        <span className="h-px w-5 bg-[#ddbf61]" />
        {eyebrow}
      </div>
      <h2 className="text-xl font-semibold tracking-tight text-[#fceee3] md:text-2xl">{title}</h2>
      {note && <p className="mt-1.5 max-w-[70ch] text-xs leading-relaxed text-[#929290]">{note}</p>}
    </div>
  );
}

function PanelTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-[#383832] px-4 py-3">
      <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c1b9ae]">{children}</h3>
      {aside && <span className="font-mono text-[10px] text-[#929290]">{aside}</span>}
    </div>
  );
}

function OwnedMark({ owned }: { owned: boolean }) {
  return owned ? (
    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#70c99b]">
      <Check className="h-3 w-3" /> Owned
    </span>
  ) : (
    <span className="font-mono text-[10px] text-[#929290]">Not owned</span>
  );
}

/** One row of a Resonator list: portrait, name, element, owned state. The whole row opens the guide. */
function ResonatorRow({
  characterId,
  name,
  element,
  sub,
  fallbackUrl,
  owned,
  ended,
}: {
  characterId: string;
  name: string;
  element: string;
  sub: string;
  fallbackUrl?: string;
  owned: boolean;
  ended: boolean;
}) {
  return (
    <Link
      to={guidePath(characterId)}
      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[#242421] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ddbf61]"
    >
      <div className="h-14 w-11 shrink-0 overflow-hidden border border-[#383832] bg-[#242421]">
        <AssetImage
          catalogId={characterId}
          kind="resonator"
          slot="portrait"
          itemName={name}
          element={element as ElementType}
          fallbackUrl={fallbackUrl}
          className={cn("h-full w-full object-cover", ended && ENDED_TINT)}
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold text-[#fceee3] group-hover:text-[#ddbf61]">{name}</span>
          <ElementBadge element={element as ElementType} size="sm" showLabel={false} />
        </div>
        <div className="mt-0.5 truncate text-[11px] text-[#929290]">{sub}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <OwnedMark owned={owned} />
        <ArrowUpRight className="h-3.5 w-3.5 text-[#4f5551] transition-colors group-hover:text-[#ddbf61]" />
      </div>
    </Link>
  );
}

function WeaponTile({
  icon,
  name,
  type,
  signature,
  featured,
  ended,
}: {
  icon: string;
  name: string;
  type: string;
  signature?: string;
  featured?: boolean;
  ended: boolean;
}) {
  return (
    <div
      className={cn(
        "group flex items-center gap-3 border bg-[#0f0f0e] p-3 transition-colors",
        featured ? "border-[#ddbf61]/60 hover:border-[#ddbf61]" : "border-[#383832] hover:border-[#ddbf61]/40"
      )}
    >
      <div
        className={cn(
          "flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border bg-[#1b1b19] p-1.5",
          featured ? "border-[#ddbf61]" : "border-[#383832]"
        )}
      >
        <img
          src={icon}
          alt={name}
          loading="lazy"
          className={cn("h-full w-full object-contain transition-transform group-hover:scale-105", ended && ENDED_TINT)}
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase",
              featured ? "bg-[#ddbf61] text-[#0f0f0e]" : "border border-[#383832] bg-[#242421] text-[#c1b9ae]"
            )}
          >
            {featured ? "5★ Featured" : "5★ Rerun"}
          </span>
          <span className="truncate font-mono text-[10px] text-[#929290]">{type}</span>
        </div>
        <div className="mt-1 truncate text-[13px] font-semibold text-[#fceee3]">{name}</div>
        {signature && <div className="truncate font-mono text-[10px] text-[#929290]">For {signature}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- countdown */

function useCountdown(targetIso: string, isUpcoming: boolean, active: boolean): CountdownResult | null {
  const [value, setValue] = useState<CountdownResult | null>(null);
  useEffect(() => {
    if (!targetIso || !active) {
      setValue(null);
      return;
    }
    const tick = () => setValue(prydwenService.calculateCountdown(targetIso, isUpcoming));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [targetIso, isUpcoming, active]);
  return value;
}

function CountdownCells({ value, color }: { value: CountdownResult | null; color: string }) {
  const cells: { label: string; n: number | null }[] = [
    { label: "Days", n: value ? value.days : null },
    { label: "Hours", n: value ? value.hours : null },
    { label: "Min", n: value ? value.minutes : null },
    { label: "Sec", n: value ? value.seconds : null },
  ];
  return (
    <div className="grid grid-cols-4 divide-x divide-[#383832] border border-[#383832] bg-[#0f0f0e]">
      {cells.map((c) => (
        <div key={c.label} className="px-2 py-2.5 text-center">
          {/* Keyed by the text: each change drops in from just above, like a tick. */}
          <m.div
            key={c.n === null ? "--" : String(c.n)}
            initial={{ opacity: 0.25, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={TRANSITION.fast}
            className="font-mono text-2xl font-semibold tabular-nums leading-none sm:text-3xl"
            style={{ color }}
          >
            {c.n === null ? "--" : String(c.n).padStart(2, "0")}
          </m.div>
          <div className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#929290]">{c.label}</div>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------- phase section */

interface PhaseViewProps {
  phaseData: PrydwenPhaseData;
  status: PhaseStatus;
  selectedRegion: RegionKey | "auto";
  ownedIdSet: Set<string>;
}

function PhaseView({ phaseData, status, selectedRegion, ownedIdSet }: PhaseViewProps) {
  const main = phaseData.mainBanner;
  const isLive = status === "active";
  const isEnded = status === "ended";
  const isUpcoming = status === "upcoming";
  const statusMeta = STATUS_META[status];

  const effectiveRegion = selectedRegion === "auto" ? prydwenService.detectUserRegion() : selectedRegion;
  const regionConfig = phaseData.regions?.[effectiveRegion];

  const targetIso = useMemo(() => {
    if (isUpcoming && regionConfig?.startDateIso) return regionConfig.startDateIso;
    if (isLive && regionConfig?.endDateIso) return regionConfig.endDateIso;
    return "";
  }, [isUpcoming, isLive, regionConfig]);

  const countdown = useCountdown(targetIso, isUpcoming, !isEnded);

  // Where the featured Resonator sits on the Prydwen tier list, if anywhere.
  const tierCharacter = useMemo(() => {
    const chars = prydwenService.getTierList().modes?.toa?.characters || [];
    return chars.find(
      (c) =>
        c.characterId.toLowerCase() === main.characterId.toLowerCase() ||
        c.name.toLowerCase() === main.name.toLowerCase()
    );
  }, [main]);

  const accent = isEnded ? MUTED : (ELEMENT_ACCENT[main.element] ?? GOLD);
  const bannerArtUrl =
    main.bannerImage ||
    (main.image && (main.image.includes("bannners") || main.image.includes("generic")) ? main.image : undefined);
  const badgeText = isEnded ? "Ended" : isUpcoming ? "Next featured 5★" : main.isDebut ? "New debut 5★" : "Featured 5★";
  const owned = ownedIdSet.has(main.characterId);

  return (
    <m.div variants={stagger(0.07)} initial="hidden" animate="show" className="space-y-8">
      {/* Phase heading */}
      <m.div variants={fadeUp} className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#929290]">
            Version {phaseData.version}
          </div>
          <div className="mt-1 flex items-center gap-3">
            <h2 className="text-2xl font-semibold tracking-tight text-[#fceee3] md:text-3xl">{phaseData.phase}</h2>
            <span
              className="inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider"
              style={{ color: statusMeta.color, borderColor: `${statusMeta.color}55`, backgroundColor: `${statusMeta.color}14` }}
            >
              <span className="relative flex h-1.5 w-1.5">
                {isLive && (
                  <span
                    className="absolute inline-flex h-full w-full animate-ping opacity-75"
                    style={{ backgroundColor: statusMeta.color }}
                  />
                )}
                <span className="relative inline-flex h-1.5 w-1.5" style={{ backgroundColor: statusMeta.color }} />
              </span>
              {statusMeta.label}
            </span>
          </div>
        </div>
        <div className="font-mono text-xs text-[#929290]">
          {phaseData.startDate} <span className="mx-1 text-[#4f5551]">→</span> {phaseData.endDate}
        </div>
      </m.div>

      {/* Featured banner */}
      <m.div
        variants={fadeUp}
        className="relative grid overflow-hidden border bg-[#1b1b19] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
        style={{ borderColor: isEnded ? "#383832" : `${accent}66` }}
      >
        {/* Art */}
        {/* Always 16:9 (the banner's own ratio) and shown whole, so the height never depends on the image
            or on which phase tab is open. */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0f0f0e]">
          {bannerArtUrl ? (
            <img
              src={bannerArtUrl}
              alt={`${main.name} banner`}
              loading="lazy"
              className={cn("absolute inset-0 h-full w-full object-contain", isEnded && ENDED_TINT)}
            />
          ) : (
            <>
              <div
                className="absolute inset-0"
                style={{ background: `radial-gradient(ellipse at 50% 40%, ${accent}33, transparent 65%)` }}
              />
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <div className="h-full max-h-[340px] w-auto">
                  <AssetImage
                    catalogId={main.characterId}
                    kind="resonator"
                    slot="portrait"
                    itemName={main.name}
                    element={main.element}
                    fallbackUrl={main.fallbackImage}
                    className={cn("h-full w-full object-contain", isEnded && ENDED_TINT)}
                  />
                </div>
              </div>
            </>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f0f0e]/90 via-transparent to-transparent" />
          <div
            className="absolute left-3 top-3 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider"
            style={{ backgroundColor: isEnded ? "#242421" : accent, color: isEnded ? "#c1b9ae" : "#0f0f0e" }}
          >
            {badgeText}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-4 pb-3">
            <span className="truncate text-xs font-semibold text-[#fceee3]">Signature: {main.signatureWeapon.name}</span>
            <span className="shrink-0 font-mono text-[10px] font-bold" style={{ color: accent }}>
              5★ {main.signatureWeapon.type}
            </span>
          </div>
        </div>

        {/* Details */}
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="line-clamp-2 text-3xl font-semibold leading-tight tracking-tight text-[#fceee3] sm:text-4xl">
                {main.name}
              </h3>
            </div>
            {main.title && <p className="mt-1 text-xs italic text-[#929290]">"{main.title}"</p>}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <ElementBadge element={main.element} />
              <span className="font-mono text-xs text-[#929290]">5★ {main.weaponType}</span>
              <OwnedMark owned={owned} />
            </div>
          </div>

          {main.briefDescription && (
            <p className="line-clamp-3 max-w-[60ch] text-[13px] leading-[1.7] text-[#c1b9ae]">{main.briefDescription}</p>
          )}

          {/* Timer */}
          <div className="mt-auto space-y-2.5">
            {isEnded ? (
              <div className="border border-[#383832] bg-[#0f0f0e] px-4 py-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">Convene ended</div>
                <div className="mt-1 font-mono text-sm text-[#c1b9ae]">{phaseData.endDate}</div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">
                  <span>{isUpcoming ? "Starts in" : "Ends in"}</span>
                  <span className="inline-flex items-center gap-1 normal-case tracking-normal">
                    <Globe className="h-3 w-3" />
                    {effectiveRegion}
                  </span>
                </div>
                <CountdownCells value={countdown} color={accent} />
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to={guidePath(main.characterId)}
              className="inline-flex h-10 items-center gap-2 bg-[#ddbf61] px-4 text-xs font-semibold text-[#0f0f0e] transition-colors hover:bg-[#ead17f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1b19]"
            >
              {main.name} build and kit <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/tier-list"
              className="inline-flex h-10 items-center gap-2 border border-[#fceee3]/20 px-4 text-xs font-medium text-[#fceee3] transition-colors hover:border-[#ddbf61]/60 hover:text-[#ddbf61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
            >
              {tierCharacter ? `Tier ${tierCharacter.tier} on Prydwen` : "View tier list"}
            </Link>
          </div>
        </div>
      </m.div>

      {/* Reruns and 4★ */}
      <m.div variants={fadeUp} className="grid gap-6 lg:grid-cols-2">
        <div className="border border-[#383832] bg-[#1b1b19]">
          <PanelTitle aside={`${phaseData.rerunBanners.length}`}>5★ rerun convenes</PanelTitle>
          <div className="divide-y divide-[#383832]/70">
            {phaseData.rerunBanners.map((b) => (
              <ResonatorRow
                key={b.characterId}
                characterId={b.characterId}
                name={b.name}
                element={b.element}
                sub={`${b.signatureWeapon.name} · 5★ ${b.signatureWeapon.type}`}
                fallbackUrl={b.fallbackImage}
                owned={ownedIdSet.has(b.characterId)}
                ended={isEnded}
              />
            ))}
          </div>
        </div>

        <div className="border border-[#383832] bg-[#1b1b19]">
          <PanelTitle aside={`${phaseData.fourStars.length}`}>4★ rate-up Resonators</PanelTitle>
          <div className="divide-y divide-[#383832]/70">
            {phaseData.fourStars.map((r) => (
              <ResonatorRow
                key={r.characterId}
                characterId={r.characterId}
                name={r.name}
                element={r.element}
                sub={`4★ ${r.weaponType}`}
                fallbackUrl={r.image}
                owned={ownedIdSet.has(r.characterId)}
                ended={isEnded}
              />
            ))}
          </div>
        </div>
      </m.div>

      {/* Weapon convenes */}
      {phaseData.weaponBanners && (
        <m.div variants={fadeUp} className="border border-[#383832] bg-[#1b1b19]">
          <PanelTitle aside="Pity 80 · featured weapon guaranteed">Weapon convenes</PanelTitle>
          <div className="space-y-4 p-4">
            <div className="grid gap-3 md:grid-cols-3">
              <WeaponTile
                featured
                ended={isEnded}
                icon={phaseData.weaponBanners.featuredWeapon.icon}
                name={phaseData.weaponBanners.featuredWeapon.name}
                type={phaseData.weaponBanners.featuredWeapon.type}
                signature={phaseData.weaponBanners.featuredWeapon.featuredForResonator}
              />
              {phaseData.weaponBanners.rerunWeapons.map((rw) => (
                <WeaponTile
                  key={rw.weaponId}
                  ended={isEnded}
                  icon={rw.icon}
                  name={rw.name}
                  type={rw.type}
                  signature={rw.featuredForResonator}
                />
              ))}
            </div>

            {phaseData.weaponBanners.fourStars.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[#383832]/70 pt-4">
                <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#929290]">
                  4★ weapon rate-ups
                </span>
                {phaseData.weaponBanners.fourStars.map((w4) => (
                  <span
                    key={w4.weaponId}
                    className="inline-flex items-center gap-1.5 border border-[#383832] bg-[#0f0f0e] px-2.5 py-1"
                  >
                    {w4.icon && <img src={w4.icon} alt="" className="h-4 w-4 object-contain" />}
                    <span className="text-[11px] font-semibold text-[#fceee3]">{w4.name}</span>
                    <span className="font-mono text-[9px] text-[#929290]">{w4.type}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </m.div>
      )}
    </m.div>
  );
}

/* ------------------------------------------------------------------ page */

export function BannersPage() {
  const [banners] = useState(() => prydwenService.getBanners());
  const [selectedRegion, setSelectedRegion] = useState<RegionKey | "auto">("auto");
  const [selectedPhaseId, setSelectedPhaseId] = useState<string | null>(null);

  const ownedResonators = useLiveQuery(() => accountDb.resonators.toArray(), []);
  const ownedIdSet = useMemo(
    () => new Set((ownedResonators || []).filter((r) => r.owned).map((r) => r.characterId)),
    [ownedResonators]
  );

  // The live phase comes first, then upcoming, then ended (the service decides the order).
  const orderedPhases = useMemo(
    () => prydwenService.getActivePhaseData(selectedRegion).orderedPhases,
    [selectedRegion]
  );

  const activePhase = orderedPhases.find((p) => p.id === selectedPhaseId) ?? orderedPhases[0];
  const hasReverbs = Boolean(banners.starpathReverb || banners.tideforgeReverb);
  const upcoming = banners.upcomingBanners || [];

  // Deep links (#phase-2, #special-reverbs, #teased-banners): pick the phase tab or scroll to the section.
  useEffect(() => {
    const id = window.location.hash.replace(/^#/, "");
    if (!id) return;
    if (orderedPhases.some((p) => p.id === id)) {
      setSelectedPhaseId(id);
      return;
    }
    const el = document.getElementById(id);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function scrollToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <PageContainer className="space-y-10 md:space-y-12" maxWidth="wide">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <div className="mb-3 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddbf61]">
            <span className="h-px w-8 bg-[#ddbf61]" />
            Convene archive
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-4xl font-semibold leading-none tracking-tight text-[#fceee3] md:text-5xl">Banners</h1>
            <span className="border border-[#ddbf61]/30 bg-[#ddbf61]/10 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#ddbf61]">
              Version {banners.version}
            </span>
          </div>
          <p className="mt-3 max-w-[56ch] text-[13px] leading-relaxed text-[#929290]">
            What is on now, what is next, and what is rumored. Source: Prydwen.
          </p>
        </div>

        {/* Server zone */}
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">
            <Globe className="h-3 w-3" /> Server zone
          </div>
          <div role="group" aria-label="Server zone" className="flex border border-[#383832]">
            {REGIONS.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={selectedRegion === r.key}
                onClick={() => setSelectedRegion(r.key)}
                className={cn(
                  "cursor-pointer border-l border-[#383832] px-3 py-1.5 font-mono text-[11px] transition-colors first:border-l-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#ddbf61]",
                  selectedRegion === r.key
                    ? "bg-[#ddbf61]/12 font-bold text-[#ddbf61]"
                    : "bg-[#1b1b19] text-[#929290] hover:text-[#fceee3]"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Phases */}
      <section id="phases" className="scroll-mt-6">
        <div role="tablist" aria-label="Banner phases" className="mb-8 flex flex-wrap items-stretch gap-2 border-b border-[#383832]">
          {orderedPhases.map((p) => {
            const meta = STATUS_META[p.status];
            const selected = activePhase?.id === p.id;
            return (
              <button
                key={p.id}
                id={`tab-${p.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setSelectedPhaseId(p.id)}
                className={cn(
                  "relative -mb-px flex cursor-pointer items-center gap-2.5 px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#ddbf61]",
                  selected ? "text-[#fceee3]" : "text-[#929290] hover:text-[#fceee3]"
                )}
              >
                <span className="h-1.5 w-1.5 shrink-0" style={{ backgroundColor: meta.color }} />
                <span className="text-sm font-semibold">{p.phaseData.phase}</span>
                <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: meta.color }}>
                  {meta.label}
                </span>
                {selected && (
                  <m.span
                    layoutId="phase-tab-underline"
                    transition={SPRING_LAYOUT}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#ddbf61]"
                  />
                )}
              </button>
            );
          })}
          <div className="ml-auto hidden items-center gap-2 pb-2 sm:flex">
            {hasReverbs && (
              <button
                type="button"
                onClick={() => scrollToSection("special-reverbs")}
                className="cursor-pointer px-2 py-1 font-mono text-[11px] text-[#929290] transition-colors hover:text-[#ddbf61]"
              >
                Special convenes ↓
              </button>
            )}
            {upcoming.length > 0 && (
              <button
                type="button"
                onClick={() => scrollToSection("teased-banners")}
                className="cursor-pointer px-2 py-1 font-mono text-[11px] text-[#929290] transition-colors hover:text-[#ddbf61]"
              >
                Teased ↓
              </button>
            )}
          </div>
        </div>

        {activePhase && (
          <div role="tabpanel" aria-labelledby={`tab-${activePhase.id}`} id={activePhase.id} className="scroll-mt-6">
            <PhaseView
              key={activePhase.id}
              phaseData={activePhase.phaseData}
              status={activePhase.status}
              selectedRegion={selectedRegion}
              ownedIdSet={ownedIdSet}
            />
          </div>
        )}
      </section>

      {/* Special selective convenes */}
      {hasReverbs && (
        <section id="special-reverbs" className="scroll-mt-6">
          <SectionHeading
            eyebrow="Always on"
            title="Special selective convenes"
            note={`Active through Version ${banners.version} (${banners.startDate} – ${banners.phase2?.endDate || banners.endDate}). You can switch the target at any time.`}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            {banners.starpathReverb && (
              <div className="overflow-hidden border border-[#ddbf61]/40 bg-[#1b1b19]">
                {banners.starpathReverb.bannerImage && (
                  <div className="relative aspect-[21/9] w-full overflow-hidden bg-[#0f0f0e]">
                    <img
                      src={banners.starpathReverb.bannerImage}
                      alt={banners.starpathReverb.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1b1b19] via-transparent to-transparent" />
                  </div>
                )}
                <div className="space-y-1.5 border-b border-[#383832] px-4 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[#fceee3]">{banners.starpathReverb.name}</h3>
                    <span className="border border-[#ddbf61]/30 bg-[#ddbf61]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#ddbf61]">
                      5★ Resonator select
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#c1b9ae]">{banners.starpathReverb.description}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
                  {banners.starpathReverb.items.map((item) => (
                    <Link
                      key={item.characterId}
                      to={guidePath(item.characterId)}
                      className="group flex flex-col border border-[#383832] bg-[#0f0f0e] p-2 transition-colors hover:border-[#ddbf61]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
                    >
                      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#1b1b19]">
                        <AssetImage
                          catalogId={item.characterId}
                          kind="resonator"
                          slot="portrait"
                          itemName={item.name}
                          element={item.element}
                          fallbackUrl={item.fallbackImage}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-semibold text-[#fceee3] group-hover:text-[#ddbf61]">
                          {item.name}
                        </span>
                        <ElementBadge element={item.element} size="sm" showLabel={false} />
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-1">
                        <span className="truncate font-mono text-[10px] text-[#929290]">{item.weaponType}</span>
                        <OwnedMark owned={ownedIdSet.has(item.characterId)} />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {banners.tideforgeReverb && (
              <div className="overflow-hidden border border-[#b39a53]/40 bg-[#1b1b19]">
                {banners.tideforgeReverb.bannerImage && (
                  <div className="relative aspect-[21/9] w-full overflow-hidden bg-[#0f0f0e]">
                    <img
                      src={banners.tideforgeReverb.bannerImage}
                      alt={banners.tideforgeReverb.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1b1b19] via-transparent to-transparent" />
                  </div>
                )}
                <div className="space-y-1.5 border-b border-[#383832] px-4 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[#fceee3]">{banners.tideforgeReverb.name}</h3>
                    <span className="border border-[#b39a53]/30 bg-[#b39a53]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#b39a53]">
                      5★ Weapon select
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#c1b9ae]">{banners.tideforgeReverb.description}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
                  {banners.tideforgeReverb.items.map((item) => (
                    <div
                      key={item.weaponId}
                      className="flex flex-col border border-[#383832] bg-[#0f0f0e] p-2 transition-colors hover:border-[#ddbf61]/60"
                    >
                      <div className="flex aspect-[4/5] w-full items-center justify-center overflow-hidden bg-[#1b1b19] p-2">
                        <img src={item.icon} alt={item.name} loading="lazy" className="h-full w-full object-contain" />
                      </div>
                      <span className="mt-2 truncate text-xs font-semibold text-[#fceee3]">{item.name}</span>
                      <span className="truncate font-mono text-[10px] text-[#929290]">{item.type}</span>
                      <span className="mt-1 truncate border-t border-[#383832]/60 pt-1 font-mono text-[10px] text-[#ddbf61]">
                        For {item.signatureForResonator}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Teased and future banners */}
      {upcoming.length > 0 && (
        <section id="teased-banners" className="scroll-mt-6">
          <SectionHeading
            eyebrow="Rumored"
            title="Teased and future banners"
            note="Tracked by Prydwen from leaks and teasers. Dates and lineups can still change."
          />

          <m.div
            variants={stagger(0.1)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "0px 0px -60px 0px" }}
            className="grid gap-5 md:grid-cols-2"
          >
            {upcoming.map((u) => (
              <m.article
                key={u.id}
                variants={fadeUp}
                className="group flex flex-col overflow-hidden border border-[#383832] bg-[#1b1b19] transition-colors hover:border-[#ddbf61]/50"
              >
                <div className="relative h-[220px] w-full overflow-hidden bg-gradient-to-br from-[#242421] via-[#191916] to-[#0f0f0e] sm:h-[250px]">
                  <img
                    src={u.image}
                    alt={u.name}
                    loading="lazy"
                    style={{ transform: u.transformStyle ? u.transformStyle : "scale(1.2)" }}
                    className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f0f0e] via-transparent to-black/30" />
                  <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                    <span className="border-b-2 border-b-[#ddbf61] bg-[#161613]/90 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#fceee3]">
                      5★
                    </span>
                    <span className="inline-flex items-center gap-1.5 border border-[#383832] bg-[#0f0f0e]/90 px-2.5 py-1 font-mono text-[10px] text-[#fceee3] backdrop-blur-xs">
                      <span className="h-1.5 w-1.5 bg-[#e5b76d]" />
                      {u.expectedStart}
                    </span>
                  </div>
                  <h3 className="absolute bottom-3 left-4 text-2xl font-semibold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:text-3xl">
                    {u.name}
                  </h3>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#929290]">
                    {u.expectedPatch}
                  </div>
                  <p className="flex-1 text-[13px] leading-[1.7] text-[#c1b9ae]">{u.description}</p>
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#383832] pt-3">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#929290]">
                      Rate-up
                    </span>
                    <span className="border border-[#ddbf61]/40 bg-[#ddbf61]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#ddbf61]">
                      {u.featuredRateUp}
                    </span>
                  </div>
                </div>
              </m.article>
            ))}
          </m.div>
        </section>
      )}
    </PageContainer>
  );
}
