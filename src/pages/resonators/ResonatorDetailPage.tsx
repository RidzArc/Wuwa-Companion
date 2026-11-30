import { useState, useMemo, useRef, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  Star,
  Sparkles,
  Shield,
  Sword,
  Disc3,
  Layers,
  AlertCircle,
  Trash2,
  Award,
  BookOpen,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { AssetImage } from "@/components/domain/AssetImage";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { RarityStars } from "@/components/domain/RarityStars";
import { BuildStatusBadge } from "@/components/domain/BuildStatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ResonatorOverviewTab } from "./detail/ResonatorOverviewTab";
import { ResonatorStatsTab } from "./detail/ResonatorStatsTab";
import { ResonatorWeaponTab } from "./detail/ResonatorWeaponTab";
import { ResonatorEchoesTab } from "./detail/ResonatorEchoesTab";
import { ResonatorForteTab } from "./detail/ResonatorForteTab";
import { ResonatorDetailTab } from "./detail/ResonatorDetailTab";
import { kuroGuideService } from "@/services/kuroGuideService";
import { getEncoreCharacterDetail, type EncoreCharacterDetail } from "@/services/encoreCharacterService";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { weaponsRepo } from "@/data/repositories/weaponsRepo";
import { echoesRepo } from "@/data/repositories/echoesRepo";
import { buildsRepo } from "@/data/repositories/buildsRepo";
import { catalogDb, type CatalogItemRecord } from "@/data/db/catalogDb";
import { cn } from "@/lib/cn";
import type {
  ResonatorInstance,
  CharacterCatalogItem,
  WeaponCatalogItem,
  EchoCatalogItem,
  SonataCatalogItem,
  BuildPreset,
  BuildStatus,
  WeaponInstance,
  EchoInstance,
} from "@/domain/types";

type TabId = "overview" | "stats" | "weapon" | "echoes" | "forte" | "detail";

const buildStatusOptions: { value: BuildStatus; label: string; icon: string; className: string }[] = [
  { value: "Optimized", label: "Optimized (Grade S/SS)", icon: "✦", className: "bg-[#D6B66D]/15 text-[#D6B66D] border-[#D6B66D]/40" },
  { value: "Recommended", label: "Recommended (Grade A)", icon: "★", className: "bg-[#54D6CF]/10 text-[#54D6CF] border-[#54D6CF]/30" },
  { value: "In Progress", label: "In Progress (< Grade A)", icon: "◷", className: "bg-[#E5B76D]/15 text-[#E5B76D] border-[#E5B76D]/30" },
];

export function ResonatorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // Active detail tab
  const [activeTab, setActiveTab] = useState<TabId>("detail");
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const [removingResonator, setRemovingResonator] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusBtnRef = useRef<HTMLButtonElement>(null);

  // 1. Data queries
  const resonator = useLiveQuery<ResonatorInstance | undefined>(
    async () => {
      if (!id) return undefined;
      const byInst = await resonatorsRepo.getById(id);
      if (byInst) return byInst;
      const byChar = await resonatorsRepo.getByCharacterId(id);
      if (byChar) return byChar;
      if (!id.startsWith("resonator:")) {
        return resonatorsRepo.getByCharacterId(`resonator:${id}`);
      }
      return undefined;
    },
    [id]
  );

  const catalogItem = useLiveQuery<CharacterCatalogItem | undefined>(
    async () => {
      if (resonator?.characterId) {
        return catalogRepo.getCharacterById(resonator.characterId);
      }
      if (id) {
        const byId = await catalogRepo.getCharacterById(id);
        if (byId) return byId;
        if (!id.startsWith("resonator:")) {
          return catalogRepo.getCharacterById(`resonator:${id}`);
        }
      }
      return undefined;
    },
    [resonator?.characterId, id]
  );

  const isOwned = Boolean(resonator && resonator.owned);

  const effectiveResonator: ResonatorInstance | undefined = useMemo(() => {
    if (resonator) return resonator;
    if (catalogItem) {
      return {
        id: `preview:${catalogItem.id}`,
        characterId: catalogItem.id,
        level: 90,
        ascension: 6,
        sequence: 0,
        forteLevels: {
          normalAttack: 10,
          resonanceSkill: 10,
          resonanceLiberation: 10,
          forteCircuit: 10,
          introSkill: 10,
        },
        owned: false,
        favorite: false,
        priority: 3,
        buildStatus: "Recommended",
        source: "catalog",
        createdAt: 0,
        updatedAt: 0,
      };
    }
    return undefined;
  }, [resonator, catalogItem]);

  const builds = useLiveQuery<BuildPreset[]>(
    () => (resonator?.id ? buildsRepo.getByResonatorId(resonator.id) : []),
    [resonator?.id]
  );

  const assignedWeapon = useLiveQuery<WeaponInstance | undefined>(
    () => (resonator?.id ? weaponsRepo.getByResonatorId(resonator.id) : undefined),
    [resonator?.id]
  );

  const weaponCatalog = useLiveQuery<WeaponCatalogItem | undefined>(
    () => (assignedWeapon ? (catalogDb.items.get(assignedWeapon.weaponId).then((r: CatalogItemRecord | undefined) => r?.data as WeaponCatalogItem)) : undefined),
    [assignedWeapon?.weaponId]
  );

  const allEchoes = useLiveQuery<EchoInstance[]>(() => echoesRepo.getAll(), []);
  const catalogEchoes = useLiveQuery<EchoCatalogItem[]>(() => catalogRepo.getEchoes(), []);
  const sonataSets = useLiveQuery<SonataCatalogItem[]>(() => catalogRepo.getSonataSets(), []);

  // Fast lookups
  const echoCatalogMap = useMemo(() => {
    const map = new Map<string, EchoCatalogItem>();
    if (catalogEchoes) for (const e of catalogEchoes) map.set(e.id, e);
    return map;
  }, [catalogEchoes]);

  const sonataMap = useMemo(() => {
    const map = new Map<string, SonataCatalogItem>();
    if (sonataSets) for (const s of sonataSets) map.set(s.key, s);
    return map;
  }, [sonataSets]);

  const defaultBuild = builds?.find((b) => b.isDefault) || builds?.[0];

  // Active echo loadout array (5 slots)
  const equippedEchoes = useMemo(() => {
    return [0, 1, 2, 3, 4].map((idx) => {
      const echoId = defaultBuild?.echoSlotIds?.[idx];
      return echoId ? allEchoes?.find((e) => e.id === echoId) : undefined;
    });
  }, [defaultBuild?.echoSlotIds, allEchoes]);

  // Total echo cost
  const totalEchoCost = useMemo(() => {
    return equippedEchoes.reduce((sum, echo) => sum + (echo ? echo.cost : 0), 0);
  }, [equippedEchoes]);

  // Active sonata set synergies
  const activeSonataSynergies = useMemo(() => {
    const setCounts: Record<string, number> = {};
    for (const echo of equippedEchoes) {
      if (echo?.setKey) {
        setCounts[echo.setKey] = (setCounts[echo.setKey] || 0) + 1;
      }
    }
    const synergies: { sonata: SonataCatalogItem; count: number; active5: boolean; active2: boolean }[] = [];
    for (const [key, count] of Object.entries(setCounts)) {
      const sonata = sonataMap.get(key);
      if (sonata && count >= 2) {
        synergies.push({
          sonata,
          count,
          active5: count >= 5,
          active2: count >= 2,
        });
      }
    }
    return synergies;
  }, [equippedEchoes, sonataMap]);

  // Kuro official guide
  const kuroGuide = useMemo(() => {
    return kuroGuideService.getGuide(catalogItem?.roleGbId, catalogItem?.name);
  }, [catalogItem]);

  const [encoreDetail, setEncoreDetail] = useState<EncoreCharacterDetail | null>(null);
  const [encoreDetailLoading, setEncoreDetailLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const encoreId = catalogItem?.roleGbId;
    if (!encoreId) {
      setEncoreDetail(null);
      return;
    }
    setEncoreDetailLoading(true);
    void getEncoreCharacterDetail(encoreId)
      .then((detail) => {
        if (active) setEncoreDetail(detail);
      })
      .finally(() => {
        if (active) setEncoreDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [catalogItem?.roleGbId]);

  // Player's live calculated combat stats
  const calculatedStats = useMemo(() => {
    if (!effectiveResonator || !catalogItem) return {};
    return kuroGuideService.calculateCurrentStats({
      resonator: effectiveResonator,
      catalogItem,
      weaponInstance: assignedWeapon,
      weaponCatalog,
      equippedEchoes,
    });
  }, [effectiveResonator, catalogItem, assignedWeapon, weaponCatalog, equippedEchoes]);

  // Resonator Proficiency / Build Rating
  const proficiency = useMemo(() => {
    if (!effectiveResonator) return { score: 0, grade: "C", tier: "Grade C", color: "#687887", notes: [] };
    return kuroGuideService.calculateProficiency({
      resonator: effectiveResonator,
      weaponInstance: assignedWeapon,
      weaponCatalog,
      equippedEchoes,
      guide: kuroGuide,
    });
  }, [effectiveResonator, assignedWeapon, weaponCatalog, equippedEchoes, kuroGuide]);

  if (!effectiveResonator || !catalogItem) {
    return (
      <PageContainer>
        <div className="flex flex-col items-center justify-center p-12 text-center">
          <AlertCircle className="h-10 w-10 text-[#E5B76D] mb-3" />
          <h2 className="text-lg font-bold text-[#F0F3F6]">Resonator Not Found</h2>
          <p className="text-xs text-[#A1AFBC] mt-1 mb-4">
            The requested Resonator record could not be loaded from local storage.
          </p>
          <Link to="/resonators">
            <Button variant="primary" size="sm">
              Return to Roster
            </Button>
          </Link>
        </div>
      </PageContainer>
    );
  }

  const level = effectiveResonator.level || 90;
  const sequence = effectiveResonator.sequence || 0;

  async function handleToggleFav() {
    if (!resonator?.id) return;
    await resonatorsRepo.toggleFavorite(resonator.id);
  }

  async function handleConfirmRemoveResonator() {
    if (!resonator?.id) return;
    setRemovingResonator(true);
    try {
      await resonatorsRepo.remove(resonator.id);
      setRemoveConfirmOpen(false);
      navigate("/resonators");
    } finally {
      setRemovingResonator(false);
    }
  }

  return (
    <PageContainer maxWidth="wide">
      {/* Top Navigation Breadcrumb */}
      <div className="flex items-center gap-2 text-xs">
        <Link
          to="/resonators"
          className="inline-flex items-center gap-1 text-[#A1AFBC] hover:text-[#54D6CF] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Resonator Roster</span>
        </Link>
        <span className="text-[#2B3946]">/</span>
        <span className="font-semibold text-[#F0F3F6]">{catalogItem.name}</span>
      </div>

      {/* TACTICAL HEADER BANNER (Official Kurogames Style) */}
      <div className="relative overflow-hidden rounded-[8px] border border-[#2B3946] bg-gradient-to-r from-[#151C25] via-[#1C2632] to-[#151C25] p-5 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          {/* Left: Character Portrait & Title */}
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-16 md:h-24 md:w-20 shrink-0 overflow-hidden rounded-[6px] border border-[#2B3946] bg-[#0D1117] shadow-md">
              <AssetImage
                catalogId={catalogItem.id}
                kind="resonator"
                slot="portrait"
                itemName={catalogItem.name}
                element={catalogItem.element}
                className="h-full w-full object-cover object-top"
              />
              <div
                className={`absolute bottom-0 left-0 right-0 h-1 ${
                  catalogItem.rarity === 5 ? "bg-[#D6B66D]" : "bg-[#A87FFB]"
                }`}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#F0F3F6]">
                  {catalogItem.name}
                </h1>
                <ElementBadge element={catalogItem.element} />
                <RarityStars rarity={catalogItem.rarity} />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1AFBC]">
                <span className="font-medium text-[#F0F3F6]">
                  {catalogItem.weaponType}
                </span>
                <span>•</span>
                <span>Role: {catalogItem.roleTags.join(" / ")}</span>
                <span>•</span>
                {/* Official Kuro Proficiency Rating Badge */}
                <span
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded font-mono font-bold text-xs border"
                  style={{
                    color: proficiency.color,
                    borderColor: `${proficiency.color}60`,
                    backgroundColor: `${proficiency.color}15`,
                  }}
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>Proficiency: {proficiency.tier} ({proficiency.score}/100)</span>
                </span>
              </div>
            </div>
          </div>

          {/* Right: Sequence, Proficiency & Actions (Kuro web style, level display deleted) */}
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            {/* Sequence / Resonance Chain Badge */}
            <div className="flex flex-col gap-0.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] px-3.5 py-1.5 text-center">
              <span className="text-[10px] font-bold text-[#687887] uppercase tracking-wider font-mono">
                Sequence
              </span>
              <div className="text-sm font-bold text-[#D6B66D] font-mono">
                S{sequence}
              </div>
            </div>

            {/* Official Kuro Proficiency Badge */}
            <div className="flex flex-col gap-0.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] px-3.5 py-1.5 text-center">
              <span className="text-[10px] font-bold text-[#687887] uppercase tracking-wider font-mono">
                Proficiency
              </span>
              <div className="text-sm font-bold font-mono" style={{ color: proficiency.color }}>
                {proficiency.grade} <span className="text-xs text-[#8C806F]">({proficiency.score})</span>
              </div>
            </div>

            {/* Build Status (Editable Dropdown) */}
            <div className="flex flex-col gap-0.5 rounded-[4px] border border-[#2B3946] bg-[#0D1117] px-3 py-1.5">
              <span className="text-[10px] font-bold text-[#687887] uppercase tracking-wider font-mono">
                Status
              </span>
              {isOwned ? (
                <button
                  ref={statusBtnRef}
                  type="button"
                  onClick={() => setStatusMenuOpen(!statusMenuOpen)}
                  className="cursor-pointer"
                >
                  <BuildStatusBadge status={effectiveResonator.buildStatus} />
                </button>
              ) : (
                <BuildStatusBadge status="Recommended" />
              )}
            </div>

            {isOwned ? (
              <>
                {/* Favorite Button */}
                <button
                  type="button"
                  onClick={handleToggleFav}
                  className={`flex h-11 w-11 items-center justify-center rounded-[4px] border transition-colors cursor-pointer ${
                    effectiveResonator.favorite
                      ? "border-[#D6B66D] bg-[#D6B66D]/15 text-[#D6B66D]"
                      : "border-[#2B3946] bg-[#0D1117] text-[#687887] hover:text-[#F0F3F6]"
                  }`}
                  title={effectiveResonator.favorite ? "Unmark Favorite" : "Mark as Favorite"}
                >
                  <Star className="h-5 w-5 fill-current" />
                </button>

                {/* Remove from Roster Button */}
                <button
                  type="button"
                  onClick={() => setRemoveConfirmOpen(true)}
                  className="flex h-11 w-11 items-center justify-center rounded-[4px] border border-[#2B3946] bg-[#0D1117] text-[#687887] hover:text-[#E47777] hover:border-[#E47777]/50 hover:bg-[#E47777]/10 transition-colors cursor-pointer"
                  title={`Remove ${catalogItem.name} from Roster`}
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-[4px] border border-[#E5B76D]/40 bg-[#E5B76D]/15 text-[#E5B76D] text-xs font-bold">
                <span>Not Acquired · Official Guide Preview</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* DETAIL TABS NAVIGATION (Matching Kuro web: Overview, Stats, Echo, Skill, Weapon) */}
      <div className="flex items-center gap-1 border-b border-[#2B3946] overflow-x-auto select-none">
        {[
          { id: "detail", label: "Detail", icon: <BookOpen className="h-4 w-4" /> },
          { id: "overview", label: "Overview", icon: <Layers className="h-4 w-4" /> },
          { id: "stats", label: "Stats", icon: <Shield className="h-4 w-4" /> },
          { id: "echoes", label: "Echo", icon: <Disc3 className="h-4 w-4" /> },
          { id: "forte", label: "Skill", icon: <Sparkles className="h-4 w-4" /> },
          { id: "weapon", label: "Weapon", icon: <Sword className="h-4 w-4" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as TabId)}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold transition-all border-b-2 whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? "border-[#54D6CF] text-[#54D6CF] bg-[#1C2632]/40"
                : "border-transparent text-[#A1AFBC] hover:text-[#F0F3F6] hover:bg-[#1C2632]/20"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <ResonatorOverviewTab
          resonator={effectiveResonator}
          catalogItem={catalogItem}
          level={level}
          assignedWeapon={assignedWeapon}
          weaponCatalog={weaponCatalog}
          equippedEchoes={equippedEchoes}
          echoCatalogMap={echoCatalogMap}
          kuroGuide={kuroGuide}
          onNavigateToTab={setActiveTab}
        />
      )}

      {/* TAB 2: COMBAT STATS */}
      {activeTab === "stats" && (
        <ResonatorStatsTab
          resonator={effectiveResonator}
          catalogItem={catalogItem}
          level={level}
          calculatedStats={calculatedStats}
          proficiency={proficiency}
          kuroGuide={kuroGuide}
        />
      )}

      {/* TAB 3: WEAPON */}
      {activeTab === "weapon" && (
        <ResonatorWeaponTab
          resonator={effectiveResonator}
          catalogItem={catalogItem}
          assignedWeapon={assignedWeapon}
          weaponCatalog={weaponCatalog}
          kuroGuide={kuroGuide}
        />
      )}

      {/* TAB 4: ECHOES */}
      {activeTab === "echoes" && (
        <ResonatorEchoesTab
          resonator={effectiveResonator}
          equippedEchoes={equippedEchoes}
          echoCatalogMap={echoCatalogMap}
          sonataMap={sonataMap}
          activeSonataSynergies={activeSonataSynergies}
          totalEchoCost={totalEchoCost}
          kuroGuide={kuroGuide}
        />
      )}

      {/* TAB 5: FORTE TREE */}
      {activeTab === "forte" && (
        <ResonatorForteTab resonator={effectiveResonator} kuroGuide={kuroGuide} />
      )}

      {/* TAB 6: DETAIL (Encore.moe) */}
      {activeTab === "detail" && (
        <ResonatorDetailTab
          catalogItem={catalogItem}
          encoreDetail={encoreDetail}
          loading={encoreDetailLoading}
        />
      )}

      {/* Remove Resonator from Roster Confirmation */}
      <ConfirmDialog
        open={removeConfirmOpen}
        onOpenChange={setRemoveConfirmOpen}
        title={`Remove ${catalogItem.name} from Roster?`}
        description={`Are you sure you want to remove ${catalogItem.name} from your account roster? All associated assignments will be cleared. Equipped weapons and echoes will safely return to your inventory.`}
        confirmLabel="Remove from Roster"
        cancelLabel="Keep in Roster"
        intent="danger"
        loading={removingResonator}
        onConfirm={handleConfirmRemoveResonator}
      >
        <div className="flex items-center gap-3.5 rounded-[6px] border border-[#E47777]/30 bg-[#0D1117] p-3">
          <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-[4px] border border-[#2B3946] bg-[#151C25]">
            <AssetImage
              catalogId={catalogItem.id}
              kind="resonator"
              slot="portrait"
              itemName={catalogItem.name}
              element={catalogItem.element}
              className="h-full w-full object-cover object-top"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#F0F3F6]">{catalogItem.name}</span>
              <ElementBadge element={catalogItem.element} />
            </div>
            <div className="text-[11px] text-[#A1AFBC]">
              Level {level} · S{sequence} · {proficiency.tier}
            </div>
          </div>
        </div>
      </ConfirmDialog>

      {/* Build Status Dropdown (rendered outside overflow-hidden container) */}
      {statusMenuOpen && (
        <>
          <div className="fixed inset-0 z-[100]" onClick={() => setStatusMenuOpen(false)} />
          <div
            className="fixed z-[101] min-w-[180px] rounded-[6px] border border-[#2B3946] bg-[#0D1117] shadow-xl py-1"
            style={{
              top: statusBtnRef.current
                ? statusBtnRef.current.getBoundingClientRect().bottom + 4
                : 0,
              left: statusBtnRef.current
                ? statusBtnRef.current.getBoundingClientRect().left
                : 0,
            }}
          >
            {buildStatusOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={async () => {
                  const targetId = resonator?.id || id;
                  if (targetId) {
                    await resonatorsRepo.update(targetId, { buildStatus: opt.value });
                  }
                  setStatusMenuOpen(false);
                }}
                className={cn(
                  "w-full text-left px-3 py-2 text-xs cursor-pointer transition-colors flex items-center gap-2",
                  effectiveResonator?.buildStatus === opt.value
                    ? "bg-[#1C2632]"
                    : "hover:bg-[#151C25]"
                )}
              >
                <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[11px] font-medium border", opt.className)}>
                  {opt.icon} {opt.label}
                </span>
                {effectiveResonator?.buildStatus === opt.value && (
                  <span className="text-[#54D6CF] ml-auto text-[10px]">✓</span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </PageContainer>
  );
}
