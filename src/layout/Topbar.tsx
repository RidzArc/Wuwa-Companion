import { useLocation } from "react-router-dom";
import {
  Menu,
  Search,
  Cloud,
} from "lucide-react";
import { useUiStore } from "@/stores/ui";
import { Button } from "@/components/ui/Button";
import { KuroSyncModal } from "@/components/domain/KuroSyncModal";
import { prydwenService } from "@/services/prydwenService";
import { useState } from "react";

const ROUTE_TITLES: Record<string, string> = {
  "/": "Account Command Dashboard",
  "/resonators": "Resonator Roster",
  "/echoes": "Echo Inventory & Tuning",
  "/weapons": "Armory & Weapons",
  "/builds": "Resonator Build Presets",
  "/assistant": "AI Analytical Assistant",
  "/banners": "Banner Calendar",
  "/tier-list": "Tier List",
  "/team-tier-list": "Team Tier List",
  "/value-tier-list": "Value Tier List",
  "/guides": "Guides",
};

export function Topbar() {
  const location = useLocation();
  const { setMobileMenuOpen } = useUiStore();
  const pageTitle = ROUTE_TITLES[location.pathname] || "WuWa Companion";
  const [showKuroSyncModal, setShowKuroSyncModal] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-[#2B3946] bg-[#0D1117]/90 px-4 md:px-8 backdrop-blur-md">
      {/* Left: Mobile trigger & Page Title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="lg:hidden p-2 text-[#A1AFBC] hover:text-[#F0F3F6] rounded-[4px] bg-[#151C25] border border-[#2B3946]"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex flex-col">
          <h1 className="text-base md:text-lg font-bold tracking-tight text-[#F0F3F6]">
            {pageTitle}
          </h1>
          <span className="hidden sm:inline-block text-[11px] text-[#A1AFBC]">
            WuWa Companion · Version {prydwenService.getBanners().version} Active
          </span>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5">
        {/* Official Kuro Games Sync Button */}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowKuroSyncModal(true)}
          className="text-xs h-8 gap-1.5 text-[#54D6CF] border-[#54D6CF]/30 bg-[#54D6CF]/10 hover:bg-[#54D6CF]/20 shadow-xs"
          title="Sync In-Game Account from Kuro Games"
        >
          <Cloud className="h-3.5 w-3.5" />
          <span>Sync Kuro</span>
        </Button>

        {/* Global Search Bar (visual shortcut) */}
        <div className="relative hidden md:block w-48 lg:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#687887]" />
          <input
            type="text"
            placeholder="Search characters, echoes..."
            className="w-full rounded-[4px] border border-[#2B3946] bg-[#151C25] pl-8 pr-3 py-1.5 text-xs text-[#F0F3F6] placeholder-[#687887] focus:border-[#54D6CF] focus:outline-none transition-colors"
          />
        </div>


      </div>

      {/* Official Kuro Games Account Sync Modal */}
      <KuroSyncModal
        open={showKuroSyncModal}
        onOpenChange={setShowKuroSyncModal}
      />
    </header>
  );
}
