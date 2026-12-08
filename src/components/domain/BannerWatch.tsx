import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Sparkles,
  CheckCircle2,
  Clock,
  Sword,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { accountDb } from "@/data/db/accountDb";
import { prydwenService } from "@/services/prydwenService";
import { PhaseCountdownWidget } from "./PhaseCountdownWidget";
import type { ResonatorRecord } from "@/data/db/accountDb";
import { AssetImage } from "./AssetImage";

export function BannerWatch() {
  const navigate = useNavigate();
  const [checkRoster, setCheckRoster] = useState(false);

  // Dynamic Prydwen Banner dataset & active phase resolution
  const banners = useMemo(() => prydwenService.getBanners(), []);
  const activePhaseInfo = useMemo(() => prydwenService.getActivePhaseData(), []);
  const currentPhase = activePhaseInfo.currentPhase;
  const isPhase2Active = activePhaseInfo.isPhase2Active;

  // Query actual player resonators from Dexie to check ownership
  const ownedResonators = useLiveQuery<ResonatorRecord[]>(
    () => accountDb.resonators.toArray(),
    []
  );

  const ownedMap = useMemo(() => {
    const map = new Map<string, ResonatorRecord>();
    if (ownedResonators) {
      for (const r of ownedResonators) {
        if (r.owned) {
          map.set(r.characterId, r);
          map.set(r.characterId.toLowerCase(), r);
        }
      }
    }
    return map;
  }, [ownedResonators]);

  // Dynamically resolve currently active 3 featured Resonators (Main + Reruns)
  const featuredResonators = useMemo(() => {
    const main = currentPhase.mainBanner;
    return [
      {
        id: "banner-main",
        characterId: main.characterId,
        name: main.name,
        titleTag: `${main.isDebut ? "NEW DEBUT" : "FEATURED"} · ${main.element.toUpperCase()} ${main.weaponType.toUpperCase()}`,
        element: main.element,
        weaponType: main.weaponType,
        rarity: main.rarity,
        fallbackImage: main.fallbackImage,
        signatureWeapon: main.signatureWeapon,
      },
      ...currentPhase.rerunBanners.map((r, idx) => ({
        id: `banner-rerun-${idx}`,
        characterId: r.characterId,
        name: r.name,
        titleTag: `RERUN · ${r.element.toUpperCase()} ${r.weaponType.toUpperCase()}`,
        element: r.element,
        weaponType: r.weaponType,
        rarity: r.rarity,
        fallbackImage: r.fallbackImage,
        signatureWeapon: r.signatureWeapon,
      })),
    ];
  }, [currentPhase]);

  const fourStarsText = currentPhase.fourStars.map((r) => r.name).join(", ");

  // Next upcoming convenes preview (Patch 4.0 if Phase 2 is active, or Phase 2 if Phase 1 is active)
  const nextPreview = useMemo(() => {
    if (isPhase2Active) {
      const upcoming = banners.upcomingBanners?.slice(0, 2) || [];
      return {
        title: "PATCH 4.0 · TEASED",
        names: upcoming.map((u) => u.name).join(" · ") || "Upcoming Convenes",
        statusLabel: "Teased Lineup · View →",
        targetHash: "#teased-banners",
        items: upcoming.map((u) => ({
          name: u.name,
          image: u.image,
          transformStyle: u.transformStyle,
        })),
      };
    }

    if (banners.phase2) {
      const p2Resonators = [
        banners.phase2.mainBanner,
        ...banners.phase2.rerunBanners,
      ];
      return {
        title: `v${banners.version} · PHASE 2`,
        names: p2Resonators.map((r) => r.name).join(" · "),
        statusLabel: `Starts ${banners.phase2.startDate} · View →`,
        targetHash: "#phase-2",
        items: p2Resonators.map((r) => ({
          name: r.name,
          characterId: r.characterId,
          element: r.element,
          fallbackImage: r.fallbackImage,
        })),
      };
    }

    return null;
  }, [isPhase2Active, banners]);

  const activeHash = isPhase2Active ? "#phase-2" : "#phase-1";

  return (
    <section className="space-y-4">
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#54D6CF] font-mono">
              Banner Watch
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F0F3F6]">
            Who is available right now.
          </h2>
          <p className="text-xs sm:text-sm text-[#A1AFBC] max-w-2xl">
            Current banners and guide links, plus officially announced upcoming Resonators and dates.
          </p>
        </div>

        {/* Live Phase Countdown & Timezone Widget */}
        <PhaseCountdownWidget
          versionPhase={`${currentPhase.version} ${currentPhase.phase}`}
          phaseTitle={`${currentPhase.phase.toUpperCase()} ENDS IN`}
          endDateIso={currentPhase.regions?.asia?.endDateIso}
          className="self-start sm:self-auto shrink-0"
        />
      </div>

      {/* MAIN TWO-PANEL GRID (Left: Available Now, Right: Looking Ahead) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT PANEL: AVAILABLE NOW (Featured Resonators) */}
        <div className="lg:col-span-8 rounded-[10px] border border-[#2B3946] bg-gradient-to-b from-[#151C25] to-[#0D1117] p-5 shadow-lg flex flex-col justify-between space-y-5">
          {/* Panel Header */}
          <div className="flex items-center justify-between border-b border-[#2B3946]/50 pb-3">
            <div
              onClick={() => navigate(`/banners${activeHash}`)}
              className="flex items-center gap-2 cursor-pointer hover:opacity-85 transition-opacity"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#54D6CF] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#54D6CF]" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-[#54D6CF]">
                Available Now
              </span>
              <span className="text-xs text-[#687887]">·</span>
              <span className="text-xs font-semibold text-[#F0F3F6]">
                Version {currentPhase.version} {currentPhase.phase}
              </span>
            </div>

            <div
              onClick={() => navigate(`/banners${activeHash}`)}
              className="flex items-center gap-1.5 text-xs text-[#A1AFBC] font-mono cursor-pointer hover:text-[#54D6CF] transition-colors"
            >
              <Clock className="h-3.5 w-3.5 text-[#54D6CF]" />
              <span>Ends {currentPhase.endDate}</span>
            </div>
          </div>

          {/* 3 Character Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {featuredResonators.map((char) => {
              const ownedInst =
                ownedMap.get(char.characterId) ||
                ownedMap.get(`resonator:${char.name.toLowerCase()}`);
              const isOwned = Boolean(ownedInst);

              return (
                <div
                  key={char.id}
                  onClick={() =>
                    navigate(`/resonators/${char.characterId.replace(/^resonator:/, "")}`)
                  }
                  className={cn(
                    "group relative flex flex-col rounded-[8px] border overflow-hidden transition-all duration-200 cursor-pointer select-none",
                    checkRoster && isOwned
                      ? "border-[#70C99B] bg-[#15231E]/80 shadow-[0_0_15px_rgba(112,201,155,0.2)]"
                      : "border-[#2B3946] bg-[#151C25] hover:border-[#54D6CF]/70 hover:shadow-md"
                  )}
                >
                  {/* Portrait Media Frame */}
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0D1117]">
                    <AssetImage
                      catalogId={char.characterId}
                      kind="resonator"
                      slot="portrait"
                      itemName={char.name}
                      element={char.element}
                      fallbackUrl={char.fallbackImage}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />

                    {/* Gradient Overlay for Text Readability */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D1117] via-transparent to-transparent opacity-80" />

                    {/* Roster Match Overlay Pill */}
                    {checkRoster && (
                      <div className="absolute top-2.5 right-2.5 z-10">
                        {isOwned ? (
                          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#70C99B]/90 text-[#0D1117] text-[10px] font-extrabold shadow-sm backdrop-blur-xs">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>In Roster{ownedInst?.level && ownedInst.level > 1 ? ` · Lv.${ownedInst.level}` : ""}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0D1117]/85 border border-[#2B3946] text-[#A1AFBC] text-[10px] font-bold backdrop-blur-xs">
                            <span>Not Owned</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Character Info */}
                  <div className="p-3 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#D6B66D] font-mono block truncate">
                        {char.titleTag}
                      </span>
                      <h4 className="text-base font-extrabold text-[#F0F3F6] group-hover:text-[#54D6CF] transition-colors truncate">
                        {char.name}
                      </h4>
                    </div>

                    {/* Signature Weapon Pill */}
                    <div className="rounded-[5px] border border-[#2B3946] bg-[#0D1117] p-2 flex items-center gap-2 group-hover:border-[#54D6CF]/40 transition-colors">
                      <div className="h-7 w-7 rounded-[3px] bg-[#151C25] border border-[#2B3946] flex items-center justify-center overflow-hidden p-0.5 shrink-0">
                        <Sword className="h-4 w-4 text-[#D6B66D]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[8px] uppercase tracking-wider font-bold text-[#687887] block font-mono">
                          Signature Weapon
                        </span>
                        <span className="text-[11px] font-bold text-[#F0F3F6] truncate block">
                          {char.signatureWeapon.name}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Action & Notice */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#2B3946]/50">
            <button
              type="button"
              onClick={() => setCheckRoster(!checkRoster)}
              className={cn(
                "inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-[6px] text-xs font-bold transition-all cursor-pointer shrink-0 shadow-sm",
                checkRoster
                  ? "bg-[#54D6CF] text-[#0D1117] hover:bg-[#48c0b9]"
                  : "bg-[#1C2632] text-[#F0F3F6] border border-[#2B3946] hover:bg-[#253242] hover:border-[#54D6CF]/60"
              )}
            >
              {checkRoster ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#0D1117]" />
                  <span>Checking Active Roster</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-[#54D6CF]" />
                  <span>Check against my roster</span>
                </>
              )}
            </button>

            <p className="text-[11px] text-[#A1AFBC] leading-relaxed">
              <span className="text-[#F0F3F6] font-medium">{currentPhase.announcementNotice}</span>{" "}
              <span className="text-[#8C7A52] font-medium">Four-star rate-ups: {fourStarsText}.</span>
            </p>
          </div>
        </div>

        {/* RIGHT PANEL: LOOKING AHEAD (What's Next) */}
        <div className="lg:col-span-4 rounded-[10px] border border-[#2B3946] bg-gradient-to-b from-[#151C25] to-[#0D1117] p-5 shadow-lg flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            {/* Panel Header */}
            <div
              onClick={() => navigate(`/banners${nextPreview?.targetHash || activeHash}`)}
              className="border-b border-[#2B3946]/50 pb-3 cursor-pointer group/la flex items-center justify-between"
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#687887] font-mono block">
                  Looking Ahead
                </span>
                <h3 className="text-base font-extrabold text-[#F0F3F6] group-hover/la:text-[#D6B66D] transition-colors">
                  What's next
                </h3>
              </div>
              <span className="text-[11px] text-[#D6B66D] font-mono font-bold hover:underline">
                View Banners →
              </span>
            </div>

            {/* Description Paragraph */}
            <p className="text-xs text-[#A1AFBC] leading-relaxed">
              {isPhase2Active
                ? `Version ${currentPhase.version} ${currentPhase.phase} is live through ${currentPhase.endDate} at 11:59, server time. ${
                    banners.upcomingBanners?.length
                      ? `Next up: Patch 4.0 teased lineup featuring ${banners.upcomingBanners
                          .slice(0, 2)
                          .map((u) => u.name)
                          .join(" and ")}.`
                      : ""
                  }`
                : `Version ${currentPhase.version} ${currentPhase.phase} runs through ${currentPhase.endDate} at 11:59, server time. ${banners.upcomingPreview?.description || ""}`}
            </p>

            {/* Phase Comparison Boxes */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {/* Box 1: Currently Active Phase */}
              <div
                onClick={() => navigate(`/banners${activeHash}`)}
                className="rounded-[6px] border border-[#54D6CF]/50 bg-[#111720] p-2.5 flex flex-col justify-between space-y-2 cursor-pointer hover:border-[#54D6CF] transition-colors group/p1"
              >
                <div className="flex -space-x-2 overflow-hidden py-1">
                  {featuredResonators.map((ch, idx) => (
                    <div
                      key={idx}
                      className="relative h-10 w-10 rounded-full border-2 border-[#111720] bg-[#1C2632] overflow-hidden shrink-0 shadow-sm"
                    >
                      <AssetImage
                        catalogId={ch.characterId}
                        kind="resonator"
                        slot="portrait"
                        itemName={ch.name}
                        element={charToElement(ch.element)}
                        fallbackUrl={ch.fallbackImage}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-0.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#54D6CF] font-mono block truncate">
                    v{currentPhase.version} · {currentPhase.phase.toUpperCase()}
                  </span>
                  <span className="text-xs font-bold text-[#F0F3F6] group-hover/p1:text-[#54D6CF] transition-colors block truncate">
                    {featuredResonators.map((r) => r.name).join(" · ")}
                  </span>
                  <span className="text-[10px] font-semibold text-[#54D6CF] block truncate">
                    Active Now · View →
                  </span>
                </div>
              </div>

              {/* Box 2: Next Upcoming Phase / Teased Lineup */}
              {nextPreview && (
                <div
                  onClick={() => navigate(`/banners${nextPreview.targetHash}`)}
                  className="rounded-[6px] border border-[#2B3946] bg-[#111720] p-2.5 flex flex-col justify-between space-y-2 cursor-pointer hover:border-[#D6B66D]/70 transition-colors group/p2"
                >
                  <div className="flex -space-x-2 overflow-hidden py-1">
                    {nextPreview.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="relative h-10 w-10 rounded-full border-2 border-[#111720] bg-[#1C2632] overflow-hidden shrink-0 shadow-sm"
                      >
                        {"image" in item && item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="h-full w-full object-cover"
                            style={item.transformStyle ? { transform: item.transformStyle } : undefined}
                          />
                        ) : "characterId" in item && item.characterId ? (
                          <AssetImage
                            catalogId={item.characterId}
                            kind="resonator"
                            slot="portrait"
                            itemName={item.name}
                            element={item.element}
                            fallbackUrl={item.fallbackImage}
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                    ))}
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#D6B66D] font-mono block truncate">
                      {nextPreview.title}
                    </span>
                    <span className="text-xs font-bold text-[#F0F3F6] group-hover/p2:text-[#D6B66D] transition-colors block truncate">
                      {nextPreview.names}
                    </span>
                    <span className="text-[10px] font-semibold text-[#D6B66D] block truncate">
                      {nextPreview.statusLabel}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer Notice */}
          <div className="pt-2 border-t border-[#2B3946]/30">
            <span className="text-[10px] text-[#687887] block leading-tight">
              Source: Official Version {banners.version} Notice & Prydwen. Availability follows regional server rollout.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function charToElement(el: string): any {
  return el;
}
