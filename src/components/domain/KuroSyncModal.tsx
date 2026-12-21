import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import {
  kuroSyncService,
  KuroAuthError,
  type KuroPlayerRecord,
  type KuroSyncResult,
} from "@/services/kuroSyncService";
import {
  adoptLegacyKuroToken,
  clearKuroSession,
  readKuroSession,
  saveKuroSession,
  type KuroSession,
} from "@/services/kuroSession";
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
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/cn";

export interface KuroSyncModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSyncComplete?: (result: KuroSyncResult) => void;
  /**
   * When the modal opens and there is a saved login, start syncing right away (the dashboard's Re-Sync button).
   * Without it, a saved login shows the account card with Re-Sync and Log out.
   */
  autoResync?: boolean;
}

type SyncStep = "session" | "credentials" | "select-player" | "syncing" | "success" | "error";
type SyncPhase = "bind" | "roster" | "characters";

const SYNC_PHASES: { id: SyncPhase; label: string; hint: string }[] = [
  { id: "bind", label: "Binding player profile", hint: "Linking your in-game account" },
  { id: "roster", label: "Fetching roster", hint: "Reading owned Resonators from Kuro" },
  { id: "characters", label: "Syncing characters", hint: "Saving builds to your local archive" },
];

export function KuroSyncModal({
  open,
  onOpenChange,
  onSyncComplete,
  autoResync = false,
}: KuroSyncModalProps) {
  const [tab, setTab] = useState<"account" | "token">("account");
  const [step, setStep] = useState<SyncStep>("credentials");

  // Form inputs
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [tokenInput, setTokenInput] = useState("");

  // The saved login (always kept). Null means nobody is logged in.
  const [session, setSession] = useState<KuroSession | null>(null);
  const autoRan = useRef(false);

  // Flow state
  const [activeToken, setActiveToken] = useState<string>("");
  const [playerList, setPlayerList] = useState<KuroPlayerRecord[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<KuroPlayerRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [syncResult, setSyncResult] = useState<KuroSyncResult | null>(null);
  const [syncPhase, setSyncPhase] = useState<SyncPhase>("bind");
  const [syncCount, setSyncCount] = useState({ completed: 0, total: 0 });

  // Every time the modal opens, look at the saved login: logged in -> Re-Sync / Log out, otherwise the login form.
  useEffect(() => {
    if (!open) {
      autoRan.current = false;
      return;
    }
    if (step === "syncing") return; // a sync is still running; keep showing it
    adoptLegacyKuroToken();
    const saved = readKuroSession();
    setSession(saved);
    setErrorMessage("");
    if (!saved) {
      setActiveToken("");
      setStep("credentials");
      return;
    }
    setActiveToken(saved.token);
    if (autoResync && !autoRan.current) {
      autoRan.current = true;
      void resync(saved);
    } else {
      setStep("session");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function handleReset() {
    setStep(session ? "session" : "credentials");
    setErrorMessage("");
    setLoading(false);
  }

  /** The login is no longer valid: forget it and ask for a new one. */
  function expireSession() {
    clearKuroSession();
    setSession(null);
    setActiveToken("");
    setTokenInput("");
    setErrorMessage("Your Kuro login expired or was rejected. Please log in again.");
    setStep("credentials");
  }

  function handleFailure(err: unknown, fallback: string) {
    if (err instanceof KuroAuthError) {
      expireSession();
      return;
    }
    setErrorMessage(err instanceof Error && err.message ? err.message : fallback);
    setStep("error");
  }

  /** Log out: forget the saved login (and what was typed) so a different account can be used. Local data stays. */
  function handleLogout() {
    clearKuroSession();
    setSession(null);
    setActiveToken("");
    setEmail("");
    setPassword("");
    setTokenInput("");
    setPlayerList([]);
    setSelectedPlayer(null);
    setSyncResult(null);
    setErrorMessage("");
    setLoading(false);
    setStep("credentials");
  }

  /** Find the player(s) under this login, then sync (or let the user pick when there are several). */
  async function loadPlayersAndSync(jwt: string) {
    const players = await kuroSyncService.fetchPlayerList(jwt);
    if (!players || players.length === 0) {
      throw new Error("No active game characters found under this Kuro account.");
    }
    setPlayerList(players);
    setSelectedPlayer(players[0]);
    if (players.length === 1) {
      await executeSync(jwt, players[0]);
    } else {
      setStep("select-player");
    }
  }

  /** Re-Sync with the saved login. Goes straight to syncing when the player is already known. */
  async function resync(saved: KuroSession) {
    if (saved.player) {
      await executeSync(saved.token, saved.player);
      return;
    }
    setLoading(true);
    setErrorMessage("");
    try {
      await loadPlayersAndSync(saved.token);
    } catch (err) {
      handleFailure(err, "Failed to reach Kuro Games.");
    } finally {
      setLoading(false);
    }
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

      // Always keep the login, so a refresh does not ask again.
      setActiveToken(jwtToken);
      saveKuroSession(jwtToken, null);
      setSession({ token: jwtToken, player: null, savedAt: Date.now() });

      // Fetch player accounts across servers (a single one is synced right away)
      await loadPlayersAndSync(jwtToken);
    } catch (err) {
      handleFailure(err, "Failed to authenticate with Kuro Games.");
    } finally {
      setLoading(false);
    }
  }

  // 2. Execute sync with chosen player
  async function executeSync(jwt: string, player: KuroPlayerRecord) {
    setStep("syncing");
    setLoading(true);
    setErrorMessage("");
    setSyncPhase("bind");
    setSyncCount({ completed: 0, total: 0 });

    try {
      // 1. Choose player
      await kuroSyncService.choosePlayer(jwt, player.playerId!, player.serverId);

      // 2. Fetch authenticated roster
      setSyncPhase("roster");
      const roster = await kuroSyncService.fetchRoster(jwt);

      // 3. Sync to local database with official Kuro token
      setSyncPhase("characters");
      const result = await kuroSyncService.syncToAccount(player, roster, jwt, (completed, total) => {
        setSyncCount({ completed, total });
      });
      setSyncResult(result);
      // Remember which player this login syncs, so the next Re-Sync needs no questions.
      saveKuroSession(jwt, player);
      setSession({ token: jwt, player, savedAt: Date.now() });
      setStep("success");
      onSyncComplete?.(result);
    } catch (err) {
      handleFailure(err, "An error occurred during synchronization.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto p-0 bg-[#0f0f0e] border-[#383832]">
        {/* Header */}
        <div className="p-5 border-b border-[#383832] bg-[#1B1B19]/90">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center bg-[#DDBF61]/10 border border-[#DDBF61]/30 text-[#DDBF61]">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-[#FCEEE3]">
                Sync In-Game Data from Kuro Games
              </DialogTitle>
              <DialogDescription className="text-xs text-[#C1B9AE]">
                wuwaguide.kurogames.com Official Account Integration
              </DialogDescription>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          {/* LOGGED IN: account card with Re-Sync and Log out */}
          {step === "session" && session && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 border border-[#383832] bg-[#1B1B19] p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#383832] bg-[#242421] text-[#DDBF61]">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#70C99B]">
                    <span className="h-1.5 w-1.5 bg-[#70C99B]" /> Logged in
                  </div>
                  <div className="truncate text-sm font-bold text-[#FCEEE3]">
                    {session.player?.playerName ?? "Kuro account"}
                  </div>
                  {session.player && (
                    <div className="truncate text-xs text-[#C1B9AE]">
                      {session.player.serverName} · UID {session.player.playerId}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[#929290]">
                Your login stays on this browser until it expires. Re-Sync pulls your latest Resonators from Kuro. Log out to
                use a different account.
              </p>
              <div className="flex items-center justify-between border-t border-[#383832] pt-4">
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  <LogOut className="mr-1 h-3.5 w-3.5" /> Log out
                </Button>
                <Button variant="primary" size="sm" onClick={() => resync(session)} disabled={loading}>
                  <RefreshCw className={cn("mr-1 h-3.5 w-3.5", loading && "animate-spin")} /> Re-Sync
                </Button>
              </div>
            </div>
          )}

          {/* STEP 1: CREDENTIALS / TOKEN INPUT */}
          {step === "credentials" && (
            <div className="space-y-4">
              {errorMessage && (
                <div className="flex items-start gap-2 border border-[#E5B76D]/40 bg-[#E5B76D]/10 px-3 py-2 text-xs text-[#E5B76D]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Tab Selector */}
              <div className="grid grid-cols-2 p-1 bg-[#1B1B19] border border-[#383832]">
                <button
                  type="button"
                  onClick={() => setTab("account")}
                  className={cn(
                    "py-2 text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5",
                    tab === "account"
                      ? "bg-[#DDBF61] text-[#0f0f0e] shadow-xs"
                      : "text-[#C1B9AE] hover:text-[#FCEEE3]"
                  )}
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Kuro Account Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("token")}
                  className={cn(
                    "py-2 text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5",
                    tab === "token"
                      ? "bg-[#DDBF61] text-[#0f0f0e] shadow-xs"
                      : "text-[#C1B9AE] hover:text-[#FCEEE3]"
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
                    <label className="text-xs font-medium text-[#C1B9AE] block mb-1">
                      Kuro Account Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. rover@example.com"
                      className="w-full h-9 px-3 border border-[#383832] bg-[#1B1B19] text-xs text-[#FCEEE3] placeholder:text-[#929290] focus:outline-none focus:border-[#DDBF61]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-[#C1B9AE] block mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full h-9 pl-3 pr-10 border border-[#383832] bg-[#1B1B19] text-xs text-[#FCEEE3] placeholder:text-[#929290] focus:outline-none focus:border-[#DDBF61]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#929290] hover:text-[#C1B9AE] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Security Note */}
                  <div className="flex items-start gap-2 p-3 bg-[#1B1B19]/60 border border-[#383832] text-[11px] text-[#C1B9AE] leading-relaxed">
                    <Lock className="h-4 w-4 text-[#DDBF61] shrink-0 mt-0.5" />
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
                      <label className="text-xs font-medium text-[#C1B9AE]">
                        Guide Server Token (JWT)
                      </label>
                      <a
                        href="https://wuwaguide.kurogames.com/"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-[#DDBF61] hover:underline flex items-center gap-1"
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
                      className="w-full p-2.5 border border-[#383832] bg-[#1B1B19] text-xs font-mono text-[#FCEEE3] placeholder:text-[#929290] focus:outline-none focus:border-[#DDBF61] resize-none"
                    />
                  </div>

                  <div className="text-[11px] text-[#C1B9AE] bg-[#1B1B19]/60 p-3 border border-[#383832] space-y-1">
                    <div className="font-semibold text-[#FCEEE3]">How to get your token:</div>
                    <ol className="list-decimal list-inside space-y-0.5 text-[#929290]">
                      <li>Open <span className="text-[#FCEEE3]">wuwaguide.kurogames.com</span> and sign in.</li>
                      <li>Press <span className="text-[#FCEEE3]">F12</span> → Network tab → filter by <span className="text-[#FCEEE3]">avatar/list</span>.</li>
                      <li>Copy the value of the <span className="text-[#DDBF61]">x-token</span> header and paste it above.</li>
                    </ol>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-4">
                <p className="text-[11px] text-[#929290]">You stay logged in on this browser until you log out.</p>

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
                <h4 className="text-sm font-bold text-[#FCEEE3]">Select Your In-Game Account</h4>
                <p className="text-xs text-[#C1B9AE]">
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
                        "flex items-center justify-between p-3.5 border bg-[#1B1B19] cursor-pointer transition-colors",
                        isSelected
                          ? "border-[#DDBF61] bg-[#DDBF61]/10"
                          : "border-[#383832] hover:border-[#DDBF61]/40"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-[#242421] border border-[#383832] flex items-center justify-center text-[#DDBF61]">
                          <User className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#FCEEE3] flex items-center gap-2">
                            <span>{p.playerName}</span>
                            <span className="text-[10px] px-1.5 py-0.5 bg-[#0f0f0e] text-[#DDBF61] border border-[#DDBF61]/40 font-mono">
                              Lv. {p.level || 70}
                            </span>
                          </div>
                          <div className="text-xs text-[#C1B9AE] flex items-center gap-1.5 mt-0.5">
                            <Server className="h-3 w-3 text-[#929290]" />
                            <span>Server: {p.serverName}</span>
                            <span>•</span>
                            <span className="font-mono text-[10px] text-[#929290]">UID: {p.playerId}</span>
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
          {step === "syncing" && (() => {
            const phaseIndex = SYNC_PHASES.findIndex((p) => p.id === syncPhase);
            const charFraction = syncCount.total > 0 ? syncCount.completed / syncCount.total : 0;
            const overall =
              syncPhase === "bind" ? 5 : syncPhase === "roster" ? 20 : 20 + Math.round(charFraction * 80);
            const activePhase = SYNC_PHASES[phaseIndex];

            return (
              <div className="space-y-6 py-2">
                {/* Percentage + current action */}
                <div className="flex items-end justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[#929290]">
                      Step {phaseIndex + 1} of {SYNC_PHASES.length}
                    </div>
                    <h4 className="mt-1 text-base font-bold text-[#FCEEE3]">{activePhase.label}...</h4>
                    <p className="text-xs text-[#C1B9AE]">{activePhase.hint}</p>
                  </div>
                  <div className="shrink-0 font-mono text-4xl font-semibold tabular-nums tracking-tight text-[#DDBF61]">
                    {overall}
                    <span className="text-xl text-[#B39A53]">%</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="relative h-2 w-full overflow-hidden border border-[#383832] bg-[#1B1B19]">
                    <div
                      className="h-full bg-[#DDBF61] transition-[width] duration-300 ease-out"
                      style={{ width: `${overall}%` }}
                    />
                    <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-[#FCEEE3]/10 to-transparent" />
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#929290]">
                    <span>
                      {syncPhase === "characters" && syncCount.total > 0
                        ? `Characters ${syncCount.completed} / ${syncCount.total}`
                        : "Preparing..."}
                    </span>
                    <span>Do not close this window</span>
                  </div>
                </div>

                {/* Step checklist */}
                <ol className="space-y-2 border border-[#383832] bg-[#1B1B19] p-3">
                  {SYNC_PHASES.map((phase, idx) => {
                    const state = idx < phaseIndex ? "done" : idx === phaseIndex ? "active" : "pending";
                    return (
                      <li key={phase.id} className="flex items-center gap-3 text-xs">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                          {state === "done" && <CheckCircle2 className="h-4 w-4 text-[#70C99B]" />}
                          {state === "active" && <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#DDBF61]" />}
                          {state === "pending" && <span className="h-2 w-2 border border-[#929290]" />}
                        </span>
                        <span
                          className={cn(
                            "flex-1",
                            state === "done" && "text-[#C1B9AE]",
                            state === "active" && "font-semibold text-[#FCEEE3]",
                            state === "pending" && "text-[#929290]"
                          )}
                        >
                          {phase.label}
                        </span>
                        {state === "active" && phase.id === "characters" && syncCount.total > 0 && (
                          <span className="font-mono text-[10px] text-[#DDBF61]">
                            {syncCount.completed}/{syncCount.total}
                          </span>
                        )}
                        {state === "done" && (
                          <span className="font-mono text-[10px] text-[#70C99B]">Done</span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })()}

          {/* STEP 4: SUCCESS */}
          {step === "success" && syncResult && (() => {
            const acquired = syncResult.characters.filter((c) => c.isAcquired);
            const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
            const fiveStars = acquired.filter((c) => c.star === 5).sort(byName);
            const fourStars = acquired.filter((c) => c.star !== 5).sort(byName);
            const completion = syncResult.totalCatalogCount > 0
              ? Math.round((syncResult.acquiredCount / syncResult.totalCatalogCount) * 100)
              : 0;

            const groups = [
              { label: "5★ Resonators", list: fiveStars, chip: "border-[#DDBF61]/40 bg-[#DDBF61]/10 text-[#DDBF61]" },
              { label: "4★ Resonators", list: fourStars, chip: "border-[#9B7BDB]/40 bg-[#9B7BDB]/10 text-[#9B7BDB]" },
            ].filter((g) => g.list.length > 0);

            return (
              <div className="space-y-5 animate-in fade-in duration-200">
                {/* Result header */}
                <div className="flex items-center justify-between gap-4 border border-[#DDBF61]/40 bg-[#DDBF61]/10 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-[#DDBF61]" />
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-[#FCEEE3]">Synchronization complete</h4>
                      <p className="truncate text-xs text-[#C1B9AE]">
                        <span className="font-semibold text-[#DDBF61]">{syncResult.player.playerName}</span>
                        {" · "}{syncResult.player.serverName} Server · Lv. {syncResult.player.level}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono">
                    <div className="text-sm font-bold tabular-nums text-[#FCEEE3]">
                      {syncResult.syncedCount} / {syncResult.attemptedCount}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#929290]">Synced</div>
                  </div>
                </div>

                {syncResult.failedCount > 0 && (
                  <div className="flex items-center gap-2 border border-[#E5B76D]/40 bg-[#E5B76D]/10 px-3 py-2 text-xs text-[#E5B76D]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{syncResult.failedCount} character(s) failed to sync. Try Re-sync.</span>
                  </div>
                )}

                {/* Stats */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2 border border-[#383832] bg-[#1B1B19] p-3">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#929290]">Collection</div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-semibold tabular-nums text-[#DDBF61]">{syncResult.acquiredCount}</span>
                      <span className="text-xs text-[#929290]">/ {syncResult.totalCatalogCount}</span>
                    </div>
                    <div className="h-1 w-full bg-[#383832]">
                      <div className="h-full bg-[#DDBF61]" style={{ width: `${completion}%` }} />
                    </div>
                    <div className="text-[10px] font-mono text-[#929290]">{completion}% of catalog</div>
                  </div>

                  <div className="space-y-2 border border-[#383832] bg-[#1B1B19] p-3">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#929290]">Newly unlocked</div>
                    <div className="text-2xl font-semibold tabular-nums text-[#E5B76D]">{syncResult.newlyAddedCount}</div>
                    <div className="text-[10px] font-mono text-[#929290]">added this sync</div>
                  </div>

                  <div className="space-y-2 border border-[#383832] bg-[#1B1B19] p-3">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#929290]">Rarity</div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-semibold tabular-nums text-[#DDBF61]">{fiveStars.length}</span>
                      <span className="text-xs text-[#929290]">5★</span>
                      <span className="text-2xl font-semibold tabular-nums text-[#9B7BDB]">{fourStars.length}</span>
                      <span className="text-xs text-[#929290]">4★</span>
                    </div>
                    <div className="text-[10px] font-mono text-[#929290]">owned breakdown</div>
                  </div>
                </div>

                {/* Roster by rarity */}
                <div className="max-h-56 space-y-4 overflow-y-auto border border-[#383832] bg-[#1B1B19] p-3">
                  {groups.map((group) => (
                    <div key={group.label} className="space-y-2">
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#929290]">
                        <span>{group.label}</span>
                        <span>{group.list.length}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {group.list.map((c) => (
                          <span
                            key={c.name}
                            className={cn("flex items-center gap-1.5 border px-2 py-1 text-xs font-semibold", group.chip)}
                          >
                            <Sparkles className="h-3 w-3 shrink-0" />
                            <span className="truncate">{c.name}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2 border-t border-[#383832] pt-4">
                  <Button variant="ghost" size="sm" onClick={handleLogout} className="mr-auto">
                    <LogOut className="mr-1 h-3.5 w-3.5" /> Log out
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => executeSync(activeToken, syncResult.player)}>
                    <RefreshCw className="mr-1 h-3.5 w-3.5" /> Re-sync
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => onOpenChange(false)}>
                    Done
                  </Button>
                </div>
              </div>
            );
          })()}

          {/* STEP 5: ERROR */}
          {step === "error" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 border border-[#E47777]/40 bg-[#E47777]/10 text-[#E47777]">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold">Sync Failed</div>
                  <p className="text-[#C1B9AE] leading-relaxed">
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
