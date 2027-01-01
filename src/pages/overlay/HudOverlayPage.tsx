import { useState, useMemo, useEffect } from "react";
import {
  Sparkles,
  Swords,
  Shield,
  ChevronDown,
  RefreshCw,
  ExternalLink,
  Minus,
  Pin,
  PinOff,
  Search,
  Languages,
} from "lucide-react";
import kuroGuides from "@/data/seed/kuro-resonator-guides.json";
import { conveneLogService, type GachaUrlDetection } from "@/services/conveneLogService";

interface GuideRecord {
  roleGbId: string;
  name: string;
  guideTitle: string;
  recommendedStats?: Array<{ name: string; target: string; icon?: string }>;
  echo?: {
    mainEchoName: string;
    slots: Array<{ cost: number; mainStat: string; secondaryStat: string }>;
    substatPriorityText?: string;
  };
  skills?: {
    priorityOrder: Array<{ name: string; type: string; recommendLevel: number; icon?: string }>;
  };
}

async function getTauriWindow() {
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    return getCurrentWindow();
  } catch {
    return null;
  }
}

export function HudOverlayPage() {
  const guides = kuroGuides as unknown as Record<string, GuideRecord>;
  const characterList = useMemo(() => {
    return Object.values(guides).map((g) => ({
      id: g.roleGbId,
      name: g.name,
      title: g.guideTitle,
    })).sort((a, b) => a.name.localeCompare(b.name));
  }, [guides]);

  // Selected character
  const [selectedId, setSelectedId] = useState<string>(() => characterList[0]?.id || "1102");
  const [searchQuery, setSearchQuery] = useState("");
  const [showPicker, setShowPicker] = useState(false);

  // Gacha quick scan state
  const [isScanningGacha, setIsScanningGacha] = useState(false);
  const [gachaResult, setGachaResult] = useState<GachaUrlDetection | null>(null);

  // Live Translator state
  const [isTranslatorActive, setIsTranslatorActive] = useState(false);

  useEffect(() => {
    // Check initial translator status from desktop app
    if (typeof window !== "undefined" && (window as any).__TAURI__) {
      (window as any).__TAURI__.core.invoke("get_live_translator_status")
        .then((active: boolean) => setIsTranslatorActive(active))
        .catch(() => {});
    }
  }, []);

  const handleToggleTranslator = async () => {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const newState = await invoke<boolean>("toggle_live_translator");
      setIsTranslatorActive(newState);
    } catch (err) {
      console.warn("[HUD] Toggle translator failed:", err);
    }
  };

  // Overlay window state
  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const [opacity, setOpacity] = useState(95);

  const activeGuide = guides[selectedId] || Object.values(guides)[0];

  const filteredCharacters = useMemo(() => {
    if (!searchQuery.trim()) return characterList;
    return characterList.filter((c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [characterList, searchQuery]);

  const handleDragMouseDown = async (e: React.MouseEvent) => {
    // Only primary button and not interactive controls
    if (e.button === 0 && !(e.target as HTMLElement).closest("button, input, select, a")) {
      const win = await getTauriWindow();
      if (win) {
        try {
          await win.startDragging();
        } catch (err) {
          console.warn("[HUD] Drag failed:", err);
        }
      }
    }
  };

  const handleMinimize = async () => {
    const win = await getTauriWindow();
    if (win) {
      try {
        await win.hide();
      } catch (err) {
        console.warn("[HUD] Hide failed:", err);
      }
    }
  };

  const handleTogglePin = async () => {
    const next = !alwaysOnTop;
    setAlwaysOnTop(next);
    const win = await getTauriWindow();
    if (win) {
      try {
        await win.setAlwaysOnTop(next);
      } catch (err) {
        console.warn("[HUD] Set always on top failed:", err);
      }
    }
  };

  const handleQuickGachaScan = async () => {
    setIsScanningGacha(true);
    setGachaResult(null);
    try {
      const res = await conveneLogService.detectGachaUrl();
      setGachaResult(res);
    } catch {
      setGachaResult({
        success: false,
        message: "Gagal menghubungkan ke daemon desktop.",
      });
    } finally {
      setIsScanningGacha(false);
    }
  };

  return (
    <div
      style={{ opacity: opacity / 100 }}
      className="flex h-screen w-screen flex-col select-none overflow-hidden bg-[#121210]/95 backdrop-blur-md text-[#fceee3] border border-[#383832] font-sans text-xs shadow-2xl transition-opacity duration-200"
    >
      {/* HUD Draggable Titlebar */}
      <div
        data-tauri-drag-region
        onMouseDown={handleDragMouseDown}
        className="flex h-10 shrink-0 items-center justify-between border-b border-[#2b2b27] bg-[#181815] px-3 cursor-move"
      >
        <div className="flex items-center gap-2 pointer-events-none">
          <span className="flex h-2 w-2 rounded-full bg-[#f4d259] shadow-[0_0_8px_rgba(244,210,89,0.7)]" />
          <span className="font-mono text-[11px] font-bold tracking-[0.16em] text-[#fceee3]">
            WWCP HUD
          </span>
          <span className="rounded bg-[#282824] px-1 py-0.5 font-mono text-[9px] text-[#929290]">
            OVERLAY
          </span>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          {/* Opacity slider */}
          <input
            type="range"
            min="50"
            max="100"
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            title={`Transparansi: ${opacity}%`}
            className="h-1.5 w-12 accent-[#f4d259] bg-[#282824] cursor-pointer"
          />

          <button
            type="button"
            onClick={handleTogglePin}
            title={alwaysOnTop ? "Pin di atas game (Aktif)" : "Pin dinonaktifkan"}
            className={`p-1 rounded transition-colors ${
              alwaysOnTop ? "text-[#f4d259] bg-[#282824]" : "text-[#777770] hover:text-[#c1b9ae]"
            }`}
          >
            {alwaysOnTop ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleMinimize}
            title="Sembunyikan Overlay (F11)"
            className="p-1 text-[#929290] hover:bg-[#282824] hover:text-[#fceee3] rounded transition-colors"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Character selector button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowPicker(!showPicker)}
            className="flex w-full items-center justify-between rounded border border-[#383832] bg-[#1a1a17] px-3 py-2 text-left hover:border-[#f4d259]/50 transition-colors"
          >
            <div>
              <p className="text-[10px] text-[#777770] uppercase font-mono tracking-wider">Karakter Aktif</p>
              <p className="font-bold text-[#fceee3] text-sm">{activeGuide?.name || "Pilih Resonator"}</p>
            </div>
            <ChevronDown className="h-4 w-4 text-[#777770]" />
          </button>

          {/* Dropdown character list */}
          {showPicker && (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded border border-[#383832] bg-[#161614] p-1.5 shadow-2xl">
              <div className="relative mb-1.5 px-1">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#777770]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari Resonator..."
                  className="h-7 w-full rounded border border-[#2b2b27] bg-[#1d1d1a] pl-7 pr-2 text-xs text-[#fceee3] focus:border-[#f4d259] focus:outline-none"
                />
              </div>
              {filteredCharacters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(c.id);
                    setShowPicker(false);
                    setSearchQuery("");
                  }}
                  className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs transition-colors ${
                    c.id === selectedId
                      ? "bg-[#282824] text-[#f4d259] font-semibold"
                      : "text-[#c1b9ae] hover:bg-[#20201d] hover:text-[#fceee3]"
                  }`}
                >
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Forte Skill Priority */}
        {activeGuide?.skills?.priorityOrder && (
          <div className="rounded border border-[#2b2b27] bg-[#181815] p-2.5">
            <div className="flex items-center gap-1.5 mb-2 font-mono text-[10px] uppercase tracking-wider text-[#f4d259]">
              <Swords className="h-3 w-3" />
              <span>Prioritas Forte Level</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {activeGuide.skills.priorityOrder.map((skill, idx) => (
                <div
                  key={skill.name}
                  className="flex items-center gap-1 rounded bg-[#22221f] border border-[#33332d] px-2 py-1 text-[10px]"
                >
                  <span className="font-mono text-[#f4d259] font-bold">{idx + 1}.</span>
                  <span className="text-[#fceee3]">{skill.type}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recommended Echo Stats */}
        {activeGuide?.echo && (
          <div className="rounded border border-[#2b2b27] bg-[#181815] p-2.5">
            <div className="flex items-center gap-1.5 mb-2 font-mono text-[10px] uppercase tracking-wider text-emerald-400">
              <Shield className="h-3 w-3" />
              <span>Rekomendasi Main Stat Echo</span>
            </div>

            {/* 4 / 3 / 3 / 1 / 1 slot breakdown */}
            <div className="grid grid-cols-5 gap-1 text-center font-mono text-[10px]">
              {activeGuide.echo.slots.map((s, idx) => (
                <div key={idx} className="rounded bg-[#20201d] border border-[#2e2e29] p-1">
                  <span className="block text-[9px] text-[#777770] font-bold">Cost {s.cost}</span>
                  <span className="block truncate font-semibold text-[#fceee3] text-[9px] mt-0.5" title={s.mainStat}>
                    {s.mainStat.replace("Glacio DMG Bonus", "Glacio").replace("Fusion DMG Bonus", "Fusion").replace("Electro DMG Bonus", "Electro").replace("Havoc DMG Bonus", "Havoc").replace("Aero DMG Bonus", "Aero").replace("Spectro DMG Bonus", "Spectro")}
                  </span>
                </div>
              ))}
            </div>

            {/* Substat Priority */}
            {activeGuide.echo.substatPriorityText && (
              <div className="mt-2 text-[10px] text-[#929290] border-t border-[#282824] pt-1.5">
                <span className="text-[#777770] uppercase font-mono text-[9px] block">Prioritas Substat:</span>
                <p className="leading-relaxed mt-0.5 text-[#c1b9ae]">{activeGuide.echo.substatPriorityText}</p>
              </div>
            )}
          </div>
        )}

        {/* Live Quest Dialogue Translator Toggle */}
        <div className="rounded border border-[#2b2b27] bg-[#181815] p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#f4d259]">
              <Languages className="h-3 w-3" />
              <span>Live Quest Translator</span>
            </div>
            <button
              type="button"
              onClick={handleToggleTranslator}
              className={`rounded px-2 py-0.5 font-mono text-[9px] font-bold uppercase transition-colors ${
                isTranslatorActive
                  ? "bg-emerald-500 text-black shadow-[0_0_8px_rgba(16,185,129,0.5)]"
                  : "bg-[#282824] text-[#929290] hover:text-[#fceee3]"
              }`}
            >
              {isTranslatorActive ? "ACTIVE (ON)" : "OFF (F10)"}
            </button>
          </div>
          <p className="text-[10px] text-[#777770] leading-relaxed">
            Auto-translates on-screen quest dialogues to Indonesian subtitle box. Toggle via button or press <strong className="text-[#fceee3]">F10</strong>.
          </p>
        </div>

        {/* Quick Convene / Gacha Trigger */}
        <div className="rounded border border-[#2b2b27] bg-[#181815] p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-sky-400">
              <Sparkles className="h-3 w-3" />
              <span>Convene History Quick Link</span>
            </div>
            <button
              type="button"
              disabled={isScanningGacha}
              onClick={handleQuickGachaScan}
              className="flex items-center gap-1 text-[10px] text-[#f4d259] hover:underline"
            >
              <RefreshCw className={`h-2.5 w-2.5 ${isScanningGacha ? "animate-spin" : ""}`} />
              Scan
            </button>
          </div>

          {gachaResult?.success ? (
            <div className="rounded bg-emerald-950/30 border border-emerald-800/40 p-2 text-[10px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-emerald-400 font-medium">UID: {gachaResult.player_id}</span>
                <a
                  href={gachaResult.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-0.5 text-[#f4d259] hover:underline"
                >
                  Buka Web <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            </div>
          ) : (
            <p className="text-[10px] text-[#777770]">
              Klik tombol Scan untuk memeriksa URL riwayat gacha dari log game aktif.
            </p>
          )}
        </div>
      </div>

      {/* Footer bar */}
      <div className="flex items-center justify-between border-t border-[#2b2b27] bg-[#181815] px-3 py-1.5 text-[9px] text-[#777770] font-mono">
        <span>F10: Translator • F11: HUD • F12: Main</span>
        <span className="text-emerald-400">Ready</span>
      </div>
    </div>
  );
}
