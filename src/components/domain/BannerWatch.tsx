import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight, ArrowUpRight, Check, Globe, Sword } from "lucide-react";
import { m } from "motion/react";
import { cn } from "@/lib/cn";
import { TRANSITION, fadeUp, stagger } from "@/lib/motion";
import { accountDb } from "@/data/db/accountDb";
import type { ResonatorRecord } from "@/data/db/accountDb";
import { prydwenService, type CountdownResult } from "@/services/prydwenService";
import { ELEMENT_COLOR } from "@/pages/resonators/stage/stageUtils";
import type { ElementType } from "@/domain/types";
import { AssetImage } from "./AssetImage";
import { tagCatalogService } from "@/services/tagCatalogService";

function guidePath(characterId: string) {
  return `/resonators/${characterId.replace(/^resonator:/, "")}`;
}

/** Ticks once a second toward an end date. Returns null until the first tick or when there is no date. */
function useCountdown(endIso: string | undefined): CountdownResult | null {
  const [value, setValue] = useState<CountdownResult | null>(null);
  useEffect(() => {
    if (!endIso) {
      setValue(null);
      return;
    }
    const tick = () => setValue(prydwenService.calculateCountdown(endIso, false));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endIso]);
  return value;
}

function CountdownCells({ value }: { value: CountdownResult | null }) {
  const cells = [
    { label: "Days", n: value?.days },
    { label: "Hours", n: value?.hours },
    { label: "Min", n: value?.minutes },
    { label: "Sec", n: value?.seconds },
  ];
  return (
    <div className="grid grid-cols-4 divide-x divide-[#383832] border border-[#383832] bg-[#0f0f0e]">
      {cells.map((c) => (
        <div key={c.label} className="px-2 py-3 text-center">
          {/* Keyed by the text: each change drops in from just above, like a tick. */}
          <m.div
            key={c.n === undefined ? "--" : String(c.n)}
            initial={{ opacity: 0.25, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={TRANSITION.fast}
            className="font-mono text-2xl font-semibold tabular-nums leading-none text-[#ddbf61]"
          >
            {c.n === undefined ? "--" : String(c.n).padStart(2, "0")}
          </m.div>
          <div className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#929290]">{c.label}</div>
        </div>
      ))}
    </div>
  );
}

/** The weapon's own icon, or a plain sword mark when there is no image. */
function WeaponIcon({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-[#383832] bg-[#0f0f0e] p-1">
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        <Sword className="h-4 w-4 text-[#ddbf61]" />
      )}
    </div>
  );
}

/**
 * Where the face sits in teased splash art, as a percent of the image, plus how far to zoom in on it.
 * Splash art is full artwork (often 16:9), so a plain crop misses the face. Names that are not listed here get a
 * guess from the image shape: wide art has the character on the right, tall art has the face near the top.
 */
const FACE_FOCUS: Record<string, { x: number; y: number; z: number }> = {
  anna: { x: 68, y: 36, z: 3.5 },
  april: { x: 50, y: 21, z: 1.6 },
};

function FaceCrop({ src, name }: { src: string; name: string }) {
  const [guess, setGuess] = useState<{ x: number; y: number; z: number } | null>(null);
  const focus = FACE_FOCUS[name.toLowerCase()] ?? guess;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onLoad={(e) => {
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
        setGuess(w > h ? { x: 68, y: 35, z: 3 } : { x: 50, y: 20, z: 1.6 });
      }}
      className="h-full w-full object-cover"
      style={
        focus
          ? {
              objectPosition: `${focus.x}% ${focus.y}%`,
              transformOrigin: `${focus.x}% ${focus.y}%`,
              transform: `scale(${focus.z})`,
            }
          : undefined
      }
    />
  );
}

