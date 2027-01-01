import { accountDb } from "@/data/db/accountDb";
import { isDesktopApp } from "@/lib/platform";

export const DEFAULT_SYNC_PORT = 48291;
export const SYNC_WS_URL = `ws://127.0.0.1:${DEFAULT_SYNC_PORT}/ws`;
export const SYNC_HEALTH_URL = `http://127.0.0.1:${DEFAULT_SYNC_PORT}/health`;

export type SyncConnectionStatus = "disconnected" | "connecting" | "connected";

export interface SyncServerInfo {
  status: SyncConnectionStatus;
  clientId: string | null;
  serverPort: number;
  lastSyncedAt: number | null;
  connectedClients: number;
  error?: string | null;
}

export interface SyncMutationPayload {
  table: string;
  action: "put" | "delete" | "bulk_put";
  key?: string;
  data: unknown;
}

type SyncStateListener = (state: SyncServerInfo) => void;

class DesktopSyncService {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private listeners = new Set<SyncStateListener>();
  private isApplyingRemote = false;

  private state: SyncServerInfo = {
    status: "disconnected",
    clientId: null,
    serverPort: DEFAULT_SYNC_PORT,
    lastSyncedAt: null,
    connectedClients: 0,
    error: null,
  };

  constructor() {
    // Only attempt auto-connection if running inside the desktop app
    if (typeof window !== "undefined" && isDesktopApp()) {
      this.init();
    }
  }

  public getState(): SyncServerInfo {
    return { ...this.state };
  }

  public subscribe(listener: SyncStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const currentState = this.getState();
    this.listeners.forEach((listener) => {
      try {
        listener(currentState);
      } catch (err) {
        console.error("[DesktopSync] Listener error:", err);
      }
    });
  }

  private updateState(partial: Partial<SyncServerInfo>) {
    this.state = { ...this.state, ...partial };
    this.notify();
  }

  public init() {
    this.connect();
  }

  public connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.updateState({ status: "connecting", error: null });

