import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/lib/motion";

interface CountUpProps {
  /** The number to show. `undefined` shows "--" (still loading). */
  value: number | undefined;
  className?: string;
  /** Seconds. */
  duration?: number;
}

/**
 * A whole number that counts up to its value.
 * First load counts from 0; later changes count from the number that was on screen.
 * Writes straight to the DOM node, so it does not re-render React 60 times a second.
 */
export function CountUp({ value, className, duration = 0.9 }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node || value === undefined) return;

    if (reduceMotion) {
      node.textContent = String(value);
      shown.current = value;
      return;
    }

    const controls = animate(shown.current, value, {
      duration,
      ease: EASE_OUT,
      onUpdate: (latest) => {
        shown.current = latest;
        node.textContent = String(Math.round(latest));
      },
    });
    return () => controls.stop();
  }, [value, duration, reduceMotion]);

  if (value === undefined) return <span className={className}>--</span>;
  return <span ref={ref} className={className} />;
}
