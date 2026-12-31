import { useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { EASE_OUT } from "@/lib/motion";
import { ELEMENT_COLOR } from "./stageUtils";
import { isImageLoaded, markImageLoaded, preloadImage } from "@/features/assets/assetCache";
import type { CharacterCatalogItem } from "@/domain/types";
import { tagCatalogService } from "@/services/tagCatalogService";
import type { EncoreCharacterDetail } from "@/services/encoreCharacterService";

interface ResonatorStageProps {
  catalog: CharacterCatalogItem;
  /** Encore.moe detail for this character; carries the full-body art. */
  encoreDetail: EncoreCharacterDetail | null;
  /** True while the Encore detail for this character is still being fetched. */
  loading: boolean;
}

interface StageArt {
  key: string;
  catalog: CharacterCatalogItem;
  candidates: string[];
}

function pickArt(catalog: CharacterCatalogItem, encoreDetail: EncoreCharacterDetail | null): StageArt {
  // Official half-body splash illustration first (Kuro guide & Encore.moe),
  // then full-body character art (TAG FullBody). Banners and head icons are
  // never used as the stage portrait. Broken URLs fall through to the next
  // candidate; when no real art exists, "No Data Yet" is shown instead.
  const candidates = Array.from(
    new Set(
      [
        catalog.illustrationPictureUrl,
        encoreDetail?.RolePortrait,
        encoreDetail?.Skins?.[0]?.PreviewRoleCard,
        encoreDetail?.FormationRoleCard,
        tagCatalogService.getAsset(catalog.name || catalog.id, "FullBody"),
      ].filter((url): url is string => Boolean(url))
    )
  );
  return { key: `${catalog.id}:${candidates.join("|")}`, catalog, candidates };
}

/**
 * Centre of the page. Shows the character's half-body / full-body portrait, never the head-only icon
 * or a wide promo banner.
 *
 * When another character is picked, the previous art stays on screen until the new picture has been
 * downloaded, then swaps over with a short fade. So the stage never goes blank in between.
 */
export function ResonatorStage({ catalog, encoreDetail, loading }: ResonatorStageProps) {
  // While the Encore detail is still coming we do not know the final art yet, so keep what we have.
  const desired = loading && !encoreDetail ? null : pickArt(catalog, encoreDetail);
  const [shown, setShown] = useState<StageArt | null>(desired);
  const desiredRef = useRef(desired);
  desiredRef.current = desired;
  const desiredKey = desired?.key;

  useEffect(() => {
    const next = desiredRef.current;
    if (!next) return;
    let active = true;
    void (async () => {
      for (const candidate of next.candidates) {
        if (isImageLoaded(candidate)) break;
        if (await preloadImage(candidate)) break;
      }
      if (active) setShown(next);
    })();
    return () => {
      active = false;
    };
  }, [desiredKey]);

  const art = shown ?? desired;
  if (!art) return null;
  return <FullBodyImage key={art.key} catalog={art.catalog} candidates={art.candidates} />;
}

function FullBodyImage({ catalog, candidates }: { catalog: CharacterCatalogItem; candidates: string[] }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const color = ELEMENT_COLOR[catalog.element];
  const src = candidates[attempt];

  // Entrance, replayed every time the art changes (the component is keyed per character):
  // the Resonator glides in from the right, sharpening out of a blur, while a ring of element light expands behind.
  const enter = {
    // No blur on purpose: filtering an image this big every frame makes the entrance stutter.
    initial: { opacity: 0, x: 56, scale: 0.94 },
    animate: { opacity: 1, x: 0, scale: 1 },
    transition: { duration: 0.6, ease: EASE_OUT },
  };
  const pulse = (
    <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <m.div
        className="aspect-square h-[75%] rounded-full"
        style={{ background: `radial-gradient(closest-side, ${color}66, ${color}00 70%)` }}
        initial={{ opacity: 0.9, scale: 0.55 }}
        animate={{ opacity: 0, scale: 1.35 }}
        transition={{ duration: 0.9, ease: EASE_OUT }}
      />
    </div>
  );

  // Sized by height, not width: in a narrow window the art keeps its size and spills
  // sideways (behind the side panels) instead of shrinking to fit the column.
  const imgClass = "block h-full w-auto max-w-none shrink-0 select-none object-contain object-bottom";

  if (!src || failed) {
    return (
      <>
        {pulse}
        <m.div className="flex h-full w-full items-center justify-center" {...enter}>
          <div className="flex flex-col items-center justify-center gap-2 select-none">
            <span className="font-mono text-2xl font-bold uppercase tracking-[0.2em] text-[#929290]/40 sm:text-3xl">
              No Data Yet
            </span>
            <span className="font-mono text-xs uppercase tracking-widest text-[#929290]/25">
              Artwork Awaiting Release
            </span>
          </div>
        </m.div>
      </>
    );
  }

  return (
    <>
      {pulse}
      <m.div className="flex h-full w-full justify-center" {...enter}>
        <img
          src={src}
          alt={catalog.name}
          decoding="async"
          onLoad={() => markImageLoaded(src)}
          onError={() => {
            markImageLoaded(src);
            if (attempt + 1 < candidates.length) {
              setAttempt(attempt + 1);
            } else {
              setFailed(true);
            }
          }}
          className={imgClass}
        />
      </m.div>
    </>
  );
}
