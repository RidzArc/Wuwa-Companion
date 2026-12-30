import type { ReactNode } from "react";
import { EllipsisVertical, Monitor, Smartphone } from "lucide-react";

/**
 * True when the browser identifies itself as a phone.
 *
 * This reads the user agent on purpose, not the screen width. A phone with "Desktop site" switched on
 * reports a desktop user agent (and a ~980px viewport), so it passes. A small desktop window never
 * matches. Tablets that already send a desktop user agent (iPadOS) pass too.
 */
export function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;

  // Chromium: the cleanest signal, and it flips with "Desktop site".
  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  if (uaData && typeof uaData.mobile === "boolean") return uaData.mobile;

  // Safari, Firefox and others.
  return /Android.+Mobile|iPhone|iPod|Windows Phone|IEMobile|BlackBerry|Opera Mini|webOS/i.test(navigator.userAgent);
}

/** The three-dot menu button, drawn as the icon browsers show instead of spelling it out. */
function MenuIcon() {
  return (
    <EllipsisVertical className="inline h-4 w-4 -translate-y-px align-middle text-[#fceee3]" aria-label="menu" />
  );
}

const STEPS: { browser: string; how: ReactNode }[] = [
  {
    browser: "Chrome",
    how: (
      <>
        Tap <MenuIcon /> → Desktop site
      </>
    ),
  },
  { browser: "Safari", how: "aA button in the address bar \u2192 Request Desktop Website" },
  {
    browser: "Firefox",
    how: (
      <>
        Tap <MenuIcon /> → Desktop site
      </>
    ),
  },
];

/** Full-screen notice shown instead of the app on phones. */
export function MobileBlock() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0f0f0e] px-4 py-10 text-[#fceee3]">
      <div className="w-full max-w-md">
        <img src="/logo.svg" alt="WWCP" width={56} height={56} draggable={false} className="h-14 w-14" />

        <div className="mt-8 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddbf61]">
          <span className="h-px w-8 bg-[#ddbf61]" />
          Desktop only
        </div>
        <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight">
          WWCP works best on a desktop
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#929290]">
          The tier lists, build tools and Resonator pages are laid out for a large screen, so they are not available
          on phones. Pick one of these to continue.
        </p>

        <ul className="mt-8 space-y-3">
          <li className="flex gap-4 border border-[#383832] bg-[#1b1b19] p-4">
            <Monitor className="mt-0.5 h-5 w-5 shrink-0 text-[#ddbf61]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold">Open it on a PC</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[#929290]">
                Use a computer or laptop and open this same address.
              </p>
            </div>
          </li>

          <li className="flex gap-4 border border-[#383832] bg-[#1b1b19] p-4">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#ddbf61]" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">Turn on desktop mode</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[#929290]">
                Ask your browser for the desktop version. The page reloads by itself.
              </p>
              <dl className="mt-3 space-y-2">
                {STEPS.map((s) => (
                  <div key={s.browser} className="border-t border-[#383832] pt-2">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#ddbf61]">{s.browser}</dt>
                    <dd className="mt-0.5 text-[13px] text-[#c1b9ae]">{s.how}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </li>
        </ul>
      </div>
    </main>
  );
}
