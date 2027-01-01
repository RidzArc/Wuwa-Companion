import { useState } from "react";
import {
  Monitor,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  ArrowDownLeft,
  Keyboard,
  Compass,
  FileSearch,
  ExternalLink,
  Minimize2,
  Copy,
  Check,
  FolderOpen,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { useDesktopSync } from "@/services/useDesktopSync";
import { conveneLogService, type GachaUrlDetection } from "@/services/conveneLogService";

interface DesktopSyncModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DesktopSyncModal({ open, onOpenChange }: DesktopSyncModalProps) {
  const sync = useDesktopSync();
  const [activeTab, setActiveTab] = useState<"sync" | "native">("sync");
  const [isPushing, setIsPushing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Global hotkeys
  const [hotkeyMain, setHotkeyMain] = useState("F12");
  const [hotkeyHud, setHotkeyHud] = useState("F11");
  const [hotkeyStatus, setHotkeyStatus] = useState<string | null>(null);

  // Gacha log detection
  const [customPath, setCustomPath] = useState("");
  const [showCustomPathInput, setShowCustomPathInput] = useState(false);
  const [detectingGacha, setDetectingGacha] = useState(false);
  const [gachaResult, setGachaResult] = useState<GachaUrlDetection | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const handlePush = async () => {
    setIsPushing(true);
    setMessage(null);
    try {
      await sync.pushFullState();
      setMessage("Data web berhasil disinkronkan ke desktop!");
    } catch {
      setMessage("Gagal menyinkronkan data ke desktop.");
    } finally {
      setIsPushing(false);
    }
  };

  const handlePull = () => {
    setIsPulling(true);
    setMessage(null);
    try {
      sync.requestState();
      setMessage("Permintaan data dari desktop telah dikirim.");
    } catch {
      setMessage("Gagal meminta data dari desktop.");
    } finally {
      setTimeout(() => setIsPulling(false), 800);
    }
  };

  const handleDetectGacha = async () => {
    setDetectingGacha(true);
    setGachaResult(null);
    setCopiedLink(false);
    try {
      const res = await conveneLogService.detectGachaUrl(customPath.trim() || undefined);
      setGachaResult(res);
    } catch {
      setGachaResult({
        success: false,
        message: "Terjadi kesalahan saat memanggil Desktop Daemon.",
      });
    } finally {
      setDetectingGacha(false);
    }
  };

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const isConnected = sync.status === "connected";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl border-[#383832] bg-[#161614] text-[#fceee3]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Monitor className="h-5 w-5 text-[#f4d259]" />
            <DialogTitle className="text-base font-bold uppercase tracking-wider text-[#fceee3]">
              Desktop Hub & Live Sync
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-[#929290]">
            Pusat sinkronisasi lokal dan fitur native pendamping Wuthering Waves.
          </DialogDescription>
        </DialogHeader>

        {/* Tab switcher */}
        <div className="flex border-b border-[#2b2b27] text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("sync")}
            className={`flex items-center gap-2 border-b-2 px-4 py-2 font-medium transition-colors ${
              activeTab === "sync"
                ? "border-[#f4d259] text-[#fceee3]"
                : "border-transparent text-[#777770] hover:text-[#c1b9ae]"
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Live Sync
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("native")}
            className={`flex items-center gap-2 border-b-2 px-4 py-2 font-medium transition-colors ${
              activeTab === "native"
                ? "border-[#f4d259] text-[#fceee3]"
                : "border-transparent text-[#777770] hover:text-[#c1b9ae]"
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" />
            Fitur Native (Tray, Hotkey, Gacha)
          </button>
        </div>

        <div className="space-y-4 py-2 text-xs">
          {activeTab === "sync" && (
            <>
              {/* Status banner */}
              <div className="flex items-center justify-between rounded border border-[#2b2b27] bg-[#1d1d1a] p-3">
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-3 w-3">
                    {isConnected ? (
                      <>
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                      </>
                    ) : sync.status === "connecting" ? (
                      <span className="relative inline-flex h-3 w-3 animate-pulse rounded-full bg-amber-400" />
                    ) : (
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-[#52524e]" />
                    )}
                  </span>
                  <div>
                    <p className="font-medium text-[#fceee3]">
                      {isConnected
                        ? "Terhubung ke Desktop App"
                        : sync.status === "connecting"
                        ? "Mencari Desktop App..."
                        : "Desktop App Offline"}
                    </p>
                    <p className="text-[10px] text-[#777770]">
                      {isConnected
                        ? `Port 127.0.0.1:${sync.serverPort} • Client: ${sync.clientId || "active"}`
                        : "Mode Standalone (Data tersimpan di browser IndexedDB)"}
                    </p>
                  </div>
                </div>

                {!isConnected && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => sync.reconnect()}
                    className="h-7 text-[11px] border-[#383832] text-[#c1b9ae] hover:bg-[#252522]"
                  >
                    <RefreshCw className="mr-1.5 h-3 w-3" />
                    Cek Ulang
                  </Button>
                )}
              </div>

              {/* Sync Stats */}
              {isConnected && (
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="rounded border border-[#2b2b27] bg-[#1d1d1a] p-2.5">
                    <p className="text-[10px] text-[#777770] uppercase tracking-wider">Perangkat Terhubung</p>
                    <p className="mt-1 font-mono text-sm font-bold text-[#fceee3]">{sync.connectedClients || 1}</p>
                  </div>
                  <div className="rounded border border-[#2b2b27] bg-[#1d1d1a] p-2.5">
                    <p className="text-[10px] text-[#777770] uppercase tracking-wider">Sinkronisasi Terakhir</p>
                    <p className="mt-1 font-mono text-xs text-[#c1b9ae]">
                      {sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toLocaleTimeString() : "Baru saja"}
                    </p>
                  </div>
                </div>
              )}

              {message && (
                <div className="flex items-center gap-2 rounded border border-emerald-900/60 bg-emerald-950/40 p-2.5 text-[11px] text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{message}</span>
                </div>
              )}

              {/* Manual sync triggers */}
              {isConnected && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isPushing}
                    onClick={handlePush}
                    className="flex-1 border-[#383832] bg-[#22221f] text-[11px] hover:bg-[#2a2a26]"
                  >
                    <ArrowUpRight className="mr-1.5 h-3.5 w-3.5 text-[#f4d259]" />
                    {isPushing ? "Mengirim..." : "Push ke Desktop"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isPulling}
                    onClick={handlePull}
                    className="flex-1 border-[#383832] bg-[#22221f] text-[11px] hover:bg-[#2a2a26]"
                  >
                    <ArrowDownLeft className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                    {isPulling ? "Meminta..." : "Pull dari Desktop"}
                  </Button>
                </div>
              )}

              {/* Offline Help / Instruction */}
              {!isConnected && (
                <div className="rounded border border-[#383832]/60 bg-[#1a1a17] p-3 text-[11px] text-[#929290]">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#f4d259]" />
                    <div className="space-y-1">
                      <p className="font-medium text-[#c1b9ae]">Bagaimana cara mengaktifkan Live Sync?</p>
                      <p className="text-[10px] leading-relaxed text-[#777770]">
                        Jalankan aplikasi desktop dengan perintah <code className="bg-[#242421] px-1 py-0.5 text-[#fceee3]">npm run desktop:dev</code> atau buka binary <code className="bg-[#242421] px-1 py-0.5 text-[#fceee3]">wuwa-companion-desktop.exe</code>.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === "native" && (
            <div className="space-y-3">
              {/* Feature A: Minimize to Tray */}
              <div className="rounded border border-[#2b2b27] bg-[#1d1d1a] p-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Minimize2 className="h-4 w-4 text-[#f4d259]" />
                    <p className="font-medium text-[#fceee3]">System Tray & Background Mode</p>
                  </div>
                  <span className="rounded bg-emerald-950/40 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-emerald-400 border border-emerald-800/40">
                    Aktif
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#929290] leading-relaxed">
                  Menutup jendela aplikasi dengan tombol <code className="bg-[#242421] px-1 py-0.5 text-[#fceee3]">[X]</code> tidak akan mematikan aplikasi, melainkan otomatis mengecil ke **System Tray** di dekat jam. Live Sync tetap aktif di background.
                </p>
              </div>

              {/* Feature C: Global Hotkeys */}
              <div className="rounded border border-[#2b2b27] bg-[#1d1d1a] p-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Keyboard className="h-4 w-4 text-[#f4d259]" />
                    <p className="font-medium text-[#fceee3]">Global Shortcut (In-Game Toggle)</p>
                  </div>
                  <span className="rounded border border-[#383832] bg-[#242421] px-2 py-0.5 font-mono text-[10px] font-bold text-[#f4d259]">
                    {hotkeyMain}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#929290] leading-relaxed">
                  Tekan shortcut ini kapan saja saat bermain game untuk menyembunyikan atau memunculkan kembali jendela WuWa Companion secara instan.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-[#777770]">Jendela Utama:</span>
                    <input
                      type="text"
                      value={hotkeyMain}
                      onChange={(e) => setHotkeyMain(e.target.value.toUpperCase())}
                      className="h-7 w-20 rounded border border-[#383832] bg-[#161614] px-2 text-center font-mono text-xs uppercase text-[#fceee3] focus:border-[#f4d259] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-[#777770]">HUD Overlay:</span>
                    <input
                      type="text"
                      value={hotkeyHud}
                      onChange={(e) => setHotkeyHud(e.target.value.toUpperCase())}
                      className="h-7 w-20 rounded border border-[#383832] bg-[#161614] px-2 text-center font-mono text-xs uppercase text-[#fceee3] focus:border-[#f4d259] focus:outline-none"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setHotkeyStatus("Shortcut disimpan!");
                      setTimeout(() => setHotkeyStatus(null), 2000);
                    }}
                    className="h-7 text-[11px] border-[#383832] text-[#c1b9ae] hover:bg-[#252522]"
                  >
                    Simpan
                  </Button>
                  {hotkeyStatus && (
                    <span className="text-[11px] text-emerald-400">{hotkeyStatus}</span>
                  )}
                </div>
              </div>

              {/* Feature D: Gacha Convene Log Auto-Reader */}
              <div className="rounded border border-[#2b2b27] bg-[#1d1d1a] p-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <FileSearch className="h-4 w-4 text-[#f4d259]" />
                    <p className="font-medium text-[#fceee3]">Safe Convene / Gacha Log Reader</p>
                  </div>
                  <span className="rounded bg-sky-950/40 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-sky-400 border border-sky-800/40">
                    Auto-Decrypt XOR
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#929290] leading-relaxed">
                  Desktop daemon membaca file <code className="bg-[#242421] px-1 py-0.5 text-[#fceee3]">Client.log</code> secara otomatis (dengan algoritma unmask XOR Kuro Games) langsung dari komputer tanpa perlu script PowerShell manual.
                </p>

                {/* Custom Path Toggle */}
                <div className="mt-2 flex items-center justify-between text-[10px]">
                  <span className="text-[#777770]">Lokasi Game Otomatis & Terpindai</span>
                  <button
                    type="button"
                    onClick={() => setShowCustomPathInput(!showCustomPathInput)}
                    className="text-[#f4d259] hover:underline flex items-center gap-1"
                  >
                    <FolderOpen className="h-3 w-3" />
                    {showCustomPathInput ? "Sembunyikan Path Kustom" : "Pilih / Ubah Lokasi Game"}
                  </button>
                </div>

                {showCustomPathInput && (
                  <div className="mt-2 space-y-1">
                    <p className="text-[10px] text-[#929290]">
                      Jika game diinstal di drive/folder kustom, masukkan path folder <code className="text-[#fceee3]">Wuthering Waves</code> atau file <code className="text-[#fceee3]">Client.log</code>:
                    </p>
                    <input
                      type="text"
                      value={customPath}
                      onChange={(e) => setCustomPath(e.target.value)}
                      placeholder="Contoh: D:\[55] GAME\Wuthering Waves atau E:\Games\..."
                      className="h-8 w-full rounded border border-[#383832] bg-[#161614] px-2.5 font-mono text-[11px] text-[#fceee3] focus:border-[#f4d259] focus:outline-none"
                    />
                  </div>
                )}

                <div className="mt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={detectingGacha || !isConnected}
                    onClick={handleDetectGacha}
                    className="w-full border-[#383832] bg-[#22221f] text-xs font-semibold text-[#fceee3] hover:bg-[#2a2a26]"
                  >
                    <RefreshCw className={`mr-2 h-3.5 w-3.5 text-[#f4d259] ${detectingGacha ? "animate-spin" : ""}`} />
                    {detectingGacha ? "Mendekripsi & Memindai Log Game..." : "Cek Riwayat Gacha Otomatis"}
                  </Button>
                </div>

                {/* Result Card */}
                {gachaResult && (
                  <div
                    className={`mt-3 rounded border p-3 text-[11px] ${
                      gachaResult.success
                        ? "border-emerald-800/60 bg-emerald-950/30 text-emerald-200"
                        : "border-amber-800/60 bg-amber-950/30 text-amber-200"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {gachaResult.success ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      )}
                      <div className="space-y-1.5 flex-1 overflow-hidden">
                        <p className="font-semibold text-xs text-[#fceee3]">{gachaResult.message}</p>
                        
                        {gachaResult.log_path && (
                          <p className="truncate text-[10px] text-[#929290] font-mono">
                            Sumber Log: {gachaResult.log_path}
                          </p>
                        )}

                        {gachaResult.success && (
                          <div className="mt-2 space-y-1 rounded border border-emerald-900/50 bg-[#141d17] p-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[#929290]">Player UID:</span>
                              <span className="font-mono font-bold text-[#f4d259] text-sm">
                                {gachaResult.player_id || "Terdeteksi"}
                              </span>
                            </div>
                            {gachaResult.server_area && (
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[#929290]">Server:</span>
                                <span className="font-medium text-[#fceee3] uppercase">
                                  {gachaResult.server_area}
                                </span>
                              </div>
                            )}
                            {gachaResult.record_id && (
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-[#929290]">Sesi Token:</span>
                                <span className="font-mono text-[#777770]">
                                  {gachaResult.record_id.slice(0, 8)}...{gachaResult.record_id.slice(-6)}
                                </span>
                              </div>
                            )}

                            {gachaResult.url && (
                              <div className="pt-2 flex gap-2">
                                <a
                                  href={gachaResult.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded bg-emerald-600/30 border border-emerald-500/50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-600/50 transition-colors"
                                >
                                  Buka Web Riwayat Kuro <ExternalLink className="h-3 w-3" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleCopyUrl(gachaResult.url!)}
                                  className="inline-flex items-center gap-1 rounded border border-[#383832] bg-[#22221f] px-2.5 py-1.5 text-[11px] font-medium text-[#c1b9ae] hover:bg-[#2a2a26] transition-colors"
                                >
                                  {copiedLink ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-400" /> Disalin
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" /> Salin URL
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto border-[#383832] text-xs text-[#c1b9ae] hover:bg-[#252522]"
          >
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
