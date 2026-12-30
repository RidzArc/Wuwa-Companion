import { useEffect, useState } from "react";
import { RouterProvider } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { router } from "./router";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { accountRepo } from "@/data/repositories/accountRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import { preloadCritical, startBackgroundPrefetch } from "@/features/assets/preloader";
import { MobileBlock, isMobileBrowser } from "@/components/MobileBlock";

/**
 * Phones are blocked before anything loads, so they never start the database seed or the artwork preload.
 * Turning on "Desktop site" in the phone browser changes the user agent and lets them through.
 */
export function App() {
  const [blocked] = useState(isMobileBrowser);
  return blocked ? <MobileBlock /> : <DesktopApp />;
}

function DesktopApp() {
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  useEffect(() => {
    // Seed initial master catalog, reconcile auto-build statuses & purge any legacy demo data
    Promise.all([
      catalogRepo.seedCatalogIfEmpty(),
      accountRepo.clearDemoAccount(),
      resonatorsRepo.reconcileAutoBuildStatuses(),
      resonatorsRepo.reconcileLegacySyncedLevels(),
    ])
      .catch((err) => {
        console.error("Failed to initialize database:", err);
      })
      .then(() => preloadCritical((p) => setProgress(p)))
      .catch((err) => {
        console.warn("Artwork preload skipped:", err);
      })
      .finally(() => {
        setReady(true);
        startBackgroundPrefetch();
      });
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-4">
          {/* Site logo with a slow pulse while the database and artwork load. */}
          <img src="/logo.svg" alt="" aria-hidden="true" width={72} height={72} draggable={false} className="h-[72px] w-[72px] animate-pulse" />
          <span className="font-mono text-xs uppercase tracking-wider text-[#929290]">
            Initializing Solaris-3 Database...
          </span>
          {progress.total > 0 && (
            <div className="flex w-56 flex-col items-center gap-1.5">
              <div className="h-px w-full bg-[#383832]">
                <div
                  className="h-px bg-[#ddbf61] transition-[width] duration-200 ease-out"
                  style={{ width: `${Math.min(100, (progress.done / progress.total) * 100)}%` }}
                />
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#4f5551]">
                Loading artwork {Math.min(progress.done, progress.total)} / {progress.total}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <RouterProvider router={router} />
      <Analytics />
    </>
  );
}
