import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Bot,
  ChevronLeft,
  X,
  Trophy,
  Swords,
  Sparkles,
  Flame,
  Camera,
  Dices,
  Info,
  Loader2,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useUiStore } from "@/stores/ui";
import { useChatStore } from "@/stores/assistantChat";
import { SidebarBanner } from "@/components/domain/SidebarBanner";
import { cn } from "@/lib/cn";
import { TRANSITION, slideIn, stagger } from "@/lib/motion";
import { DesktopSyncBadge } from "@/components/domain/DesktopSyncBadge";
import { useIsDesktop } from "@/lib/platform";

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  badge?: string;
  desktopOnly?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAVIGATION_GROUPS: NavGroup[] = [
  {
    title: "ARCHIVE",
    items: [
      {
        label: "Dashboard",
        path: "/",
        icon: <LayoutDashboard className="h-4 w-4" />,
      },
      {
        label: "Resonators",
        path: "/resonators",
        icon: <Users className="h-4 w-4" />,
      },
      {
        label: "Banners",
        path: "/banners",
        icon: <Flame className="h-4 w-4" />,
      },
    ],
  },
  {
    title: "RANKINGS",
    items: [
      {
        label: "Tier List",
        path: "/tier-list",
        icon: <Trophy className="h-4 w-4" />,
      },
      {
        label: "Team Tier List",
        path: "/team-tier-list",
        icon: <Swords className="h-4 w-4" />,
      },
      {
        label: "Value Tier List",
        path: "/value-tier-list",
        icon: <Sparkles className="h-4 w-4" />,
      },
    ],
  },
  {
    title: "TOOLS",
    items: [
      {
        label: "Sola AI",
        path: "/assistant",
        icon: <Bot className="h-4 w-4" />,
        badge: "AI",
      },
      {
        label: "Captures",
        path: "/screenshots",
        icon: <Camera className="h-4 w-4" />,
        badge: "APP",
        desktopOnly: true,
      },
      {
        label: "Convene Tracker",
        path: "/convene-tracker",
        icon: <Dices className="h-4 w-4" />,
        badge: "APP",
        desktopOnly: true,
      },
    ],
  },
];

const ABOUT_ITEM: NavItem = {
  label: "About",
  path: "/about",
  icon: <Info className="h-4 w-4" />,
};

/** Running 01, 02, ... index across the main groups, shown as a small mono marker on each row. */
const ITEM_INDEX = new Map(
  NAVIGATION_GROUPS.flatMap((g) => g.items).map((item, i) => [item.path, String(i + 1).padStart(2, "0")])
);

function SidebarLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  onNavigate: () => void;
}) {
  const index = ITEM_INDEX.get(item.path);
  // Sola AI row only: true while a reply is being worked on (visible from every page).
  const generating = useChatStore((s) => item.path === "/assistant" && s.loading);
  return (
    <NavLink
      to={item.path}
      end={item.path === "/"}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          // Same height and same icon position in both modes (px-4 = icon at x16 of a 48px or 232px row), so
          // collapsing only fades the text: nothing jumps while the sidebar changes width.
          "group relative flex h-10 items-center gap-3 overflow-hidden rounded-[2px] px-4 text-[13px] font-medium transition-colors duration-150",
          isActive
            ? "bg-[#29271f] text-[#ddbf61]"
            : "text-[#aaa69e] hover:bg-[var(--surface-elevated)] hover:text-[#fceee3]"
        )
      }
    >
      {({ isActive }) => (
        <>
          {/* Active marker: the background fades (transition-colors above) and the gold bar grows from the
              middle. Pure CSS, so it stays smooth even while React is busy rendering the next page. */}
          <span
            aria-hidden="true"
            className={cn(
              "absolute bottom-1.5 left-0 top-1.5 w-[2px] origin-center bg-[#ddbf61] transition-transform duration-200 ease-out",
              isActive ? "scale-y-100" : "scale-y-0"
            )}
          />
          <span className="relative shrink-0 transition-transform duration-150 group-hover:translate-x-0.5">
            {/* Spinner instead of the icon while Sola is busy; works in the collapsed sidebar too. */}
            {generating ? <Loader2 className="h-4 w-4 animate-spin text-[#ddbf61]" /> : item.icon}
          </span>
          <span
            className={cn(
              "relative flex-1 truncate whitespace-nowrap transition-opacity duration-200",
              collapsed && "opacity-0"
            )}
          >
            {item.label}
          </span>
          {/* Thin pulsing bar along the bottom of the row while Sola is busy */}
          {generating && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] animate-pulse bg-[#ddbf61]"
            />
          )}
          {item.badge && (
            <span
              className={cn(
                "relative shrink-0 rounded-[2px] bg-[#ddbf61]/15 px-1.5 py-0.2 text-[9px] font-bold text-[#ddbf61] border border-[#ddbf61]/30 transition-opacity duration-200",
                collapsed && "opacity-0"
              )}
            >
              {generating ? "Working" : item.badge}
            </span>
          )}
          {index && (
            <span
              className={cn(
                "relative w-4 shrink-0 text-right font-mono text-[9px] tabular-nums transition-[color,opacity] duration-200",
                collapsed && "opacity-0",
                isActive ? "text-[#ddbf61]/60" : "text-[#4f5551] group-hover:text-[#929290]"
              )}
            >
              {index}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

export function AppSidebar() {
  const isDesktop = useIsDesktop();
  const { sidebarCollapsed, toggleSidebar, mobileMenuOpen, setMobileMenuOpen } = useUiStore();
  // Closing the banner card lasts until the page is reloaded. It is kept in memory on purpose (no storage),
  // so a refresh always shows it again. It lives here, not in the card, so collapsing the sidebar does not reset it.
  const [bannerClosed, setBannerClosed] = useState(false);

  return (
    <>
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <m.div
            key="sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={TRANSITION.base}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar Container */}
      <aside
        className={cn(
          "fixed top-0 bottom-0 left-0 z-50 flex flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-all duration-300 select-none",
          sidebarCollapsed ? "w-[72px]" : "w-[256px]",
          // Mobile responsive: slide in from left if mobileMenuOpen
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-[var(--border)]/70">
          <NavLink
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 overflow-hidden"
          >
            {/* Site logo (public/logo.svg). Fixed 36px so the collapsed sidebar keeps it in the same spot. */}
            <img src="/logo.svg" alt="WWCP" width={36} height={36} draggable={false} className="h-9 w-9 shrink-0" />
            <div
              className={cn(
                "flex flex-col truncate whitespace-nowrap transition-opacity duration-200",
                sidebarCollapsed && "opacity-0"
              )}
            >
              <span className="text-sm font-bold tracking-[0.14em] text-[#fceee3]">
                WWCP
              </span>
              <span className="text-[9px] font-medium text-[#929290] uppercase tracking-[0.18em]">
                Solaris Archive
              </span>
            </div>
          </NavLink>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-[#929290] hover:text-[#fceee3] p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <m.div
          variants={stagger(0.035, 0.1)}
          initial="hidden"
          animate="show"
          className="flex flex-1 flex-col overflow-y-auto px-3 py-5 space-y-7"
        >
          {NAVIGATION_GROUPS.map((group, groupIndex) => (
            <div key={group.title} className="space-y-1">
              {/* The heading keeps its height when collapsed (the title fades out, a thin divider fades in),
                  so every icon stays exactly where it was. */}
              <div className="relative h-[22px] overflow-hidden px-4 pb-2">
                <span
                  className={cn(
                    "block whitespace-nowrap text-[9px] font-medium uppercase leading-[14px] tracking-[0.18em] text-[#777770] transition-opacity duration-200",
                    sidebarCollapsed && "opacity-0"
                  )}
                >
                  {group.title}
                </span>
                {groupIndex > 0 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-x-4 top-[6px] h-px bg-[var(--border)] transition-opacity duration-200",
                      sidebarCollapsed ? "opacity-100" : "opacity-0"
                    )}
                  />
                )}
              </div>
              {group.items
                .filter((item) => !item.desktopOnly || isDesktop)
                .map((item) => (
                  <m.div key={item.path} variants={slideIn}>
                    <SidebarLink
                      item={item}
                      collapsed={sidebarCollapsed}
                      onNavigate={() => setMobileMenuOpen(false)}
                    />
                  </m.div>
                ))}
            </div>
          ))}

          {/* Current banner: pinned to the bottom of the menu when there is room, scrolls with it when there is not. */}
          {!sidebarCollapsed && !bannerClosed && <SidebarBanner onClose={() => setBannerClosed(true)} />}
        </m.div>

        {/* Sync Status & About, pinned above the collapse toggle */}
        <div className={cn("border-t border-[var(--border)]/70 px-3 py-3", isDesktop && "space-y-2")}>
          {isDesktop && <DesktopSyncBadge collapsed={sidebarCollapsed} />}
          <SidebarLink item={ABOUT_ITEM} collapsed={sidebarCollapsed} onNavigate={() => setMobileMenuOpen(false)} />
        </div>

        {/* Footer Collapse Toggle (Desktop only) */}
        <div className="hidden lg:flex p-3 border-t border-[var(--border)]/70">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : undefined}
            className="flex h-10 w-full items-center gap-2 overflow-hidden rounded-[2px] border border-[var(--border)] bg-[#242421] px-[15px] text-xs text-[#929290] transition-colors hover:bg-[#30302b] hover:text-[#fceee3]"
          >
            {/* One chevron that turns around, and a label that only fades: nothing is swapped or re-wrapped
                while the sidebar changes width. */}
            <ChevronLeft
              className={cn("h-4 w-4 shrink-0 transition-transform duration-300", sidebarCollapsed && "rotate-180")}
            />
            <span
              className={cn(
                "whitespace-nowrap transition-opacity duration-200",
                sidebarCollapsed && "opacity-0"
              )}
            >
              Collapse Sidebar
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
