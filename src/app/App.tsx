import { useEffect, useState } from "react";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { accountRepo } from "@/data/repositories/accountRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";

export function App() {
  const [ready, setReady] = useState(false);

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
      .finally(() => {
        setReady(true);
      });
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#0D1117] flex items-center justify-center text-[#54D6CF]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#54D6CF] border-t-transparent" />
          <span className="text-xs font-mono uppercase tracking-wider text-[#A1AFBC]">
            Initializing Solaris-3 Database...
          </span>
        </div>
      </div>
    );
  }

  return <RouterProvider router={router} />;
}
