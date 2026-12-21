import type { Transition, Variants } from "motion/react";

/**
 * Shared motion language for WWCP.
 * Keep every animation on these values so the whole app moves the same way:
 * short, ease-out, no bounce. Quiet and precise, like the rest of the UI.
 */

/** Ease-out (fast start, soft landing). */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const DURATION = {
  /** Hovers, small state changes. */
  fast: 0.16,
  /** Most enter/exit animations. */
  base: 0.24,
  /** Page level or large surfaces. */
  slow: 0.36,
} as const;

export const TRANSITION: Record<"fast" | "base" | "slow", Transition> = {
  fast: { duration: DURATION.fast, ease: EASE_OUT },
  base: { duration: DURATION.base, ease: EASE_OUT },
  slow: { duration: DURATION.slow, ease: EASE_OUT },
};

/**
 * Spring for things that physically move (tab underline, sidebar highlight). Critically damped:
 * stiffness 900 / damping 60 / mass 1 gives 2*sqrt(900*1) = 60, so it lands in about 0.2s with no
 * overshoot and no slow tail (the old, softer values dragged for ~0.5s and felt laggy).
 */
export const SPRING_LAYOUT: Transition = { type: "spring", stiffness: 900, damping: 60, mass: 1 };

/**
 * Props for items in a filterable grid (tiles, cards, rows).
 * `layout="position"` glides them to their new spot when a filter changes (position only, so images never
 * stretch). New ones fade in from slightly small. Spread it: <m.div {...ITEM_MOTION}>.
 */
export const ITEM_MOTION = {
  layout: "position" as const,
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1 },
  transition: TRANSITION.base,
};

/** Page enter: fade in and rise 8px. */
export const pageVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: TRANSITION.base },
};

/** Fade + rise for a single block. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: TRANSITION.base },
};

/** Slide in from the left (sidebar items). */
export const slideIn: Variants = {
  hidden: { opacity: 0, x: -8 },
  show: { opacity: 1, x: 0, transition: TRANSITION.base },
};

/** Parent that staggers its children. Children use `fadeUp`. */
export function stagger(step = 0.05, delay = 0): Variants {
  return {
    hidden: {},
    show: { transition: { staggerChildren: step, delayChildren: delay } },
  };
}
