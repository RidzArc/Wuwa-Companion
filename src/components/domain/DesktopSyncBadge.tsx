import { useState } from "react";
import { Monitor } from "lucide-react";
import { useDesktopSync } from "@/services/useDesktopSync";
import { DesktopSyncModal } from "./DesktopSyncModal";
import { useIsDesktop } from "@/lib/platform";
import { cn } from "@/lib/cn";

interface DesktopSyncBadgeProps {
  collapsed?: boolean;
}

export function DesktopSyncBadge({ collapsed = false }: DesktopSyncBadgeProps) {
  const isDesktop = useIsDesktop();
  const [modalOpen, setModalOpen] = useState(false);
  const sync = useDesktopSync();

  // Only render this badge inside the Desktop application, never in regular web/Vercel
  if (!isDesktop) {
    return null;
  }

  const isConnected = sync.status === "connected";
  const isConnecting = sync.status === "connecting";

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        title={collapsed ? (isConnected ? "Desktop Live Sync: Connected" : "Desktop Live Sync: Standalone") : undefined}
        className={cn(
          "group relative flex w-full items-center gap-3 rounded-[2px] border px-3 py-2 text-xs transition-colors",
          isConnected
            ? "border-emerald-900/60 bg-emerald-950/20 text-[#c1b9ae] hover:bg-emerald-950/40 hover:text-[#fceee3]"
            : "border-[var(--border)] bg-[#20201d] text-[#929290] hover:bg-[#282824] hover:text-[#c1b9ae]",
          collapsed && "justify-center px-0"
        )}
      >
        <div className="relative shrink-0">
          <Monitor className="h-4 w-4" />
          <span
            className={cn(
              "absolute -top-1 -right-1 h-2 w-2 rounded-full ring-2 ring-[#1b1b19]",
              isConnected
                ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
                : isConnecting
                ? "bg-amber-400 animate-pulse"
                : "bg-[#52524e]"
            )}
          />
        </div>

        {!collapsed && (
          <div className="flex flex-1 items-center justify-between overflow-hidden">
            <div className="flex flex-col text-left truncate">
              <span className="truncate font-medium text-[11px] text-[#fceee3]">
                {isConnected ? "Desktop Live Sync" : "Desktop Standalone"}
              </span>
              <span className="text-[9px] text-[#777770]">
                {isConnected ? "Realtime sync active" : "Offline / Web Mode"}
              </span>
            </div>
            <span
              className={cn(
                "rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider",
                isConnected
                  ? "bg-emerald-900/40 text-emerald-400"
                  : isConnecting
                  ? "bg-amber-900/40 text-amber-300"
                  : "bg-[#282824] text-[#777770]"
              )}
            >
              {isConnected ? "Live" : isConnecting ? "Wait" : "Off"}
            </span>
          </div>
        )}
      </button>

      <DesktopSyncModal open={modalOpen} onOpenChange={setModalOpen} />
    </>
  );
}