export function BannerWatch() {
  const banners = useMemo(() => prydwenService.getBanners(), []);
  const activePhaseInfo = useMemo(() => prydwenService.getActivePhaseData(), []);
  const currentPhase = activePhaseInfo.currentPhase;
  const isPhase2Active = activePhaseInfo.isPhase2Active;
  const activeHash = isPhase2Active ? "#phase-2" : "#phase-1";

  const region = useMemo(() => prydwenService.detectUserRegion(), []);
  const countdown = useCountdown(currentPhase.regions?.[region]?.endDateIso);

  const ownedResonators = useLiveQuery<ResonatorRecord[]>(() => accountDb.resonators.toArray(), []);
  const ownedMap = useMemo(() => {
    const map = new Map<string, ResonatorRecord>();
    for (const r of ownedResonators ?? []) {
      if (r.owned) {
        map.set(r.characterId, r);
        map.set(r.characterId.toLowerCase(), r);
      }
    }
    return map;
  }, [ownedResonators]);

  // Weapon icons by weapon name. A Resonator's own data may not carry one, but the phase's weapon banner does.
  const weaponIcons = useMemo(() => {
    const map = new Map<string, string>();
    const norm = (s?: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const allWb = [
      currentPhase.weaponBanners?.featuredWeapon,
      ...(currentPhase.weaponBanners?.rerunWeapons || []),
      banners.phase2?.weaponBanners?.featuredWeapon,
      ...(banners.phase2?.weaponBanners?.rerunWeapons || []),
    ].filter(Boolean);
    for (const w of allWb) {
      if (w?.name && w.icon) {
        map.set(w.name.toLowerCase(), w.icon);
        map.set(norm(w.name), w.icon);
      }
    }
    const st = map.get("spectraltrigger");
    if (st) {
      map.set("spectro trigger", st);
      map.set("spectrotrigger", st);
    }
    return map;
  }, [currentPhase, banners]);

  // The Resonators on the live banner: the main 5★ first, then the reruns.
  const featured = useMemo(() => {
    const main = currentPhase.mainBanner;
    return [
      {
        id: "banner-main",
        characterId: main.characterId,
        name: main.name,
        tag: main.isDebut ? "New debut" : "Featured",
        element: main.element as ElementType,
        weaponType: main.weaponType,
        fallbackImage: main.fallbackImage,
        bannerImage: main.bannerImage || main.image,
        signatureWeapon: main.signatureWeapon,
        isDebut: Boolean(main.isDebut),
      },
      ...currentPhase.rerunBanners.map((r, i) => ({
        id: `banner-rerun-${i}`,
        characterId: r.characterId,
        name: r.name,
        tag: "Rerun",
        element: r.element as ElementType,
        weaponType: r.weaponType,
        fallbackImage: r.fallbackImage,
        bannerImage: r.bannerImage || r.image,
        signatureWeapon: r.signatureWeapon,
        isDebut: false,
      })),
    ];
  }, [currentPhase]);

  const fourStarsText = currentPhase.fourStars.map((r) => r.name).join(", ");

  // What comes after the live phase: the next phase, or the teased lineup.
  const nextPreview = useMemo(() => {
    if (isPhase2Active) {
      const upcoming = banners.upcomingBanners?.slice(0, 2) || [];
      if (upcoming.length === 0) return null;
      return {
        eyebrow: `Version ${banners.version} · Teased`,
        when: upcoming[0]?.expectedStart ?? "",
        hash: "#teased-banners",
        items: upcoming.map((u) => ({
          key: u.id,
          name: u.name,
          image: u.image as string | undefined,
          transformStyle: u.transformStyle as string | undefined,
          characterId: undefined as string | undefined,
          element: undefined as ElementType | undefined,
          fallbackImage: undefined as string | undefined,
        })),
      };
    }
    if (banners.phase2) {
      const p2 = [banners.phase2.mainBanner, ...banners.phase2.rerunBanners];
      return {
        eyebrow: `Version ${banners.version} · Phase 2`,
        when: `Starts ${banners.phase2.startDate}`,
        hash: "#phase-2",
        items: p2.map((r) => ({
          key: r.characterId,
          name: r.name,
          image: undefined as string | undefined,
          transformStyle: undefined as string | undefined,
          characterId: r.characterId as string | undefined,
          element: r.element as ElementType | undefined,
          fallbackImage: tagCatalogService.getAsset(r.name, "CardPortrait") || (r.fallbackImage as string | undefined),
        })),
      };
    }
    return null;
  }, [isPhase2Active, banners]);

  return (
    <section className="space-y-5">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-[#383832] pb-4">
        <div>
          <div className="mb-2 flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#ddbf61]">
            <span className="h-px w-5 bg-[#ddbf61]" />
            Banner watch
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#fceee3] md:text-3xl">On the banners now</h2>
          <p className="mt-1.5 text-xs text-[#929290]">
            Version {currentPhase.version} {currentPhase.phase} · {currentPhase.startDate} to {currentPhase.endDate}
          </p>
        </div>
        <Link
          to={`/banners${activeHash}`}
          className="mb-1 inline-flex items-center gap-1.5 text-xs text-[#ddbf61] transition-colors hover:text-[#fceee3]"
        >
          All banners <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <m.div
        variants={stagger(0.12)}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "0px 0px -40px 0px" }}
        className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]"
      >
        {/* Live banner */}
        <m.div variants={fadeUp} className="border border-[#383832] bg-[#1b1b19]">
          <m.div variants={stagger(0.08, 0.05)} className="grid grid-cols-1 gap-px bg-[#383832] sm:grid-cols-3">
            {featured.map((char) => {
              const ownedInst = ownedMap.get(char.characterId) || ownedMap.get(`resonator:${char.name.toLowerCase()}`);
              const owned = Boolean(ownedInst);
              const accent = ELEMENT_COLOR[char.element] ?? "#ddbf61";
              const isWideDebut = char.isDebut && (featured.length === 5 || featured.length % 3 === 2);
              const debutBanner = isWideDebut
                ? tagCatalogService.getAsset(char.name, "AltBanner") ||
                  tagCatalogService.getAsset(char.name, "Banner") ||
                  char.bannerImage ||
                  char.fallbackImage
                : undefined;
              const cardPortrait = !isWideDebut
                ? tagCatalogService.getAsset(char.name, "CardPortrait") || char.fallbackImage
                : undefined;

              return (
                <m.div key={char.id} variants={fadeUp} className={cn("flex bg-[#1b1b19]", isWideDebut && "sm:col-span-2")}>
                <Link
                  to={guidePath(char.characterId)}
                  className="group flex w-full flex-col bg-[#1b1b19] transition-colors hover:bg-[#222220] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ddbf61]"
                >
                  <div
                    className={cn(
                      "relative w-full overflow-hidden bg-[#0f0f0e]",
                      isWideDebut ? "aspect-[16/9] sm:aspect-[8/5]" : "aspect-[4/5]"
                    )}
                  >
                    <AssetImage
                      catalogId={char.characterId}
                      kind="resonator"
                      slot={isWideDebut ? "cover" : "portrait"}
                      itemName={char.name}
                      element={char.element}
                      fallbackUrl={isWideDebut ? debutBanner : cardPortrait}
                      className={cn(
                        "h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]",
                        isWideDebut ? "object-center" : "object-top"
                      )}
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f0f0e] via-[#0f0f0e]/20 to-transparent" />

                    <span
                      className={cn(
                        "absolute left-3 top-3 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider",
                        char.tag === "Rerun" ? "border border-[#383832] bg-[#0f0f0e]/85 text-[#c1b9ae]" : "bg-[#ddbf61] text-[#0f0f0e]"
                      )}
                    >
                      {char.tag}
                    </span>

                    {owned ? (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 bg-[#70c99b] px-2 py-1 font-mono text-[10px] font-bold text-[#0f0f0e]">
                        <Check className="h-3 w-3" strokeWidth={3} /> Owned
                        {ownedInst?.level && ownedInst.level > 1 ? ` · Lv.${ownedInst.level}` : ""}
                      </span>
                    ) : (
                      <span className="absolute right-3 top-3 border border-[#383832] bg-[#0f0f0e]/85 px-2 py-1 font-mono text-[10px] text-[#929290]">
                        Not owned
                      </span>
                    )}

                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em]" style={{ color: accent }}>
                        {char.element} · {char.weaponType}
                      </div>
                      <h3 className="mt-0.5 truncate text-xl font-semibold leading-tight tracking-tight text-[#fceee3] transition-colors group-hover:text-[#ddbf61]">
                        {char.name}
                      </h3>
                    </div>
                  </div>

                  {(() => {
                    const rawName = char.signatureWeapon.name;
                    const sigName = rawName.toLowerCase() === "spectro trigger" ? "Spectral Trigger" : rawName;
                    const iconSrc =
                      char.signatureWeapon.icon ??
                      weaponIcons.get(sigName.toLowerCase()) ??
                      weaponIcons.get(rawName.toLowerCase()) ??
                      weaponIcons.get(sigName.toLowerCase().replace(/[^a-z0-9]/g, ""));
                    return (
                      <div className="flex items-center gap-3 border-t border-[#383832] px-4 py-3">
                        <WeaponIcon
                          src={iconSrc}
                          name={sigName}
                        />
                        <div className="min-w-0">
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#929290]">Signature weapon</div>
                          <div className="truncate text-xs font-semibold text-[#fceee3]">{sigName}</div>
                        </div>
                      </div>
                    );
                  })()}
                </Link>
                </m.div>
              );
            })}
          </m.div>

          <div className="space-y-1 border-t border-[#383832] px-4 py-3 text-[12px] leading-relaxed">
            {currentPhase.announcementNotice && <p className="text-[#c1b9ae]">{currentPhase.announcementNotice}</p>}
            {/* The notice often already lists the 4★ rate-ups; only repeat them when it does not. */}
            {fourStarsText && !/rate-?ups?/i.test(currentPhase.announcementNotice ?? "") && (
              <p className="text-[#929290]">
                <span className="text-[#c1b9ae]">4★ rate-ups:</span> {fourStarsText}
              </p>
            )}
          </div>
        </m.div>

        {/* Side: countdown + next */}
        <m.div variants={stagger(0.1)} className="flex flex-col gap-5">
          <m.div variants={fadeUp} className="border border-[#383832] bg-[#1b1b19] p-4">
            <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">
              <span>{currentPhase.phase} ends in</span>
              <span className="inline-flex items-center gap-1 normal-case tracking-normal">
                <Globe className="h-3 w-3" /> {region}
              </span>
            </div>
            <CountdownCells value={countdown} />
            <p className="mt-3 font-mono text-[11px] text-[#929290]">Ends {currentPhase.endDate}, server time</p>
          </m.div>

          {nextPreview && (
            <m.div variants={fadeUp} className="flex flex-1 flex-col">
            <Link
              to={`/banners${nextPreview.hash}`}
              className="group flex flex-1 flex-col gap-4 border border-[#383832] bg-[#1b1b19] p-4 transition-colors hover:border-[#ddbf61]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
            >
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">Up next</div>
                <div className="mt-1 text-base font-semibold text-[#fceee3] transition-colors group-hover:text-[#ddbf61]">
                  {nextPreview.eyebrow}
                </div>
                {nextPreview.when && <div className="mt-0.5 font-mono text-[11px] text-[#e5b76d]">{nextPreview.when}</div>}
              </div>

              {/* The rows share the card's height, so the portraits and names grow to fill it with no empty gap. */}
              <ul className="flex flex-1 flex-col gap-3">
                {nextPreview.items.map((item) => (
                  <li key={item.key} className="flex min-h-[88px] flex-1 items-stretch gap-4">
                    <div className="relative w-28 shrink-0 overflow-hidden border border-[#383832] bg-[#242421] transition-colors group-hover:border-[#ddbf61]/40">
                      {item.image ? (
                        <FaceCrop src={item.image} name={item.name} />
                      ) : item.characterId ? (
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
                    <span className="flex min-w-0 items-center text-xl font-semibold leading-tight tracking-tight text-[#fceee3]">
                      <span className="truncate">{item.name}</span>
                    </span>
                  </li>
                ))}
              </ul>

              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#ddbf61]">
                View <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </Link>
            </m.div>
          )}
        </m.div>
      </m.div>

      <p className="text-[11px] text-[#929290]">
        Source: official Version {banners.version} notice and Prydwen. Availability follows each server's rollout.
      </p>
    </section>
  );
}
