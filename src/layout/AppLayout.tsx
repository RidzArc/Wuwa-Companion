import { Outlet } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { Topbar } from "./Topbar";
import { FloatingMainBanner } from "@/components/domain/FloatingMainBanner";
import { useUiStore } from "@/stores/ui";
import { cn } from "@/lib/cn";

export function AppLayout() {
  const { sidebarCollapsed } = useUiStore();

  return (
    <div className="min-h-screen bg-[#0D1117] text-[#F0F3F6] flex">
      {/* Sidebar */}
      <AppSidebar />

      {/* Main Content Area */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-all duration-300",
          sidebarCollapsed ? "lg:pl-[72px]" : "lg:pl-[256px]"
        )}
      >
        <Topbar />
        <main className="flex-1 pb-12">
          <Outlet />
        </main>
      </div>

      {/* Persistent Floating Main Banner Widget (Prydwen v3.8) */}
      <FloatingMainBanner />
    </div>
  );
}
