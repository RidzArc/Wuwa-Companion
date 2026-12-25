import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen, Cloud, Disc3, LayoutGrid, Sparkles, Sword, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { KuroSyncModal } from "@/components/domain/KuroSyncModal";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import { AnimatePresence, m } from "motion/react";
import { cn } from "@/lib/cn";
import { EASE_OUT } from "@/lib/motion";
import type { CharacterCatalogItem, ResonatorInstance } from "@/domain/types";
import { ResonatorDetailTab } from "./detail/ResonatorDetailTab";
import { ResonatorEchoesTab } from "./detail/ResonatorEchoesTab";
import { ResonatorForteTab } from "./detail/ResonatorForteTab";
import { ResonatorWeaponTab } from "./detail/ResonatorWeaponTab";
import { OverviewPanel } from "./stage/OverviewPanel";
import { ResonatorStage } from "./stage/ResonatorStage";
import { RosterDrawer } from "./stage/RosterDrawer";
import { NameMarquee } from "./stage/NameMarquee";
import { RosterRail } from "./stage/RosterRail";
import { Spotlight } from "./stage/Spotlight";
import { ELEMENT_COLOR, compareByOptimize, type RosterEntry } from "./stage/stageUtils";
import { useResonatorWorkspace } from "./useResonatorWorkspace";

type TabId = "detail" | "overview" | "echoes" | "forte" | "weapon";

const TABS: { id: TabId; label: string; short: string; icon: LucideIcon }[] = [
  { id: "detail", label: "Details", short: "Detail", icon: BookOpen },
  { id: "overview", label: "Overview", short: "Overview", icon: User },
  { id: "echoes", label: "Echo", short: "Echo", icon: Disc3 },
  { id: "forte", label: "Skill", short: "Skill", icon: Sparkles },
  { id: "weapon", label: "Weapon", short: "Weapon", icon: Sword },
];