    try {
      this.ws = new WebSocket(SYNC_WS_URL);

      this.ws.onopen = () => {
        this.updateState({ status: "connected", error: null });
        console.log("[DesktopSync] Connected to WuWa Companion Desktop sync server");
      };

      this.ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          await this.handleIncomingMessage(msg);
        } catch (err) {
          console.warn("[DesktopSync] Failed to parse incoming sync message:", err);
        }
      };

      this.ws.onclose = () => {
        this.ws = null;
        this.updateState({
          status: "disconnected",
          clientId: null,
          connectedClients: 0,
        });
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        // Silently close without spamming console
        if (this.ws) {
          this.ws.close();
        }
      };
    } catch {
      this.updateState({ status: "disconnected" });
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 4000);
  }

  public disconnect() {
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.updateState({ status: "disconnected" });
  }

  private async handleIncomingMessage(msg: Record<string, unknown>) {
    switch (msg.type) {
      case "WELCOME": {
        const clientId = typeof msg.client_id === "string" ? msg.client_id : null;
        const hasState = Boolean(msg.has_state);
        this.updateState({
          clientId,
          connectedClients: Math.max(1, this.state.connectedClients),
        });

        if (hasState) {
          // If server already has synchronized state, request it
          this.requestState();
        } else {
          // If server has no state, push our local state to initialize desktop
          await this.pushFullState();
        }
        break;
      }

      case "FULL_STATE": {
        if (msg.data && typeof msg.data === "object") {
          await this.importSnapshot(msg.data as Record<string, unknown[]>);
          this.updateState({
            lastSyncedAt: typeof msg.version === "number" ? msg.version : Date.now(),
          });
        }
        break;
      }

      case "MUTATION": {
        const mutation = msg.mutation as SyncMutationPayload | undefined;
        if (mutation) {
          await this.applyRemoteMutation(mutation);
          this.updateState({
            lastSyncedAt: typeof msg.timestamp === "number" ? msg.timestamp : Date.now(),
          });
        }
        break;
      }

      default:
        break;
    }
  }

  public requestState() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "REQUEST_STATE" }));
    }
  }

  public async pushFullState(): Promise<void> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    try {
      const snapshot = await this.exportSnapshot();
      // Only push if there is actual data in at least one table
      const hasAnyData = Object.values(snapshot).some((arr) => Array.isArray(arr) && arr.length > 0);
      if (!hasAnyData) return;

      const message = {
        type: "FULL_STATE",
        origin: this.state.clientId || "web_client",
        version: Date.now(),
        data: snapshot,
      };

      this.ws.send(JSON.stringify(message));
      this.updateState({ lastSyncedAt: Date.now() });
      console.log("[DesktopSync] Pushed full local snapshot to Desktop app");
    } catch (err) {
      console.error("[DesktopSync] Failed to push full state:", err);
    }
  }

  public sendMutation(mutation: SyncMutationPayload): void {
    if (this.isApplyingRemote) return; // Prevent loop
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    try {
      const message = {
        type: "MUTATION",
        origin: this.state.clientId || "web_client",
        timestamp: Date.now(),
        mutation,
      };
      this.ws.send(JSON.stringify(message));
      this.updateState({ lastSyncedAt: Date.now() });
    } catch (err) {
      console.warn("[DesktopSync] Failed to send mutation:", err);
    }
  }

  public async exportSnapshot(): Promise<Record<string, unknown[]>> {
    const [profile, resonators, weapons, echoes, builds, teams, goals, settings] = await Promise.all([
      accountDb.profile.toArray(),
      accountDb.resonators.toArray(),
      accountDb.weapons.toArray(),
      accountDb.echoes.toArray(),
      accountDb.builds.toArray(),
      accountDb.teams.toArray(),
      accountDb.goals.toArray(),
      accountDb.settings.toArray(),
    ]);

    return {
      profile,
      resonators,
      weapons,
      echoes,
      builds,
      teams,
      goals,
      settings,
    };
  }

  public async importSnapshot(data: Record<string, unknown[]>): Promise<void> {
    this.isApplyingRemote = true;
    try {
      await accountDb.transaction(
        "rw",
        [
          accountDb.profile,
          accountDb.resonators,
          accountDb.weapons,
          accountDb.echoes,
          accountDb.builds,
          accountDb.teams,
          accountDb.goals,
          accountDb.settings,
        ],
        async () => {
          if (Array.isArray(data.profile) && data.profile.length > 0) {
            await accountDb.profile.clear();
            await accountDb.profile.bulkPut(data.profile as any);
          }
          if (Array.isArray(data.resonators)) {
            await accountDb.resonators.clear();
            if (data.resonators.length > 0) await accountDb.resonators.bulkPut(data.resonators as any);
          }
          if (Array.isArray(data.weapons)) {
            await accountDb.weapons.clear();
            if (data.weapons.length > 0) await accountDb.weapons.bulkPut(data.weapons as any);
          }
          if (Array.isArray(data.echoes)) {
            await accountDb.echoes.clear();
            if (data.echoes.length > 0) await accountDb.echoes.bulkPut(data.echoes as any);
          }
          if (Array.isArray(data.builds)) {
            await accountDb.builds.clear();
            if (data.builds.length > 0) await accountDb.builds.bulkPut(data.builds as any);
          }
          if (Array.isArray(data.teams)) {
            await accountDb.teams.clear();
            if (data.teams.length > 0) await accountDb.teams.bulkPut(data.teams as any);
          }
          if (Array.isArray(data.goals)) {
            await accountDb.goals.clear();
            if (data.goals.length > 0) await accountDb.goals.bulkPut(data.goals as any);
          }
          if (Array.isArray(data.settings)) {
            await accountDb.settings.clear();
            if (data.settings.length > 0) await accountDb.settings.bulkPut(data.settings as any);
          }
        }
      );
      console.log("[DesktopSync] Applied remote snapshot successfully");
    } finally {
      this.isApplyingRemote = false;
    }
  }

  private async applyRemoteMutation(mutation: SyncMutationPayload): Promise<void> {
    this.isApplyingRemote = true;
    try {
      const table = (accountDb as Record<string, any>)[mutation.table];
      if (!table) return;

      if (mutation.action === "put" && mutation.data) {
        await table.put(mutation.data);
      } else if (mutation.action === "bulk_put" && Array.isArray(mutation.data)) {
        await table.bulkPut(mutation.data);
      } else if (mutation.action === "delete" && mutation.key) {
        await table.delete(mutation.key);
      }
    } catch (err) {
      console.warn("[DesktopSync] Failed to apply remote mutation:", err);
    } finally {
      this.isApplyingRemote = false;
    }
  }
}

export const desktopSync = new DesktopSyncService();
