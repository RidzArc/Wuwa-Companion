import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Clock, CheckCircle2, Cloud, RefreshCw, Users } from "lucide-react";
import { m } from "motion/react";
import { CountUp } from "@/components/ui/CountUp";
import { TRANSITION, fadeUp, stagger } from "@/lib/motion";
import { PageContainer } from "@/layout/PageContainer";
import { EmptyState } from "@/components/ui/EmptyState";
import { ResonatorCard } from "@/components/domain/ResonatorCard";
import { KuroSyncModal } from "@/components/domain/KuroSyncModal";
import { BannerWatch } from "@/components/domain/BannerWatch";
import { accountRepo, type AccountStats } from "@/data/repositories/accountRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import { activitiesRepo } from "@/data/repositories/activitiesRepo";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { formatTimeAgo } from "@/lib/format";
import { useKuroLoggedIn } from "@/services/kuroSession";
import type { ResonatorInstance, CharacterCatalogItem, ActivityLog, UserProfile } from "@/domain/types";
import { useMemo, useState } from "react";

export function DashboardPage() {
  const navigate = useNavigate();
  const stats = useLiveQuery<AccountStats>(() => accountRepo.getAccountStats(), []);
  const resonators = useLiveQuery<ResonatorInstance[]>(() => resonatorsRepo.getAll(), []);
  const activities = useLiveQuery<ActivityLog[]>(() => activitiesRepo.getRecent(6), []);
  const catalogCharacters = useLiveQuery<CharacterCatalogItem[]>(() => catalogRepo.getCharacters(), []);
  const profile = useLiveQuery<UserProfile | undefined>(() => accountRepo.getProfile(), []);
  const [kuroModalOpen, setKuroModalOpen] = useState(false);
  // Logged in to Kuro (the login is always kept): the hero button becomes Re-Sync and syncs right away.
  const kuroLoggedIn = useKuroLoggedIn();
  const [resyncRequested, setResyncRequested] = useState(false);
  const archiveRoleId = useMemo(() => {
    const ids = [2, 9, 15, 17, 18, 5, 19, 20, 21, 22, 23, 24];
    return ids[Math.floor(Math.random() * ids.length)];
  }, []);

  const playerName = useMemo(() => {
    if (profile?.nickname && profile.nickname !== "Rover") return profile.nickname;
    return "Rover";
  }, [profile]);

  const characterMap = useMemo(() => {
    const map = new Map<string, CharacterCatalogItem>();
    for (const char of catalogCharacters ?? []) map.set(char.id, char);
    return map;
  }, [catalogCharacters]);

  const statusCounts = useMemo(() => {
    const counts = { Optimized: 0, Recommended: 0, "In Progress": 0 };
    for (const resonator of resonators ?? []) {
      if (resonator.buildStatus in counts) counts[resonator.buildStatus]++;
    }
    return counts;
  }, [resonators]);

  const totalBuildCount = resonators?.length ?? 0;

  // Archive order: Optimized first, then Recommended, then In Progress.
  // Ties keep the most recently updated Resonator on top.
  const archiveResonators = useMemo(() => {
    const rank: Record<string, number> = { Optimized: 0, Recommended: 1, "In Progress": 2 };
    return [...(resonators ?? [])].sort(
      (a, b) =>
        (rank[a.buildStatus] ?? 3) - (rank[b.buildStatus] ?? 3) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
    );
  }, [resonators]);

  const buildStatuses = [
    { label: "Optimized", count: statusCounts.Optimized, color: "#ddbf61" },
    { label: "Recommended", count: statusCounts.Recommended, color: "#fceee3" },
    { label: "In Progress", count: statusCounts["In Progress"], color: "#929290" },
  ];

  const catalogTotal = catalogCharacters?.length ?? 0;
  const collectionPct = stats && catalogTotal ? Math.round((stats.totalResonators / catalogTotal) * 100) : 0;
  const hasResonators = Boolean(stats && stats.totalResonators > 0);

  return (
    <PageContainer className="space-y-12 md:space-y-14" maxWidth="wide">
      {/* Hero */}
      <section className="relative isolate overflow-hidden border border-[#383832] bg-[#0f0f0e] md:min-h-[340px]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_72%_42%,rgba(221,191,97,0.12),transparent_45%)]" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-px w-2/3 bg-gradient-to-r from-[#ddbf61]/70 to-transparent" />

        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-full overflow-hidden md:block">
          <img
            src={`https://api-v2.encore.moe/resource/Data/Game/Aki/UI/UIResources/Common/Image/ArchiveRole/T_ArchiveRole_${archiveRoleId}.webp`}
            alt=""
            aria-hidden="true"
            className="absolute right-0 top-0 h-full w-auto max-w-none object-contain object-right opacity-80 [filter:grayscale(1)_sepia(0.65)_saturate(1.1)_brightness(0.58)_contrast(1.1)] [mask-image:linear-gradient(to_right,transparent_0%,black_42%)]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0f0f0e] via-transparent to-[#0f0f0e]/20" />
        </div>

        <div className="relative z-10 flex flex-col gap-8 p-6 md:min-h-[340px] md:justify-between md:p-10">
          <div className="max-w-xl">
            <div className="mb-4 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddbf61]">
              <span className="h-px w-8 bg-[#ddbf61]" />
              Personal archive
            </div>
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-[#fceee3] md:text-6xl">
              Your journey,
              <span className="block text-[#ddbf61]">{playerName}.</span>
            </h1>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setResyncRequested(kuroLoggedIn);
                  setKuroModalOpen(true);
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-2 bg-[#ddbf61] px-4 text-xs font-semibold text-[#0f0f0e] transition-colors hover:bg-[#ead17f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f0f0e]"
              >
                {kuroLoggedIn ? (
                  <>
                    <RefreshCw className="h-4 w-4" /> Re-Sync
                  </>
                ) : (
                  <>
                    <Cloud className="h-4 w-4" /> {hasResonators ? "Sync Kuro account" : "Connect Kuro account"}
                  </>
                )}
              </button>
              <Link
                to="/resonators"
                className="inline-flex h-10 items-center gap-2 border border-[#fceee3]/20 bg-[#0f0f0e]/40 px-4 text-xs font-medium text-[#fceee3] transition-colors hover:border-[#ddbf61]/60 hover:text-[#ddbf61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
              >
                Explore roster <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Stats */}
          <m.dl
            variants={stagger(0.08, 0.1)}
            initial="hidden"
            animate="show"
            className="grid max-w-xl grid-cols-3 gap-6 border-t border-[#fceee3]/15 pt-5"
          >
            <m.div variants={fadeUp}>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">Collected</dt>
              <dd className="mt-2 flex items-baseline gap-1.5">
                <CountUp
                  value={stats?.totalResonators}
                  className="font-mono text-3xl font-semibold tabular-nums leading-none text-[#fceee3]"
                />
                <span className="font-mono text-[11px] text-[#929290]">/ {catalogTotal || "..."}</span>
              </dd>
              <div className="mt-2.5 h-px w-full bg-[#383832]">
                <m.div
                  className="h-full bg-[#ddbf61]"
                  initial={{ width: 0 }}
                  animate={{ width: `${collectionPct}%` }}
                  transition={{ ...TRANSITION.slow, duration: 0.9, delay: 0.3 }}
                />
              </div>
            </m.div>
            <m.div variants={fadeUp}>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">Battle-ready</dt>
              <dd className="mt-2">
                <CountUp
                  value={stats?.builtResonators}
                  className="font-mono text-3xl font-semibold tabular-nums leading-none text-[#fceee3]"
                />
              </dd>
              <div className="mt-2.5 font-mono text-[10px] text-[#929290]">built</div>
            </m.div>
            <m.div variants={fadeUp}>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">Optimized</dt>
              <dd className="mt-2">
                <CountUp
                  value={resonators ? statusCounts.Optimized : undefined}
                  className="font-mono text-3xl font-semibold tabular-nums leading-none text-[#ddbf61]"
                />
              </dd>
              <div className="mt-2.5 font-mono text-[10px] text-[#929290]">top builds</div>
            </m.div>
          </m.dl>
        </div>
      </section>

      <BannerWatch />

      {stats && stats.totalResonators === 0 && (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="Your archive is waiting"
          description="Connect your official Kuro Games account to import your in-game Resonators and account level."
          action={{ label: "Sync Kuro In-Game Account", onClick: () => { setResyncRequested(false); setKuroModalOpen(true); }, icon: <Cloud className="mr-2 h-4 w-4" /> }}
        />
      )}

      {hasResonators && (
        <section className="grid grid-cols-1 gap-12 xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-14">
          {/* Resonator archive */}
          <div className="min-w-0 space-y-6">
            <div className="flex items-end justify-between gap-4 border-b border-[#383832] pb-4">
              <div>
                <div className="mb-2 flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#ddbf61]">
                  <span className="h-px w-5 bg-[#ddbf61]" />
                  Your collection
                </div>
                <h2 className="text-2xl font-semibold tracking-tight text-[#fceee3] md:text-3xl">Resonator archive</h2>
                <p className="mt-1.5 text-xs text-[#929290]">Your best builds first: Optimized, Recommended, then In Progress</p>
              </div>
              <Link
                to="/resonators"
                className="mb-1 inline-flex shrink-0 items-center gap-1.5 text-xs text-[#ddbf61] transition-colors hover:text-[#fceee3]"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <m.div
              variants={stagger(0.05, 0.05)}
              initial="hidden"
              animate="show"
              className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4"
            >
              {archiveResonators.slice(0, 8).map((instance) => {
                const catalogItem = characterMap.get(instance.characterId);
                if (!catalogItem) return null;
                return (
                  <m.div key={instance.id} variants={fadeUp}>
                    <ResonatorCard
                      instance={instance}
                      catalogItem={catalogItem}
                      onClick={() => navigate(`/resonators/${instance.characterId.replace(/^resonator:/, "")}`)}
                    />
                  </m.div>
                );
              })}
            </m.div>
          </div>

          {/* Side column */}
          <aside className="space-y-10">
            <section>
              <div className="mb-5 border-b border-[#383832] pb-3">
                <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#ddbf61]">Build overview</div>
                <h3 className="text-lg font-semibold text-[#fceee3]">Build progress</h3>
              </div>

              {/* One bar, split by status */}
              <div className="flex h-2 w-full gap-px bg-[#383832]" role="img" aria-label="Builds by status">
                {buildStatuses.map((s) =>
                  s.count > 0 ? (
                    <m.div
                      key={s.label}
                      className="h-full"
                      style={{ backgroundColor: s.color }}
                      initial={{ width: 0 }}
                      animate={{ width: `${(s.count / Math.max(totalBuildCount, 1)) * 100}%` }}
                      transition={{ ...TRANSITION.slow, duration: 0.7, delay: 0.2 }}
                    />
                  ) : null
                )}
              </div>

              <ul className="mt-5 space-y-3">
                {buildStatuses.map((s) => {
                  const pct = totalBuildCount ? Math.round((s.count / totalBuildCount) * 100) : 0;
                  return (
                    <li key={s.label} className="flex items-center justify-between gap-3 text-xs">
                      <span className="flex items-center gap-2.5 text-[#c1b9ae]">
                        <span className="h-2 w-2" style={{ backgroundColor: s.color }} />
                        {s.label}
                      </span>
                      <span className="font-mono tabular-nums text-[#929290]">
                        <span className="text-[#fceee3]">{s.count}</span> · {pct}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>

            {activities && activities.length > 0 && (
              <section>
                <div className="mb-4 border-b border-[#383832] pb-3">
                  <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#ddbf61]">
                    <Clock className="h-3 w-3" /> Archive log
                  </div>
                  <h3 className="text-lg font-semibold text-[#fceee3]">Recent activity</h3>
                </div>
                <div className="divide-y divide-[#383832]/70">
                  {activities.slice(0, 5).map((activity, index) => (
                    <div key={activity.id || index} className="flex items-start gap-3 py-3">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#929290]" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs leading-5 text-[#c1b9ae]">{activity.summary}</p>
                        <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-[#929290]">
                          <span className="uppercase tracking-[0.12em]">{activity.entityType}</span>
                          <span>·</span>
                          <span>{formatTimeAgo(activity.at)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </section>
      )}

      <KuroSyncModal open={kuroModalOpen} onOpenChange={setKuroModalOpen} autoResync={resyncRequested} />
    </PageContainer>
  );
}
