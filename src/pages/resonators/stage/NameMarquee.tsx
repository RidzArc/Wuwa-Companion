import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import type { ElementType } from "@/domain/types";

/** Normal drift, in px per second (moves to the right). */
const BASE_SPEED = 38;
/** Extra px/s given in one go when the Resonator changes. */
const BOOST_SPEED = 2800;
/** Seconds for that extra speed to fade to ~37%. The marquee is back to normal after about 4x this. */
const BOOST_TAU = 0.45;

/**
 * Endless running text behind the stage:  ... NAME <element> NAME <element> NAME ...
 *
 * It drifts to the right forever. When `name` changes it gets a burst of speed while the text swaps,
 * then eases back to the normal pace.
 *
 * One requestAnimationFrame loop owns the position and writes a single transform per frame, so there is no
 * animation object to rebuild or restart when the name (and so the width of one repeat) changes.
 * The repeat width comes from ResizeObserver (layout size). getBoundingClientRect would be wrong here because the
 * whole strip is rotated, which inflates the box and makes the loop restart at the wrong spot.
 */
export function NameMarquee({ name, element }: { name: string; element: ElementType }) {
  const reduceMotion = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const unitRef = useRef<HTMLSpanElement>(null);

  const unitWidth = useRef(0); // width of one repeat, read every frame
  const offset = useRef(0);
  const boost = useRef(0);

  const [unit, setUnit] = useState(0); // same value, but as state so the number of repeats re-renders
  const [wrapWidth, setWrapWidth] = useState(0);

  // Layout sizes (not affected by the rotation). Fires again whenever the name, the font or the window changes them.
  useEffect(() => {
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.borderBoxSize?.[0]?.inlineSize ?? (entry.target as HTMLElement).offsetWidth;
        if (entry.target === unitRef.current) {
          unitWidth.current = w;
          // Keep the same place in the loop when the repeat gets wider or narrower.
          if (w > 0) offset.current %= w;
          setUnit(w);
        } else {
          setWrapWidth(w);
        }
      }
    });
    if (wrapRef.current) ro.observe(wrapRef.current);
    if (unitRef.current) ro.observe(unitRef.current);
    return () => ro.disconnect();
  }, []);

  const copies = unit > 0 && wrapWidth > 0 ? Math.max(3, Math.ceil(wrapWidth / unit) + 2) : 6;

  // Burst of speed on every change except the very first render.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    boost.current = BOOST_SPEED;
  }, [name]);

  // The one loop.
  useEffect(() => {
    if (reduceMotion) return;
    let id = 0;
    let last = performance.now();

    const tick = (now: number) => {
      // Capped, so coming back to the tab does not make the text jump.
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      boost.current *= Math.exp(-dt / BOOST_TAU);
      if (boost.current < 0.5) boost.current = 0;

      const u = unitWidth.current;
      const track = trackRef.current;
      if (u > 0 && track) {
        offset.current = (offset.current + (BASE_SPEED + boost.current) * dt) % u;
        // Starts one repeat to the left, so the left edge is always filled.
        track.style.transform = `translate3d(${offset.current - u}px,0,0)`;
      }
      id = requestAnimationFrame(tick);
    };

    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [reduceMotion]);

  return (
    <div ref={wrapRef} aria-hidden="true" className="relative w-full overflow-hidden">
      <div ref={trackRef} className="flex w-max whitespace-nowrap will-change-transform">
        {Array.from({ length: copies }, (_, i) => (
          <span
            key={i}
            ref={i === 0 ? unitRef : undefined}
            className="inline-flex shrink-0 items-center gap-[0.3em] pr-[0.3em]"
          >
            <span>{name}</span>
            <img
              src={ELEMENT_REMOTE_ICONS[element]}
              alt=""
              draggable={false}
              // Sepia-toned so it matches the warm, faint text.
              style={{ height: "0.7em", width: "0.7em", filter: "sepia(1) saturate(0.8)", opacity: 0.07 }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}
