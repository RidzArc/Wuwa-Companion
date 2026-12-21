import { useNavigate } from "react-router-dom";
import { Bot, X, AlertTriangle } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useToastStore } from "@/stores/toast";
import { cn } from "@/lib/cn";
import { EASE_OUT } from "@/lib/motion";

/** Renders the toast queue, top centre. Click a toast to open its page. */
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  const navigate = useNavigate();

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex flex-col items-center gap-2 px-4"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const isError = t.tone === "error";
          return (
            <m.div
              key={t.id}
              layout="position"
              // Drops in from above with a little spring; leaves by lifting up and shrinking slightly.
              initial={{ opacity: 0, y: -36, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -24, scale: 0.94, transition: { duration: 0.2, ease: EASE_OUT } }}
              transition={{ type: "spring", stiffness: 520, damping: 32, mass: 0.8 }}
              className="pointer-events-auto w-[min(420px,100%)]"
            >
              <div
                className={cn(
                  "relative flex items-start gap-3 overflow-hidden border bg-[#1b1b19] p-3 pl-4 shadow-[0_10px_36px_rgba(0,0,0,0.55)]",
                  isError ? "border-[#c0584f]/50" : "border-[#ddbf61]/40"
                )}
              >
                {/* One light sweep across the card as it lands */}
                <m.span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-y-0 left-0 w-1/3 skew-x-[-20deg]",
                    isError
                      ? "bg-gradient-to-r from-transparent via-[#c0584f]/20 to-transparent"
                      : "bg-gradient-to-r from-transparent via-[#ddbf61]/20 to-transparent"
                  )}
                  initial={{ x: "-120%" }}
                  animate={{ x: "420%" }}
                  transition={{ duration: 0.9, delay: 0.12, ease: EASE_OUT }}
                />

                <span
                  aria-hidden="true"
                  className={cn("absolute bottom-0 left-0 top-0 w-[2px]", isError ? "bg-[#c0584f]" : "bg-[#ddbf61]")}
                />

                {/* Icon pops in a beat after the card */}
                <m.span
                  className={cn("relative mt-0.5 shrink-0", isError ? "text-[#c0584f]" : "text-[#ddbf61]")}
                  initial={{ scale: 0, rotate: -40 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 600, damping: 20, delay: 0.1 }}
                >
                  {isError ? <AlertTriangle className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </m.span>

                <button
                  type="button"
                  onClick={() => {
                    if (t.to) navigate(t.to);
                    dismiss(t.id);
                  }}
                  className="relative min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-none"
                >
                  <div className="text-[13px] font-semibold text-[#fceee3]">{t.title}</div>
                  {t.message && <div className="mt-0.5 text-xs text-[#929290]">{t.message}</div>}
                </button>

                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss"
                  className="relative shrink-0 cursor-pointer text-[#929290] transition-colors hover:text-[#fceee3]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>

                {/* Time left: a thin line that drains until the toast goes away */}
                <m.span
                  aria-hidden="true"
                  className={cn(
                    "absolute bottom-0 left-0 h-[2px] w-full origin-left",
                    isError ? "bg-[#c0584f]/70" : "bg-[#ddbf61]/70"
                  )}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: t.durationMs / 1000, ease: "linear" }}
                />
              </div>
            </m.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
