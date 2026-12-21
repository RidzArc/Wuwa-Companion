import { useLayoutEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { LazyMotion, MotionConfig, m } from "motion/react";
import { AppSidebar } from "./AppSidebar";
import { FloatingMainBanner } from "@/components/domain/FloatingMainBanner";
import { Toaster } from "@/components/ui/Toaster";
import { useUiStore } from "@/stores/ui";
import { cn } from "@/lib/cn";
import { pageVariants } from "@/lib/motion";

// Loaded on demand so the animation engine does not block the first paint.
const loadMotionFeatures = () => import("@/lib/motionFeatures").then((mod) => mod.default);

export function AppLayout() {
  const { sidebarCollapsed, setMobileMenuOpen, mobileMenuOpen } = useUiStore();
  const { pathname } = useLocation();
  // Only the first path segment counts as "a different page". /resonators/lynae -> /resonators/phoebe is the same
  // page with another character picked, so it must not remount (that showed the loading screen on every pick).
  const pageKey = "/" + pathname.split("/")[1];

  // Every page starts at the top. A page that is opened with a #hash (like /banners#teased-banners)
  // scrolls to its own anchor afterwards, since its effects run after this one.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pageKey]);

  return (
    // reducedMotion="user": people who turn animations off in their OS get none (opacity only, no movement).
    <MotionConfig reducedMotion="user">
    <LazyMotion features={loadMotionFeatures} strict>
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)] flex">
      {/* Sidebar */}
      <AppSidebar />

      {/* Main Content Area */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-all duration-300",
          sidebarCollapsed ? "lg:pl-[72px]" : "lg:pl-[256px]"
        )}
      >
        <main className="flex-1 pb-12">
          {/* Keyed by route: every page change replays the enter animation. */}
          <m.div key={pageKey} variants={pageVariants} initial="hidden" animate="show">
            <Outlet />
          </m.div>
        </main>
      </div>

      <button
        type="button"
        onClick={() => setMobileMenuOpen(true)}
        aria-label="Open navigation menu"
        className={cn(
          "fixed bottom-4 left-4 z-30 flex h-11 w-11 items-center justify-center border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-lg transition-opacity lg:hidden",
          mobileMenuOpen && "pointer-events-none opacity-0"
        )}
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Persistent Floating Main Banner Widget (Prydwen v3.8) */}
      <FloatingMainBanner />

      {/* Toasts (for example: Sola finished her answer while you were on another page) */}
      <Toaster />
    </div>
    </LazyMotion>
    </MotionConfig>
  );
}
