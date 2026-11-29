import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate } from "react-router-dom";
import {
  Users,
  Award,
  Sparkles,
  ArrowRight,
  Clock,
  CheckCircle2,
  Layers,
  Cloud,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { StatCard } from "@/components/ui/StatCard";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ResonatorCard } from "@/components/domain/ResonatorCard";
import { KuroSyncModal } from "@/components/domain/KuroSyncModal";
import { BannerWatch } from "@/components/domain/BannerWatch";
import { accountRepo, type AccountStats } from "@/data/repositories/accountRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import { activitiesRepo } from "@/data/repositories/activitiesRepo";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { formatTimeAgo } from "@/lib/format";
import type { ResonatorInstance, CharacterCatalogItem, ActivityLog, UserProfile } from "@/domain/types";
import { useState, useMemo } from "react";

export function DashboardPage() {
  const navigate = useNavigate();
  // 1. Live Queries against IndexedDB
  const stats = useLiveQuery<AccountStats>(() => accountRepo.getAccountStats(), []);
  const resonators = useLiveQuery<ResonatorInstance[]>(() => resonatorsRepo.getAll(), []);

  const activities = useLiveQuery<ActivityLog[]>(() => activitiesRepo.getRecent(6), []);
  const catalogCharacters = useLiveQuery<CharacterCatalogItem[]>(() => catalogRepo.getCharacters(), []);
  const profile = useLiveQuery<UserProfile | undefined>(() => accountRepo.getProfile(), []);

  const playerName = useMemo(() => {
    if (profile?.nickname && profile.nickname !== "Rover") return profile.nickname;
    return "Rover";
  }, [profile]);

  const [kuroModalOpen, setKuroModalOpen] = useState(false);

  // Map catalog items by ID for fast lookup
  const characterMap = new Map<string, CharacterCatalogItem>();
  if (catalogCharacters) {
    for (const char of catalogCharacters) {
      characterMap.set(char.id, char);
    }
  }

  // Derived build status distributions (Optimized, Recommended, In Progress)
  const statusCounts = {
    Optimized: 0,
    Recommended: 0,
    "In Progress": 0,
  };

  if (resonators) {
    for (const r of resonators) {
      if (r.buildStatus in statusCounts) {
        statusCounts[r.buildStatus]++;
      }
    }
  }

  const totalBuildCount = resonators?.length || 0;

  async function handleToggleFavorite(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    await resonatorsRepo.toggleFavorite(id);
  }

  return (
    <PageContainer>
      {/* SECTION A: Welcome Section */}
      <div className="relative overflow-hidden rounded-[8px] border border-[#2B3946] bg-gradient-to-r from-[#151C25] via-[#1C2632] to-[#151C25] p-6 shadow-sm">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#54D6CF]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Solaris-3 Strategic Command</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#F0F3F6]">
              Welcome back, {playerName}.
            </h2>
            <p className="text-sm text-[#A1AFBC] max-w-xl">
              Track Resonator fortitudes, manage tuned Echoes across builds, and coordinate battle-ready compositions.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="primary"
              onClick={() => setKuroModalOpen(true)}
              className="gap-2 shadow-sm"
            >
              <Cloud className="h-4 w-4" />
              <span>Sync Kuro Account</span>
            </Button>

            <Link to="/resonators">
              <Button variant="secondary" className="gap-2">
                <span>Manage Roster</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Tactical subtle corner accent */}
        <div className="absolute -right-10 -bottom-10 h-40 w-40 rounded-full bg-[#54D6CF]/5 blur-2xl pointer-events-none" />
      </div>

      {/* SECTION B: Account Statistics (Blueprint §4.B) */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatCard
          label="Resonators"
          value={stats?.totalResonators ?? 0}
          subValue={catalogCharacters ? `/ ${catalogCharacters.length} Total` : "/ 60 Total"}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Built Resonators"
          value={stats?.builtResonators ?? 0}
          trend={{
            text: stats?.totalResonators
              ? `${Math.round(((stats.builtResonators || 0) / stats.totalResonators) * 100)}% battle-ready`
              : "0%",
            positive: true,
          }}
          icon={<Award className="h-4 w-4" />}
        />
      </div>

      {/* SECTION B.2: BANNER WATCH (Wavekit-style Live Banners & Schedule) */}
      <BannerWatch />

      {/* When account is completely empty, show explicit onboarding callout */}
      {stats && stats.totalResonators === 0 && (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No Resonator Records Found"
          description="Your local database is clean and ready. Connect your official Kuro Games account to import your in-game Resonators and account level!"
          action={{
            label: "Sync Kuro In-Game Account",
            onClick: () => setKuroModalOpen(true),
            icon: <Cloud className="h-4 w-4 mr-2" />,
          }}
        />
      )}

      {/* SECTION C & D: Resonator Highlights & Build Progress */}
      {stats && stats.totalResonators > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Resonator Roster Overview (2 Cols) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#F0F3F6]">
                  Resonator Highlights
                </h3>
                <p className="text-xs text-[#A1AFBC]">
                  Active combat line-up and top priority characters
                </p>
              </div>
              <Link to="/resonators" className="text-xs text-[#54D6CF] hover:underline font-medium flex items-center gap-1">
                View all ({resonators?.length})
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {resonators?.slice(0, 6).map((inst) => {
                const catalogItem = characterMap.get(inst.characterId);
                if (!catalogItem) return null;
                return (
                  <ResonatorCard
                    key={inst.id}
                    instance={inst}
                    catalogItem={catalogItem}
                    onToggleFavorite={handleToggleFavorite}
                    onClick={() =>
                      navigate(
                        `/resonators/${inst.characterId.replace(/^resonator:/, "")}`
                      )
                    }
                  />
                );
              })}
            </div>
          </div>

          {/* SECTION D & E: Build Progress Distribution & Echo Breakdown */}
          <div className="space-y-6">
            {/* Build Status Distribution Card */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#54D6CF]" />
                  <span>Build Status Distribution</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#D6B66D] font-medium flex items-center gap-1">
                      ✦ Optimized ({statusCounts.Optimized})
                    </span>
                    <span className="text-[#A1AFBC]">
                      {totalBuildCount ? Math.round((statusCounts.Optimized / totalBuildCount) * 100) : 0}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#1C2632] overflow-hidden">
                    <div
                      className="h-full bg-[#D6B66D] rounded-full transition-all duration-500"
                      style={{
                        width: `${totalBuildCount ? (statusCounts.Optimized / totalBuildCount) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#54D6CF] font-medium flex items-center gap-1">
                      ★ Recommended ({statusCounts.Recommended})
                    </span>
                    <span className="text-[#A1AFBC]">
                      {totalBuildCount ? Math.round((statusCounts.Recommended / totalBuildCount) * 100) : 0}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#1C2632] overflow-hidden">
                    <div
                      className="h-full bg-[#54D6CF] rounded-full transition-all duration-500"
                      style={{
                        width: `${totalBuildCount ? (statusCounts.Recommended / totalBuildCount) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#E5B76D] font-medium flex items-center gap-1">
                      ◷ In Progress ({statusCounts["In Progress"]})
                    </span>
                    <span className="text-[#A1AFBC]">
                      {totalBuildCount ? Math.round((statusCounts["In Progress"] / totalBuildCount) * 100) : 0}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#1C2632] overflow-hidden">
                    <div
                      className="h-full bg-[#E5B76D] rounded-full transition-all duration-500"
                      style={{
                        width: `${totalBuildCount ? (statusCounts["In Progress"] / totalBuildCount) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* SECTION F: Recent Activity Feed (Blueprint §4.F) */}
      {activities && activities.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#54D6CF]" />
                <span>Recent Account Operations</span>
              </CardTitle>
              <span className="text-xs text-[#687887]">Live Audit Ledger</span>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[#2B3946]/50 p-0">
            {activities.map((act, index) => (
              <div
                key={act.id || index}
                className="flex items-start justify-between gap-4 p-3.5 hover:bg-[#1C2632]/40 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1C2632] text-[#54D6CF] border border-[#2B3946]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium text-[#F0F3F6] leading-relaxed">
                      {act.summary}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] text-[#687887]">
                      <span className="uppercase tracking-wider font-semibold text-[#A1AFBC]">
                        {act.entityType}
                      </span>
                      <span>•</span>
                      <span>{formatTimeAgo(act.at)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Kuro Games Official Sync Modal */}
      <KuroSyncModal
        open={kuroModalOpen}
        onOpenChange={setKuroModalOpen}
      />
    </PageContainer>
  );
}
