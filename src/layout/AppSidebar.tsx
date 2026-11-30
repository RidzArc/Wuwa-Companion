import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Bot,
  ChevronLeft,
  ChevronRight,
  X,
  Trophy,
  Swords,
  Sparkles,
  Flame,
  BookOpen,
} from "lucide-react";
import { useUiStore } from "@/stores/ui";
import { cn } from "@/lib/cn";

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAVIGATION_GROUPS: NavGroup[] = [
  {
    title: "OVERVIEW",
    items: [
      {
        label: "Dashboard",
        path: "/",
        icon: <LayoutDashboard className="h-4 w-4" />,
      },
    ],
  },
  {
    title: "ACCOUNT",
    items: [
      {
        label: "Resonators",
        path: "/resonators",
        icon: <Users className="h-4 w-4" />,
      },
    ],
  },
  {
    title: "TIER LISTS",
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
    title: "GUIDES & BANNERS",
    items: [
      {
        label: "Banners",
        path: "/banners",
        icon: <Flame className="h-4 w-4" />,
      },
      {
        label: "Guides",
        path: "/guides",
        icon: <BookOpen className="h-4 w-4" />,
      },
    ],
  },
  {
    title: "STRATEGY",
    items: [
      {
        label: "AI Assistant",
        path: "/assistant",
        icon: <Bot className="h-4 w-4" />,
        badge: "AI",
      },
    ],
  },
];

export function AppSidebar() {
  const { sidebarCollapsed, toggleSidebar, mobileMenuOpen, setMobileMenuOpen } = useUiStore();

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={cn(
          "fixed top-0 bottom-0 left-0 z-50 flex flex-col border-r border-[#2B3946] bg-[#151C25] transition-all duration-300 select-none",
          sidebarCollapsed ? "w-[72px]" : "w-[256px]",
          // Mobile responsive: slide in from left if mobileMenuOpen
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-[#2B3946]/70">
          <NavLink
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 overflow-hidden"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-[#1C2632] border border-[#54D6CF]/40 text-[#54D6CF] shadow-xs">
              <span className="font-bold text-sm tracking-wider">W✦C</span>
            </div>
            {!sidebarCollapsed && (
              <div className="flex flex-col truncate">
                <span className="text-sm font-bold tracking-tight text-[#F0F3F6]">
                  WuWa Companion
                </span>
                <span className="text-[10px] font-mono text-[#54D6CF] uppercase tracking-wider">
                  Tactical Command
                </span>
              </div>
            )}
          </NavLink>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-[#A1AFBC] hover:text-[#F0F3F6] p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {NAVIGATION_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-3 pb-1 text-[10px] font-bold tracking-wider text-[#687887] uppercase">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/"}
                  onClick={() => setMobileMenuOpen(false)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-[4px] px-3 py-2 text-xs font-medium transition-all duration-150",
                      isActive
                        ? "bg-[#1C2632] text-[#54D6CF] border border-[#54D6CF]/30 shadow-xs font-semibold"
                        : "text-[#A1AFBC] hover:bg-[#1C2632]/60 hover:text-[#F0F3F6]",
                      sidebarCollapsed && "justify-center px-0 h-10 w-10 mx-auto"
                    )
                  }
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!sidebarCollapsed && (
                    <span className="truncate flex-1">{item.label}</span>
                  )}
                  {!sidebarCollapsed && item.badge && (
                    <span className="rounded-[2px] bg-[#54D6CF]/15 px-1.5 py-0.2 text-[9px] font-bold text-[#54D6CF] border border-[#54D6CF]/30">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </div>

        {/* Footer Collapse Toggle (Desktop only) */}
        <div className="hidden lg:flex p-3 border-t border-[#2B3946]/70">
          <button
            type="button"
            onClick={toggleSidebar}
            className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#1C2632] py-2 text-xs text-[#A1AFBC] hover:bg-[#263543] hover:text-[#F0F3F6] border border-[#2B3946] transition-colors"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
