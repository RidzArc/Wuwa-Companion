import { useSyncExternalStore } from "react";
import type { KuroPlayerRecord } from "./kuroSyncService";

/**
 * The Kuro login ("session"): the Guide Server token plus the in-game player that was last synced.
 *
 * It is always kept, so a page refresh never logs you out. It only ends when you press Log out, or when Kuro
 * says the token is no longer valid (see KuroAuthError), and then the login modal comes back.
 *
 * Storage: localStorage, so the login survives refreshes AND closing the browser. If you would rather end the
 * login when the tab closes, change `getStorage` to return window.sessionStorage. Nothing else needs to change.
 * The password is never stored; only the token Kuro gives back.
 */

const KEY = "kuro_guide_session";
/** The old, session-only key from before the login was kept. Read once, then removed. */
const LEGACY_KEY = "kuro_guide_jwt";
const CHANGE_EVENT = "kuro-session-change";

export interface KuroSession {
  token: string;
  /** The player that was last synced. Null until the first sync finishes. */
  player: KuroPlayerRecord | null;
  savedAt: number;
}

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Reads the `exp` (seconds) from a JWT without verifying it. Returns ms, or null when there is none. */
function jwtExpiry(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = JSON.parse(json)?.exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/** True when the token carries an expiry that has passed (with a small safety margin). */
export function isTokenExpired(token: string): boolean {
  const expiry = jwtExpiry(token);
  return expiry !== null && expiry <= Date.now() + 30_000;
}

/** The saved login, or null if there is none or it has expired. Safe to call often; it changes nothing. */
export function readKuroSession(): KuroSession | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.token !== "string" || !parsed.token) return null;
    if (isTokenExpired(parsed.token)) return null;
    return {
      token: parsed.token,
      player: parsed.player ?? null,
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function notify() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function saveKuroSession(token: string, player: KuroPlayerRecord | null) {
  const storage = getStorage();
  if (!storage) return;
  try {
    const session: KuroSession = { token, player, savedAt: Date.now() };
    storage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Storage full or blocked: the login just will not survive a refresh.
  }
  notify();
}

export function clearKuroSession() {
  try {
    getStorage()?.removeItem(KEY);
    getStorage()?.removeItem(LEGACY_KEY);
    window.sessionStorage.removeItem(LEGACY_KEY);
  } catch {
    // ignore
  }
  notify();
}

/** Moves a token from the old session-only key into the new saved login, so nobody has to log in again once. */
export function adoptLegacyKuroToken() {
  try {
    getStorage()?.removeItem(LEGACY_KEY);
    if (readKuroSession()) return;
    const legacy = window.sessionStorage.getItem(LEGACY_KEY);
    if (legacy && !isTokenExpired(legacy)) saveKuroSession(legacy, null);
    window.sessionStorage.removeItem(LEGACY_KEY);
  } catch {
    // ignore
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange); // another tab logged in or out
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** True while there is a saved, unexpired Kuro login. Updates when the login changes. */
export function useKuroLoggedIn(): boolean {
  const token = useSyncExternalStore(
    subscribe,
    () => readKuroSession()?.token ?? null,
    () => null
  );
  return token !== null;
}
