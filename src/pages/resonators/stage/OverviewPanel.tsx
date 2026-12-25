import { useMemo, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import type { KuroResonatorGuide } from "@/services/kuroGuideService";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import {
  BUILD_TRACK,
  ELEMENT_COLOR,
  buildStatRows,
  splitCombo,
  type RosterEntry,
} from "./stageUtils";

interface OverviewPanelProps {
  entry: RosterEntry;
  kuroGuide: KuroResonatorGuide | undefined;
  calculatedStats: Record<string, { value: number; formatted: string }>;
  /** True while the character was picked automatically, not by the user. */
  autoPicked: boolean;
  loggedIn: boolean;
}

const sectionLabel = "font-mono text-[10px] uppercase tracking-[0.14em] text-[#929290]";

export function OverviewPanel({ entry, kuroGuide, calculatedStats, autoPicked, loggedIn }: OverviewPanelProps) {
  const [showMore, setShowMore] = useState(false);
  const { catalog, instance, isOwned } = entry;
  const isUpcoming = Boolean(catalog.isUpcoming);
  const color = ELEMENT_COLOR[catalog.element];
  const sequence = isOwned && instance ? instance.sequence || 0 : 0;
  const buildRank = isOwned && instance ? BUILD_TRACK.indexOf(instance.buildStatus) : -1;

  const statRows = useMemo(
    () => buildStatRows(kuroGuide?.recommendedStats, calculatedStats, isOwned),
    [kuroGuide, calculatedStats, isOwned]
  );
  const comboSteps = useMemo(() => splitCombo(catalog.skillDisplay), [catalog.skillDisplay]);
  const teammates = kuroGuide?.teammates ?? [];

  const tag = isUpcoming
    ? `UPCOMING RESONATOR · ${catalog.releasePatch || "FUTURE PATCH"}`
    : !autoPicked
    ? null
    : loggedIn
      ? "AUTO-PICKED · MOST OPTIMIZED BUILD"
      : "DEFAULT PICK · SYNC TO USE YOUR ROSTER";

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col items-end gap-2.5 border-l-2 border-[#DDBF61] pl-4">
        {tag && <div className="font-mono text-[10px] tracking-[0.16em] text-[#DDBF61]">{tag}</div>}

        <div className="flex items-center gap-3.5">
          <img
            src={ELEMENT_REMOTE_ICONS[catalog.element]}
            alt={catalog.element}
            title={catalog.element}
            className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_0_8px_rgba(0,0,0,0.6)]"
          />
          <div>
            <div className="text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#FCEEE3]">
              {catalog.name}
            </div>
            <div className="text-[13px] font-medium" style={{ color }}>
              {catalog.element} · {catalog.rarity}★ · {catalog.weaponType}
            </div>
          </div>
        </div>

        {!isUpcoming && (
          <>
            <div className="mt-1 flex items-center gap-3">
              <div className="flex items-center gap-[9px]">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      "block h-[11px] w-[11px] rotate-45 border",
                      i < sequence ? "border-[#DDBF61] bg-[#DDBF61]" : "border-[#929290] bg-transparent"
                    )}
                  />
                ))}
              </div>
              <span className="font-mono text-[10px] tracking-[0.1em] text-[#929290]">SEQUENCE {sequence} / 6</span>
            </div>

            <div className="flex w-full flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[10px] tracking-[0.1em] text-[#929290]">RATING TRACK</span>
                <span className="text-[13px] font-semibold text-[#DDBF61]">
                  {isOwned && instance ? instance.buildStatus : "Not owned"}
                </span>
              </div>
              <div className="flex gap-1">
                {BUILD_TRACK.map((label, i) => (
                  <div key={label} className="flex-1">
                    <div className={cn("h-1", buildRank >= i ? "bg-[#DDBF61]" : "bg-[#383832]")} />
                    <div
                      className={cn(
                        "mt-1.5 font-mono text-[9px] uppercase tracking-[0.06em]",
                        buildRank === i ? "text-[#DDBF61]" : "text-[#929290]"
                      )}
                    >
                      {label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {isUpcoming ? (
        <div className="mt-6 flex flex-1 flex-col items-center justify-center border border-[#524431]/60 bg-[#1B1B19]/85 p-8 text-center shadow-xl">
          <div className="relative mb-4 flex h-14 w-14 items-center justify-center border border-[#DDBF61]/50 bg-[#DDBF61]/10">
            <Sparkles className="h-7 w-7 text-[#DDBF61] drop-shadow-[0_0_8px_rgba(221,191,97,0.5)]" />
          </div>

          <h3 className="text-2xl font-bold tracking-tight text-[#FCEEE3]">
            No data yet
          </h3>

          <div className="mt-2 inline-flex items-center gap-2 border border-[#DDBF61]/40 bg-[#DDBF61]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DDBF61]">
            <span>Release: {catalog.releasePatch || "Upcoming Patch"}</span>
          </div>

          <p className="mt-4 max-w-sm text-xs leading-relaxed text-[#C1B9AE]">
            Official Kuro build guide, kit progression, recommended Echoes, and weapon synergies for{" "}
            <span className="font-semibold text-[#FCEEE3]">{catalog.name}</span> have not been published yet.
          </p>

          <div className="mt-6 w-full space-y-2 border-t border-[#383832] pt-4 text-left text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#929290]">Roster Status</span>
              <span className="font-mono font-medium text-[#DDBF61]">
                Upcoming ({catalog.releasePatch || "Future"})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#929290]">Official Kuro Guide</span>
              <span className="font-mono text-[#E5B76D]">Awaiting Kuro Release</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#929290]">Card & Splash Art</span>
              <span className="font-mono text-[#70C99B]">Prydwen Verified</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#929290]">Auto-Sync Pipeline</span>
              <span className="font-mono text-[#70C99B]">Active (Daily)</span>
            </div>
          </div>

          <div className="mt-5 border border-[#383832]/60 bg-[#0f0f0e]/60 px-3 py-2 text-[11px] leading-relaxed text-[#929290]">
            Detailed stats, rotation combos, and best-in-slot gear will be updated automatically as soon as Kuro releases the official guide.
          </div>
        </div>
      ) : (
      <div className="mt-5 flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ scrollbarWidth: "thin", scrollbarColor: "#383832 transparent" }}>
        {!showMore ? (
          <>
            <div className={cn(sectionLabel, "mb-2 text-right")}>Recommended stats</div>
            {statRows.length === 0 ? (
              <div className="border border-dashed border-[#383832] p-4 text-xs leading-relaxed text-[#C1B9AE]">
                No recommended stats published for {catalog.name} yet.
              </div>
            ) : (
              statRows.map((row, i) => (
                <div
                  key={row.name}
                  className={cn("flex h-10 items-center gap-3 px-3", i % 2 === 0 ? "bg-[#FCEEE3]/5" : "bg-transparent")}
                >
                  <span className="flex-1 truncate text-sm text-[#C1B9AE]">{row.name}</span>
                  <span
                    className={cn(
                      "font-mono text-[13px] font-bold",
                      row.current === null ? "text-[#929290]" : row.ok ? "text-[#70C99B]" : "text-[#E5B76D]"
                    )}
                  >
                    {row.current ?? "—"}
                  </span>
                  <span className="min-w-[62px] text-right font-mono text-[11px] text-[#929290]">/ {row.target}</span>
                  <span
                    className={cn(
                      "flex h-[18px] w-[18px] shrink-0 items-center justify-center",
                      row.ok ? "bg-[#70C99B]" : "border border-[#383832]"
                    )}
                    title={row.ok ? "Meets the recommendation" : undefined}
                  >
                    {row.ok && <Check className="h-3.5 w-3.5 text-[#0f0f0e]" strokeWidth={3} />}
                  </span>
                </div>
              ))
            )}
          </>
        ) : (
          <>
            <div className={cn(sectionLabel, "mb-2 text-right")}>Recommended teammates</div>
            {teammates.length === 0 ? (
              <div className="border border-dashed border-[#383832] p-4 text-xs text-[#C1B9AE]">
                No teammate recommendations published for {catalog.name} yet.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {teammates.map((slot, idx) => (
                  <div key={idx} className="space-y-2 border border-[#383832] bg-[#0f0f0e] p-2.5">
                    <div className="font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-[#929290]">
                      Slot {idx + 1} · {idx === 0 ? "Sub-DPS / Enabler" : "Support / Healer"}
                    </div>

                    <div className="flex items-center gap-2.5 border border-[#DDBF61]/40 bg-[#1B1B19] p-2">
                      <div className="h-10 w-8 shrink-0 overflow-hidden border border-[#383832] bg-[#0f0f0e]">
                        {slot.main.cardPictureUrl && (
                          <img src={slot.main.cardPictureUrl} alt="" className="h-full w-full object-cover object-top" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-[#FCEEE3]">{slot.main.name}</div>
                        <div className="text-[10px] text-[#929290]">{slot.main.star}★</div>
                      </div>
                      <span className="shrink-0 bg-[#DDBF61]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#DDBF61]">
                        Main Pick
                      </span>
                    </div>

                    {slot.spares.length > 0 && (
                      <div>
                        <span className="mb-1 block text-[10px] font-semibold text-[#929290]">Alternative Options:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {slot.spares.map((spare, sIdx) => (
                            <div
                              key={`${spare.name}-${sIdx}`}
                              className="flex items-center gap-1.5 border border-[#383832] bg-[#1B1B19]/60 px-2 py-1 text-[11px]"
                            >
                              {spare.cardPictureUrl && (
                                <img src={spare.cardPictureUrl} alt="" className="h-4 w-4 object-cover object-top" />
                              )}
                              <span className="font-medium text-[#C1B9AE]">{spare.name}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className={cn(sectionLabel, "mb-2 mt-[18px] text-right")}>Recommended combo</div>
            {comboSteps.length === 0 ? (
              <div className="border border-dashed border-[#383832] p-4 text-xs text-[#C1B9AE]">
                No combo published for {catalog.name} yet.
              </div>
            ) : comboSteps.length === 1 ? (
              <div className="border border-[#383832] bg-[#0f0f0e] p-3 font-mono text-xs leading-relaxed text-[#DDBF61]">
                {comboSteps[0]}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {comboSteps.map((step, i) => (
                  <span key={`${step}-${i}`} className="flex items-center gap-1.5">
                    <span className="flex h-[30px] items-center border border-[#383832] bg-[#1B1B19] px-2.5 text-xs text-[#FCEEE3]">
                      {step}
                    </span>
                    {i < comboSteps.length - 1 && <span className="text-xs text-[#DDBF61]">›</span>}
                  </span>
                ))}
              </div>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          aria-label="Toggle teammates and combo"
          aria-pressed={showMore}
          className="mt-2.5 h-[30px] shrink-0 cursor-pointer border border-[#383832] bg-[#1B1B19] text-[13px] tracking-[0.2em] text-[#929290] transition-colors hover:border-[#DDBF61] hover:text-[#FCEEE3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DDBF61]"
        >
          {showMore ? "BACK TO STATS" : "···"}
        </button>

        <div className="mt-5">
          <div className="mb-2.5 text-right text-sm text-[#C1B9AE]">Combat Roles</div>
          <div className="flex flex-wrap justify-end gap-2">
            {catalog.roleTags.map((role) => (
              <span
                key={role}
                className="flex h-8 items-center border border-[#383832] bg-[#1B1B19] px-3 text-xs font-medium text-[#DDBF61]"
              >
                {role}
              </span>
            ))}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