export function ResonatorsPage() {
  const catalogCharacters = useLiveQuery<CharacterCatalogItem[]>(() => catalogRepo.getCharacters(), []);
  const accountResonators = useLiveQuery<ResonatorInstance[]>(() => resonatorsRepo.getAll(), []);

  // /resonators/:id preselects that character. The URL wins over local state, and picking a character updates the URL.
  const { id: routeParam } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [kuroSyncOpen, setKuroSyncOpen] = useState(false);
  // Stable random number so the logged-out default pick does not change on re-render.
  const randomSeed = useRef(Math.random());

  // Every catalog character, paired with the account's instance when owned.
  const entries: RosterEntry[] = useMemo(() => {
    if (!catalogCharacters) return [];
    const byCharacter = new Map<string, ResonatorInstance>();
    for (const res of accountResonators ?? []) byCharacter.set(res.characterId, res);
    return catalogCharacters.map((catalog) => {
      const instance = byCharacter.get(catalog.id) ?? null;
      return { catalog, instance, isOwned: Boolean(instance?.owned) };
    });
  }, [catalogCharacters, accountResonators]);

  // Catalog id that the URL points at (accepts "yangyang-xuanling" and "resonator:yangyang-xuanling").
  const routeCatalogId = useMemo(() => {
    if (!routeParam) return undefined;
    const wanted = decodeURIComponent(routeParam).toLowerCase();
    return entries.find((e) => {
      const cid = e.catalog.id.toLowerCase();
      return cid === wanted || cid === `resonator:${wanted}` || e.instance?.id === routeParam;
    })?.catalog.id;
  }, [routeParam, entries]);

  function handleSelect(id: string) {
    setSelectedId(id);
    navigate(`/resonators/${id.replace(/^resonator:/, "")}`, { replace: true });
  }

  const ownedEntries = useMemo(() => entries.filter((e) => e.isOwned).sort(compareByOptimize), [entries]);
  // "Logged in" here means the account actually has a roster (synced or added by hand).
  const loggedIn = ownedEntries.length > 0;

  // Rail: owned only when logged in, otherwise everyone.
  const railEntries = useMemo(
    () => (loggedIn ? ownedEntries : [...entries].sort(compareByOptimize)),
    [loggedIn, ownedEntries, entries]
  );

  // Auto pick: best owned build, or a random 5-star when there is no roster.
  const autoId = useMemo(() => {
    if (ownedEntries.length > 0) return ownedEntries[0].catalog.id;
    const pool = entries.filter((e) => e.catalog.rarity === 5);
    const source = pool.length > 0 ? pool : entries;
    if (source.length === 0) return undefined;
    return source[Math.floor(randomSeed.current * source.length)].catalog.id;
  }, [ownedEntries, entries]);

  const effectiveId = routeCatalogId ?? selectedId ?? autoId;
  const autoPicked = routeCatalogId === undefined && selectedId === null;
  const entry = entries.find((e) => e.catalog.id === effectiveId);

  const workspace = useResonatorWorkspace({
    catalogItem: entry?.catalog,
    resonator: entry?.instance ?? undefined,
    loadEncore: true,
  });

  const activeTabMeta = TABS.find((t) => t.id === activeTab) ?? TABS[1];
  const ActiveIcon = activeTabMeta.icon;
  const ownedCount = ownedEntries.length;

  // Upcoming resonators only have the Overview tab available (no guide data yet).
  useEffect(() => {
    if (entry?.catalog?.isUpcoming && activeTab !== "overview") {
      setActiveTab("overview");
    }
  }, [entry?.catalog?.isUpcoming, activeTab]);

  if (!catalogCharacters || !accountResonators) {
    return (
      <div className="flex h-[calc(100vh-3rem)] items-center justify-center text-xs text-[#929290]">
        Loading Resonator archive…
      </div>
    );
  }

  if (!entry || !workspace.effectiveResonator) {
    return (
      <div className="flex h-[calc(100vh-3rem)] flex-col items-center justify-center gap-3 text-center">
        <div className="text-lg font-semibold text-[#FCEEE3]">No Resonators in the catalog</div>
        <div className="text-xs text-[#C1B9AE]">The local catalog is empty, so there is nothing to show yet.</div>
      </div>
    );
  }

  const { catalog } = entry;
  const color = ELEMENT_COLOR[catalog.element];

  return (
    <div className="relative flex min-h-[760px] flex-col overflow-hidden bg-[#0f0f0e] lg:-mb-12 lg:h-screen lg:min-h-[640px] lg:flex-row">
      {/* ambient layers */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: "radial-gradient(90% 55% at 50% 112%, rgba(221,191,97,0.10), transparent 60%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "linear-gradient(rgba(252,238,227,0.022) 1px, transparent 1px)",
          backgroundSize: "100% 48px",
        }}
      />

      {/* Endless running name on a diagonal, corner to corner across the whole page (behind the stage and the side
          panels). Speeds up and swaps whenever another Resonator is picked.
          Very wide strip, centred and rotated; the page clips what sticks out. Change rotate(...) to tilt it more or less. */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 w-[220%] select-none font-extrabold uppercase leading-none tracking-[0.04em] text-[#FCEEE3]/[0.045]"
        style={{ fontSize: "clamp(72px, 11vw, 150px)", transform: "translate(-50%, -50%) rotate(34deg)" }}
      >
        <NameMarquee name={catalog.name} element={catalog.element} />
      </div>

      {/* header: active tab */}
      <div className="absolute left-6 top-5 z-10 flex items-center gap-3.5">
        <div className="flex h-11 w-11 items-center justify-center border border-[#DDBF61] bg-[#DDBF61]/10">
          <ActiveIcon className="h-[22px] w-[22px] text-[#DDBF61]" />
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929290]">
            Resonators / {catalog.name}
          </div>
          <div className="text-[22px] font-semibold leading-tight text-[#FCEEE3]">{activeTabMeta.label}</div>
        </div>
      </div>

      {/* header: account chip */}
      <div className="absolute right-6 top-5 z-10">
        {loggedIn ? (
          <button
            type="button"
            onClick={() => setKuroSyncOpen(true)}
            title="Re-sync your Kuro account"
            className="flex h-9 cursor-pointer items-center gap-2.5 border border-[#383832] bg-[#1B1B19]/90 px-3.5 text-xs text-[#C1B9AE] transition-colors hover:border-[#DDBF61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DDBF61]"
          >
            <span className="h-[7px] w-[7px] rounded-full bg-[#70C99B]" />
            <span className="font-mono text-[#DDBF61]">
              {ownedCount} / {entries.length} owned
            </span>
            <Cloud className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setKuroSyncOpen(true)}
            className="flex h-9 cursor-pointer items-center gap-2.5 border border-[#DDBF61]/50 bg-[#DDBF61]/10 px-3.5 text-xs font-semibold text-[#DDBF61] transition-colors hover:bg-[#DDBF61]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DDBF61]"
          >
            <Cloud className="h-3.5 w-3.5" />
            Sync Kuro account to see your roster
          </button>
        )}
      </div>

      {/* left: roster rail */}
      <div className="relative z-10 flex shrink-0 flex-col px-6 pb-4 pt-24 max-lg:h-[110px] max-lg:pb-2 max-lg:pt-20 lg:w-[120px] lg:pb-[152px] lg:pt-[84px]">
        <RosterRail
          entries={railEntries}
          selectedId={effectiveId}
          onSelect={handleSelect}
          label={loggedIn ? "Owned" : "All"}
        />
      </div>

      {/* centre: stage */}
      <div className="relative min-h-[420px] min-w-0 flex-1">
        <Spotlight color={color} />
        <div className="absolute inset-x-0 -bottom-14 top-32 flex justify-center">
          {/* scale-[1.2] enlarges the art from the feet up; change it to tune the size */}
          <div className="h-full w-full origin-bottom scale-[1.2]">
            <ResonatorStage
              catalog={catalog}
              encoreDetail={workspace.encoreDetail}
              loading={workspace.encoreLoading}
            />
          </div>
        </div>
      </div>

      {/* right: info panel */}
      {/* Same width for every tab, so switching tabs never shifts the stage. */}
      <div className="relative z-10 shrink-0 px-4 max-lg:pb-6 lg:w-[580px] lg:max-w-[46vw] lg:pb-[92px] lg:pt-[108px]">
        <div
          className="h-full overflow-y-auto overflow-x-hidden p-3"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#383832 transparent" }}
        >
          {/* Keyed by tab: the old tab slides out to the right, then the new one slides in from the right
              (picking another character does not replay it). */}
          <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={activeTab}
            initial={{ opacity: 0, x: 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 48 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
          >
            {activeTab === "overview" && (
              <div className="p-3">
                <OverviewPanel
                  key={catalog.id}
                  entry={entry}
                  kuroGuide={workspace.kuroGuide}
                  calculatedStats={workspace.calculatedStats}
                  autoPicked={autoPicked}
                  loggedIn={loggedIn}
                />
              </div>
            )}
            {activeTab === "echoes" && (
              <ResonatorEchoesTab
                resonator={workspace.effectiveResonator}
                equippedEchoes={workspace.equippedEchoes}
                echoCatalogMap={workspace.echoCatalogMap}
                sonataMap={workspace.sonataMap}
                activeSonataSynergies={workspace.activeSonataSynergies}
                totalEchoCost={workspace.totalEchoCost}
                kuroGuide={workspace.kuroGuide}
                compact
              />
            )}
            {activeTab === "forte" && (
              <ResonatorForteTab resonator={workspace.effectiveResonator} kuroGuide={workspace.kuroGuide} />
            )}
            {activeTab === "weapon" && (
              <ResonatorWeaponTab
                resonator={workspace.effectiveResonator}
                catalogItem={catalog}
                assignedWeapon={workspace.assignedWeapon}
                weaponCatalog={workspace.weaponCatalog}
                kuroGuide={workspace.kuroGuide}
                compact
              />
            )}
            {activeTab === "detail" && (
              <ResonatorDetailTab
                catalogItem={catalog}
                encoreDetail={workspace.encoreDetail}
                loading={workspace.encoreLoading}
                hidePortrait
              />
            )}
          </m.div>
          </AnimatePresence>
        </div>
      </div>

      {/* far right: tab rail */}
      <div
        role="tablist"
        aria-label="Resonator information"
        className="relative z-10 flex shrink-0 gap-2 px-3 max-lg:justify-center max-lg:pb-6 lg:w-[88px] lg:flex-col lg:pt-[108px]"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const on = tab.id === activeTab;
          const isUpcoming = Boolean(catalog?.isUpcoming);
          const disabled = isUpcoming && tab.id !== "overview";
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={on}
              aria-label={tab.label}
              title={disabled ? `No data yet for upcoming resonator ${catalog?.name}` : tab.label}
              disabled={disabled}
              onClick={() => !disabled && setActiveTab(tab.id)}
              className={cn(
                "flex h-[60px] w-16 flex-col items-center justify-center gap-[5px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DDBF61]",
                disabled
                  ? "cursor-not-allowed border-[#242421] bg-[#121210]/60 text-[#4A4A45] opacity-35"
                  : on
                  ? "cursor-pointer border-[#DDBF61] bg-[#DDBF61]/10 text-[#DDBF61]"
                  : "cursor-pointer border-[#383832] bg-[#1B1B19]/85 text-[#929290] hover:border-[#DDBF61] hover:text-[#FCEEE3]"
              )}
            >
              <Icon className="h-[22px] w-[22px]" />
              <span className="font-mono text-[9px] uppercase tracking-[0.1em]">{tab.short}</span>
            </button>
          );
        })}
      </div>

      {/* bottom-left: open the roster drawer */}
      <button
        type="button"
        onClick={() => setDrawerOpen((v) => !v)}
        aria-label="Open roster drawer"
        aria-expanded={drawerOpen}
        className="absolute bottom-6 left-6 z-20 flex h-[60px] lg:bottom-[72px] w-[60px] cursor-pointer items-center justify-center bg-[#DDBF61] text-[#0f0f0e] shadow-[0_0_0_4px_rgba(221,191,97,0.18)] transition-colors hover:bg-[#C7A94F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCEEE3]"
      >
        <LayoutGrid className="h-6 w-6" />
      </button>

      <RosterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        entries={entries}
        selectedId={effectiveId}
        onSelect={handleSelect}
        loggedIn={loggedIn}
      />

      <KuroSyncModal open={kuroSyncOpen} onOpenChange={setKuroSyncOpen} />
    </div>
  );
}
