import { useState, useEffect, useMemo, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { prydwenService } from "@/services/prydwenService";

export interface PhaseCountdownWidgetProps {
  versionPhase?: string;
  phaseTitle?: string;
  endDateIso?: string;
  className?: string;
}

type TimezoneOption = {
  id: string;
  label: string;
  shortLabel: string;
  timeZone?: string;
};

const TIMEZONE_OPTIONS: TimezoneOption[] = [
  { id: "auto", label: "Auto - Local display", shortLabel: "Auto - local di..." },
  { id: "sea", label: "Asia / SEA (UTC+8)", shortLabel: "Asia (UTC+8)", timeZone: "Asia/Singapore" },
  { id: "wib", label: "Indonesia (WIB / UTC+7)", shortLabel: "WIB (UTC+7)", timeZone: "Asia/Jakarta" },
  { id: "america", label: "America (UTC-5)", shortLabel: "America (UTC-5)", timeZone: "America/New_York" },
  { id: "europe", label: "Europe (UTC+1)", shortLabel: "Europe (UTC+1)", timeZone: "Europe/Berlin" },
];

export function PhaseCountdownWidget({
  versionPhase,
  phaseTitle,
  endDateIso,
  className,
}: PhaseCountdownWidgetProps) {
  const [selectedTz, setSelectedTz] = useState<string>("auto");
  const [tzMenuOpen, setTzMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Dynamic active phase resolution
  const activePhaseInfo = useMemo(() => prydwenService.getActivePhaseData(), []);
  const currentPhase = activePhaseInfo.currentPhase;
  const isPhaseEnded = activePhaseInfo.currentStatus === "ended";

  const effectiveVersionPhase = versionPhase || `${currentPhase.version} ${currentPhase.phase}`;
  const effectivePhaseTitle =
    phaseTitle ||
    (isPhaseEnded
      ? `${currentPhase.phase.toUpperCase()} ENDED`
      : `${currentPhase.phase.toUpperCase()} ENDS IN`);

  const effectiveEndDateIso = useMemo(() => {
    if (endDateIso) return endDateIso;
    const region = prydwenService.detectUserRegion();
    return currentPhase.regions?.[region]?.endDateIso || currentPhase.regions?.asia?.endDateIso || "";
  }, [endDateIso, currentPhase]);

  // Target timestamp
  const targetDate = useMemo(() => new Date(effectiveEndDateIso), [effectiveEndDateIso]);

  // Live countdown state
  const [timeLeft, setTimeLeft] = useState<{
    hours: string;
    minutes: string;
    seconds: string;
    isExpired: boolean;
  }>({
    hours: "00",
    minutes: "00",
    seconds: "00",
    isExpired: false,
  });

  useEffect(() => {
    function updateCountdown() {
      const now = Date.now();
      const diffMs = targetDate.getTime() - now;

      if (diffMs <= 0) {
        setTimeLeft({ hours: "00", minutes: "00", seconds: "00", isExpired: true });
        return;
      }

      const totalSec = Math.floor(diffMs / 1000);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;

      setTimeLeft({
        hours: h.toString().padStart(2, "0"),
        minutes: m.toString().padStart(2, "0"),
        seconds: s.toString().padStart(2, "0"),
        isExpired: false,
      });
    }

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  // Formatted end date string based on selected timezone
  const formattedEndDate = useMemo(() => {
    try {
      const currentOpt = TIMEZONE_OPTIONS.find((t) => t.id === selectedTz);
      const options: Intl.DateTimeFormatOptions = {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZoneName: "short",
      };

      if (currentOpt?.timeZone) {
        options.timeZone = currentOpt.timeZone;
      }

      // Format using current system locale
      return new Intl.DateTimeFormat(undefined, options).format(targetDate);
    } catch {
      return `${currentPhase.endDate} (Server Time)`;
    }
  }, [targetDate, selectedTz, currentPhase.endDate]);

  const activeTzOption = TIMEZONE_OPTIONS.find((t) => t.id === selectedTz) || TIMEZONE_OPTIONS[0];

  return (
    <div
      className={cn(
        "relative rounded-[10px] border border-[#2B3946] bg-[#0E131A] p-2.5 sm:p-3 shadow-lg flex items-center gap-3 transition-all select-none",
        className
      )}
    >
      {/* Glow dot indicator */}
      <span className="relative flex h-2.5 w-2.5 shrink-0 ml-0.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#54D6CF] opacity-75" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#54D6CF]" />
      </span>

      {/* Main Countdown & Info */}
      <div className="flex flex-col min-w-0">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#D6B66D] font-mono leading-none">
          {effectivePhaseTitle}
        </span>

        <div className="flex items-baseline gap-1.5 my-0.5">
          <span className="text-sm sm:text-base font-extrabold text-[#F0F3F6] font-mono tracking-tight whitespace-nowrap">
            {effectiveVersionPhase} · {timeLeft.hours}:{timeLeft.minutes}:{timeLeft.seconds}
          </span>
        </div>

        <span className="text-[10px] text-[#8C9BA8] font-mono truncate">
          Ends {formattedEndDate}
        </span>
      </div>

      {/* Right Controls (Timezone Selector) */}
      <div className="flex items-center gap-1.5 ml-auto shrink-0">
        {/* Timezone Selector Button */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setTzMenuOpen(!tzMenuOpen)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] border border-[#D6B66D]/80 bg-[#151C25] hover:bg-[#1C2632] text-[#F0F3F6] text-[11px] font-semibold transition-colors cursor-pointer shadow-sm"
          >
            <span className="truncate max-w-[90px] sm:max-w-[110px]">
              {activeTzOption.shortLabel}
            </span>
            <ChevronDown className="h-3 w-3 text-[#D6B66D] shrink-0" />
          </button>

          {/* Timezone Dropdown Menu */}
          {tzMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setTzMenuOpen(false)}
              />
              <div className="absolute right-0 top-full mt-1.5 z-50 min-w-[170px] rounded-[6px] border border-[#2B3946] bg-[#0D1117] shadow-2xl py-1">
                {TIMEZONE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSelectedTz(opt.id);
                      setTzMenuOpen(false);
                    }}
                    className={cn(
                      "w-full text-left px-3 py-1.5 text-xs cursor-pointer transition-colors flex items-center justify-between",
                      selectedTz === opt.id
                        ? "bg-[#1C2632] text-[#54D6CF] font-bold"
                        : "text-[#A1AFBC] hover:bg-[#151C25] hover:text-[#F0F3F6]"
                    )}
                  >
                    <span>{opt.label}</span>
                    {selectedTz === opt.id && (
                      <span className="text-[#54D6CF] text-[10px]">✓</span>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
