import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import {
  kuroSyncService,
  type KuroPlayerRecord,
  type KuroSyncResult,
} from "@/services/kuroSyncService";
import {
  Cloud,
  Lock,
  Key,
  Server,
  User,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Eye,
  EyeOff,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/cn";

export interface KuroSyncModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSyncComplete?: (result: KuroSyncResult) => void;
}

type SyncStep = "credentials" | "select-player" | "syncing" | "success" | "error";

export function KuroSyncModal({
  open,
  onOpenChange,
  onSyncComplete,
}: KuroSyncModalProps) {
  const [tab, setTab] = useState<"account" | "token">("account");
  const [step, setStep] = useState<SyncStep>("credentials");

  // Form inputs
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [rememberToken, setRememberToken] = useState(false);

  // Flow state
  const [activeToken, setActiveToken] = useState<string>("");
  const [playerList, setPlayerList] = useState<KuroPlayerRecord[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<KuroPlayerRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [syncResult, setSyncResult] = useState<KuroSyncResult | null>(null);
  const [syncProgress, setSyncProgress] = useState<string>("");

  // Check saved token on mount (session-only). Remove legacy localStorage token.
  useEffect(() => {
    localStorage.removeItem("kuro_guide_jwt");
    const saved = sessionStorage.getItem("kuro_guide_jwt");
    if (saved) {
      setActiveToken(saved);
      setTokenInput(saved);
    }
  }, []);

  function handleReset() {
    setStep("credentials");
    setErrorMessage("");
    setLoading(false);
  }

  // 1. Authenticate with Email/Password or direct token
  async function handleLogin() {
    setLoading(true);
    setErrorMessage("");

    try {
      let jwtToken = "";

      if (tab === "account") {
        if (!email.trim() || !password) {
          throw new Error("Please enter both your Kuro Games email and password.");
        }
        const auth = await kuroSyncService.loginWithEmail(email, password);
        jwtToken = auth.token;
      } else {
        if (!tokenInput.trim()) {
          throw new Error("Please enter or paste your Guide Server x-token.");
        }
        jwtToken = tokenInput.trim();
      }

      setActiveToken(jwtToken);
      if (rememberToken) {
        sessionStorage.setItem("kuro_guide_jwt", jwtToken);
      }

      // Fetch player accounts across servers
      const players = await kuroSyncService.fetchPlayerList(jwtToken);
      if (!players || players.length === 0) {
        throw new Error("No active game characters found under this Kuro account.");
      }

      setPlayerList(players);

      // If only one server has a character, auto-select it
      if (players.length === 1) {
        setSelectedPlayer(players[0]);
        await executeSync(jwtToken, players[0]);
      } else {
        setSelectedPlayer(players[0]);
        setStep("select-player");
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to authenticate with Kuro Games.");
      setStep("error");
    } finally {
      setLoading(false);
    }
  }

  // 2. Execute sync with chosen player
  async function executeSync(jwt: string, player: KuroPlayerRecord) {
    setStep("syncing");
    setLoading(true);
    setErrorMessage("");
    setSyncProgress("");

    try {
      // 1. Choose player
      await kuroSyncService.choosePlayer(jwt, player.playerId!, player.serverId);

      // 2. Fetch authenticated roster
      const roster = await kuroSyncService.fetchRoster(jwt);

      // 3. Sync to local database with official Kuro token
      const result = await kuroSyncService.syncToAccount(player, roster, jwt, (completed, total) => {
        setSyncProgress(`${completed} / ${total}`);
      });
      setSyncResult(result);
      setStep("success");
      onSyncComplete?.(result);
    } catch (err: any) {
      setErrorMessage(err.message || "An error occurred during synchronization.");
      setStep("error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto p-0 bg-[#0D1117] border-[#2B3946]">
        {/* Header */}
        <div className="p-5 border-b border-[#2B3946] bg-[#151C25]/90">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[6px] bg-[#54D6CF]/10 border border-[#54D6CF]/30 text-[#54D6CF]">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-[#F0F3F6]">
                Sync In-Game Data from Kuro Games
              </DialogTitle>
              <DialogDescription className="text-xs text-[#A1AFBC]">
                wuwaguide.kurogames.com Official Account Integration
              </DialogDescription>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          {/* STEP 1: CREDENTIALS / TOKEN INPUT */}
          {step === "credentials" && (
            <div className="space-y-4">
              {/* Tab Selector */}
              <div className="grid grid-cols-2 p-1 bg-[#151C25] rounded-[6px] border border-[#2B3946]">
                <button
                  type="button"
                  onClick={() => setTab("account")}
                  className={cn(
                    "py-2 text-xs font-semibold rounded-[4px] transition-all cursor-pointer flex items-center justify-center gap-1.5",
                    tab === "account"
                      ? "bg-[#54D6CF] text-[#0D1117] shadow-xs"
                      : "text-[#A1AFBC] hover:text-[#F0F3F6]"
                  )}
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Kuro Account Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("token")}
                  className={cn(
                    "py-2 text-xs font-semibold rounded-[4px] transition-all cursor-pointer flex items-center justify-center gap-1.5",
                    tab === "token"
                      ? "bg-[#54D6CF] text-[#0D1117] shadow-xs"
                      : "text-[#A1AFBC] hover:text-[#F0F3F6]"
                  )}
                >
                  <Key className="h-3.5 w-3.5" />
                  <span>Direct Token (x-token)</span>
                </button>
              </div>

              {/* Account Login Form */}
              {tab === "account" && (
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="text-xs font-medium text-[#A1AFBC] block mb-1">
                      Kuro Account Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. rover@example.com"
                      className="w-full h-9 px-3 rounded-[4px] border border-[#2B3946] bg-[#151C25] text-xs text-[#F0F3F6] placeholder:text-[#687887] focus:outline-none focus:border-[#54D6CF]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-[#A1AFBC] block mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full h-9 pl-3 pr-10 rounded-[4px] border border-[#2B3946] bg-[#151C25] text-xs text-[#F0F3F6] placeholder:text-[#687887] focus:outline-none focus:border-[#54D6CF]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#687887] hover:text-[#A1AFBC] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Security Note */}
                  <div className="flex items-start gap-2 p-3 rounded-[4px] bg-[#151C25]/60 border border-[#2B3946] text-[11px] text-[#A1AFBC] leading-relaxed">
                    <Lock className="h-4 w-4 text-[#54D6CF] shrink-0 mt-0.5" />
                    <span>
                      Credentials are obfuscated with Kuro's official H5SDK algorithm and sent directly to official Kurogame servers. Passwords are never saved locally or stored on any server.
                    </span>
                  </div>
                </div>
              )}

              {/* Direct Token Form */}
              {tab === "token" && (
                <div className="space-y-3 pt-1">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-[#A1AFBC]">
                        Guide Server Token (JWT)
                      </label>
                      <a
                        href="https://wuwaguide.kurogames.com/"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-[#54D6CF] hover:underline flex items-center gap-1"
                      >
                        <span>Open wuwaguide.kurogames.com</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <textarea
                      rows={4}
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Paste your x-token from wuwaguide.kurogames.com browser storage or network request..."
                      className="w-full p-2.5 rounded-[4px] border border-[#2B3946] bg-[#151C25] text-xs font-mono text-[#F0F3F6] placeholder:text-[#687887] focus:outline-none focus:border-[#54D6CF] resize-none"
                    />
                  </div>

                  <div className="text-[11px] text-[#A1AFBC] bg-[#151C25]/60 p-3 rounded-[4px] border border-[#2B3946] space-y-1">
                    <div className="font-semibold text-[#F0F3F6]">How to get your token:</div>
                    <ol className="list-decimal list-inside space-y-0.5 text-[#687887]">
                      <li>Open <span className="text-[#F0F3F6]">wuwaguide.kurogames.com</span> and sign in.</li>
                      <li>Press <span className="text-[#F0F3F6]">F12</span> → Network tab → filter by <span className="text-[#F0F3F6]">avatar/list</span>.</li>
                      <li>Copy the value of the <span className="text-[#54D6CF]">x-token</span> header and paste it above.</li>
                    </ol>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-[#A1AFBC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberToken}
                    onChange={(e) => setRememberToken(e.target.checked)}
                    className="rounded border-[#2B3946] text-[#54D6CF] focus:ring-0"
                  />
                  <span>Keep token for this browser session</span>
                </label>

                <Button
                  variant="primary"
                  size="md"
                  onClick={handleLogin}
                  disabled={loading}
                  className="min-w-28 gap-2"
                >
                  {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                  <span>{loading ? "Authenticating..." : "Connect & Fetch"}</span>
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: MULTI-SERVER SELECTOR */}
          {step === "select-player" && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-bold text-[#F0F3F6]">Select Your In-Game Account</h4>
                <p className="text-xs text-[#A1AFBC]">
                  Multiple game server accounts were detected. Choose which profile you want to sync:
                </p>
              </div>

              <div className="space-y-2">
                {playerList.map((p) => {
                  const isSelected = selectedPlayer?.playerId === p.playerId;

                  return (
                    <div
                      key={p.playerId}
                      onClick={() => setSelectedPlayer(p)}
                      className={cn(
                        "flex items-center justify-between p-3.5 rounded-[6px] border bg-[#151C25] cursor-pointer transition-colors",
                        isSelected
                          ? "border-[#54D6CF] bg-[#54D6CF]/10"
                          : "border-[#2B3946] hover:border-[#54D6CF]/40"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-[#1C2632] border border-[#2B3946] flex items-center justify-center text-[#54D6CF]">
                          <User className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#F0F3F6] flex items-center gap-2">
                            <span>{p.playerName}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#0D1117] text-[#D6B66D] border border-[#D6B66D]/40 font-mono">
                              Lv. {p.level || 70}
                            </span>
                          </div>
                          <div className="text-xs text-[#A1AFBC] flex items-center gap-1.5 mt-0.5">
                            <Server className="h-3 w-3 text-[#687887]" />
                            <span>Server: {p.serverName}</span>
                            <span>•</span>
                            <span className="font-mono text-[10px] text-[#687887]">UID: {p.playerId}</span>
                          </div>
                        </div>
                      </div>

                      <Button
                        variant={isSelected ? "primary" : "secondary"}
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          executeSync(activeToken, p);
                        }}
                      >
                        Sync This Account
                      </Button>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-start pt-2">
                <Button variant="ghost" size="sm" onClick={handleReset}>
                  ← Back
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: SYNCING IN PROGRESS */}
          {step === "syncing" && (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-4">
              <div className="relative">
                <div className="h-14 w-14 rounded-full border-2 border-[#54D6CF]/20 border-t-[#54D6CF] animate-spin flex items-center justify-center" />
                <Cloud className="h-6 w-6 text-[#54D6CF] absolute inset-0 m-auto animate-pulse" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-[#F0F3F6]">Retrieving Roster from Kuro Games...</h4>
                <p className="text-xs text-[#A1AFBC] max-w-sm">
                  Binding player profile, querying acquired character flags, and synchronizing with your local database.
                </p>
                {syncProgress && (
                  <p className="text-xs text-[#54D6CF] font-mono">Characters: {syncProgress}</p>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: SUCCESS */}
          {step === "success" && syncResult && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="flex items-center gap-3 p-4 rounded-[6px] border border-[#54D6CF]/40 bg-[#54D6CF]/10">
                <CheckCircle2 className="h-6 w-6 text-[#54D6CF] shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-[#F0F3F6]">
                    Synchronization Complete!
                  </h4>
                  <p className="text-xs text-[#A1AFBC]">
                    Successfully synced with <span className="text-[#54D6CF] font-semibold">{syncResult.player.playerName}</span> ({syncResult.player.serverName} Server · Level {syncResult.player.level}).
                  </p>
                  <p className="text-xs text-[#A1AFBC]">
                    Synced {syncResult.syncedCount} of {syncResult.attemptedCount}
                    {syncResult.failedCount > 0 ? ` (${syncResult.failedCount} failed)` : ""}.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-[4px] border border-[#2B3946] bg-[#151C25] text-center">
                  <div className="text-lg font-bold text-[#54D6CF]">{syncResult.acquiredCount}</div>
                  <div className="text-[10px] uppercase font-mono text-[#687887]">Owned Resonators</div>
                </div>
                <div className="p-3 rounded-[4px] border border-[#2B3946] bg-[#151C25] text-center">
                  <div className="text-lg font-bold text-[#D6B66D]">{syncResult.newlyAddedCount}</div>
                  <div className="text-[10px] uppercase font-mono text-[#687887]">Newly Unlocked</div>
                </div>
                <div className="p-3 rounded-[4px] border border-[#2B3946] bg-[#151C25] text-center">
                  <div className="text-lg font-bold text-[#F0F3F6]">{syncResult.totalCatalogCount}</div>
                  <div className="text-[10px] uppercase font-mono text-[#687887]">Game Catalog Total</div>
                </div>
              </div>

              {/* Roster preview list */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-[#687887] uppercase font-mono tracking-wider">
                  Acquired Resonators Summary
                </span>
                <div className="max-h-48 overflow-y-auto rounded-[4px] border border-[#2B3946] bg-[#151C25] p-2 flex flex-wrap gap-1.5">
                  {syncResult.characters
                    .filter((c) => c.isAcquired)
                    .map((c) => (
                      <span
                        key={c.name}
                        className={cn(
                          "px-2 py-1 rounded text-xs font-semibold flex items-center gap-1 border",
                          c.star === 5
                            ? "border-[#D6B66D]/40 bg-[#D6B66D]/10 text-[#D6B66D]"
                            : "border-[#9B7BDB]/40 bg-[#9B7BDB]/10 text-[#9B7BDB]"
                        )}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{c.name}</span>
                      </span>
                    ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#2B3946]">
                <Button variant="secondary" size="sm" onClick={() => executeSync(activeToken, syncResult.player)}>
                  <RefreshCw className="h-3.5 w-3.5 mr-1" /> Re-sync
                </Button>
                <Button variant="primary" size="sm" onClick={() => onOpenChange(false)}>
                  Done
                </Button>
              </div>
            </div>
          )}

          {/* STEP 5: ERROR */}
          {step === "error" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-[6px] border border-[#E47777]/40 bg-[#E47777]/10 text-[#E47777]">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold">Sync Failed</div>
                  <p className="text-[#A1AFBC] leading-relaxed">
                    {errorMessage || "Unable to complete request. Please verify credentials or token."}
                  </p>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="ghost" size="sm" onClick={handleReset}>
                  ← Try Again
                </Button>
                <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
