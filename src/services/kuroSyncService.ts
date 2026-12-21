import { catalogRepo } from "@/data/repositories/catalogRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import { accountDb } from "@/data/db/accountDb";
import { activitiesRepo } from "@/data/repositories/activitiesRepo";
import type { ResonatorInstance } from "@/domain/types";
import { getAutoBuildStatus } from "@/domain/types";

// Base URLs - uses direct SDK endpoint (CORS enabled by Kuro), and Vite proxy for guide server
const SDK_BASE_URL = "https://sdkapi.kurogame-service.com/sdkcom";
const GUIDE_BASE_URL = typeof window !== "undefined" ? "/api/guide-server" : "https://guide-server.aki-game.net";

const CLIENT_ID = "7rxmydkibzzsf12om5asjnoo";
const CLIENT_SECRET = "32gh5r0p35ullmxrzzwk40ly";
const PROJECT_ID = "G153";

async function readGuideJson(res: Response, fallbackMessage: string): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  let data: any = null;
  if (contentType.includes("application/json")) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  } else {
    try {
      const text = await res.text();
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!data || typeof data !== "object") {
    throw new Error(`Guide server proxy is not reachable (HTTP ${res.status}). ${fallbackMessage}`);
  }
  return data;
}

const PRODUCT_ID = "A1838";

/**
 * The Guide Server turned our token down: it expired, was revoked, or was never valid.
 * The UI treats this differently from other errors: it clears the saved login and asks you to log in again.
 */
export class KuroAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "KuroAuthError";
  }
}

/** Builds the right error for a failed Guide Server call that was sent with our token. */
function guideFailure(data: any, res: Response, fallback: string): Error {
  const message: string = data?.message || fallback;
  const rejected =
    res.status === 401 ||
    res.status === 403 ||
    data?.code === 401 ||
    data?.code === 403 ||
    /token|unauthori[sz]ed|not logged|login (expired|required)|expired/i.test(message);
  return rejected ? new KuroAuthError(message) : new Error(message);
}

const DEFAULT_ROSTER_CONCURRENCY = 4;
const RETRY_DELAY_MS = 400;
const RATE_LIMIT_BACKOFF_MS = 1200;

// Effective concurrency is lowered to this value for the rest of a sync after
// the first HTTP 429. This is intentionally conservative on the Hobby plan.
const RATE_LIMIT_CONCURRENCY = 2;

interface RosterRequestContext {
  concurrency: { value: number };
  active: { value: number };
}

class RetryableGuideError extends Error {
  readonly retryable: boolean;

  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "RetryableGuideError";
    this.retryable = retryable;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Tiny concurrency pool: preserves input order in output while running a
 * bounded number of async tasks at once.
 */
async function mapWithConcurrency<T, R>(
  items: T[],
  context: RosterRequestContext,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const initialLimit = Math.max(1, Math.min(context.concurrency.value, items.length));

  async function runner(): Promise<void> {
    while (true) {
      if (nextIndex >= items.length) return;
      // Claim the item before waiting so a lowered concurrency cannot leave a
      // reserved slot unmatched when runners reach the end of the queue.
      const index = nextIndex++;
      await waitForSlot(context);
      try {
        results[index] = await worker(items[index], index);
      } finally {
        releaseSlot(context);
      }
    }
  }

  await Promise.all(Array.from({ length: initialLimit }, () => runner()));
  return results;
}

async function waitForSlot(context: RosterRequestContext): Promise<void> {
  while (context.active.value >= context.concurrency.value) {
    await sleep(25);
  }
  context.active.value++;
}

function releaseSlot(context: RosterRequestContext): void {
  context.active.value = Math.max(0, context.active.value - 1);
}

async function fetchGuideWithRetry(
  url: string,
  headers: Record<string, string>,
  context: RosterRequestContext
): Promise<any> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { headers });
    } catch (err) {
      if (attempt === 0) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw new RetryableGuideError(err instanceof Error ? err.message : "Guide request failed", false);
    }

    if (res.status === 429) {
      context.concurrency.value = Math.min(context.concurrency.value, RATE_LIMIT_CONCURRENCY);
      if (attempt === 0) {
        await sleep(RATE_LIMIT_BACKOFF_MS);
        continue;
      }
      throw new RetryableGuideError("Guide server rate limit reached (HTTP 429).", false);
    }

    try {
      return await readGuideJson(res, "Check the deployment.");
    } catch (err) {
      if (attempt === 0) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw new RetryableGuideError(err instanceof Error ? err.message : "Invalid guide response", false);
    }
  }
  throw new RetryableGuideError("Guide request failed.", false);
}

interface CharacterGuideResult {
  fetchedKuroData: any;
  fetchedGrade: "SS" | "S" | "A" | "B" | "C" | "D" | undefined;
  detailSequence: number | undefined;
  detailResonancePreview: any;
  queriedOfficialDetail: boolean;
  failed: boolean;
}

async function fetchCharacterGuide(
  roleGbId: string,
  token: string,
  context: RosterRequestContext
): Promise<CharacterGuideResult> {
  const empty: CharacterGuideResult = {
    fetchedKuroData: undefined,
    fetchedGrade: undefined,
    detailSequence: undefined,
    detailResonancePreview: null,
    queriedOfficialDetail: false,
    failed: false,
  };

  try {
    const listJson = await fetchGuideWithRetry(
      `${GUIDE_BASE_URL}/introduction/list?roleGbId=${roleGbId}&_t=${Date.now()}`,
      { "x-token": token, "x-language": "en" },
      context
    );
    const guideList = Array.isArray(listJson.data) ? [...listJson.data] : [];
    guideList.sort((a: any, b: any) => (b.likeCount || 0) - (a.likeCount || 0));
    const topId = guideList[0]?.id;
    if (!topId) return empty;

    const infoJson = await fetchGuideWithRetry(
      `${GUIDE_BASE_URL}/introduction/info?roleGbId=${roleGbId}&id=${topId}&_t=${Date.now()}`,
      { "x-token": token, "x-language": "en" },
      context
    );
    const d = infoJson.data;
    if (!d) return { ...empty, queriedOfficialDetail: true };

    const result: CharacterGuideResult = {
      ...empty,
      queriedOfficialDetail: true,
      fetchedGrade: d.grade,
    };

    const hasWeapon = d.weapon?.current != null;
    const hasEchoSlots = (d.echo?.current?.echoAttributes || []).length > 0;
    const hasRealStats = d.roleAttribute?.items?.some(
      (i: any) => i.currentAmount && i.currentAmount !== "0" && i.currentAmount !== "0.0%"
    );
    const hasRealSkills = d.roleSkill?.addPointSequence?.some((s: any) => s.currentLevel > 0);
    const infoSequence = extractSequence(d);
    if (infoSequence !== undefined) result.detailSequence = infoSequence;
    if (d.roleResonance) {
      result.detailResonancePreview = {
        isFinished: d.roleResonance.isFinished,
        itemsCount: d.roleResonance.items?.length,
        acquiredCount: d.roleResonance.items?.filter((i: any) => i.isAcquired === true).length,
      };
    }
    const hasRealResonance = (infoSequence !== undefined && infoSequence > 0) || d.roleResonance?.isFinished === true;
    const hasAnyPlayerData = hasWeapon || hasEchoSlots || hasRealStats || hasRealSkills || hasRealResonance;

    if (hasAnyPlayerData) {
      result.fetchedKuroData = {
        grade: d.grade || undefined,
        sequence: infoSequence,
        weapon: hasWeapon
          ? {
              name: d.weapon.current.texts?.[0]?.name || d.weapon.current.name || "Weapon",
              star: d.weapon.current.star || 1,
              pictureUrl: d.weapon.current.pictureUrl,
            }
          : undefined,
        echo: hasEchoSlots
          ? {
              mainEchoName: d.echo.current.echoProps?.texts?.[0]?.name || "Echo",
              mainEchoCost: d.echo.current.echoProps?.cost || 4,
              mainEchoIcon: d.echo.current.echoProps?.pictureUrl,
              totalCost: d.echo.current.echoAttributes.reduce((acc: number, a: any) => acc + (a.cost || 0), 0),
              slots: d.echo.current.echoAttributes.map((a: any) => ({
                level: a.currentLevel ?? 0,
                cost: a.cost || 1,
                mainStat: a.attribute?.texts?.[0]?.name || "ATK%",
                subStat: a.attribute2?.texts?.[0]?.name || "ATK",
                isFinished: Boolean(a.isFinished),
              })),
              sonataSets: (d.echo.current.echoSetEffects || []).map((s: any) => ({
                name: s.texts?.[0]?.name || "Sonata",
                pieces: s.echoSet || 5,
                effect: s.texts?.[0]?.description || "",
                icon: s.pictureUrl,
              })),
            }
          : undefined,
        stats: hasRealStats
          ? d.roleAttribute.items.map((i: any) => ({
              name: i.texts?.[0]?.name || "Stat",
              current: i.currentAmount || "0",
              recommended: `→${i.recommendAmount || "0"}`,
              isFinished: Boolean(i.isFinished),
              icon: i.pictureUrl,
            }))
          : undefined,
        skills: hasRealSkills
          ? d.roleSkill.addPointSequence.map((s: any) => ({
              name: s.texts?.[0]?.name || "Skill",
              type: s.skillType?.texts?.[0]?.name || "Normal Attack",
              currentLevel: s.currentLevel || 0,
              recommendLevel: s.recommendLevel || 10,
              icon: s.pictureUrl,
              description: s.description,
            }))
          : undefined,
      };
    }
    return result;
  } catch {
    return { ...empty, failed: true };
  }
}

const CHANNEL_ID = "18";

export interface KuroPlayerRecord {
  playerId: number | null;
  playerName: string | null;
  serverId: string;
  serverName: string;
  level?: number;
}

export interface KuroAvatarRecord {
  roleGbId: string;
  star: number;
  isAcquired: boolean;
  mayRoleGbId: string | null;
  roleStatus: number;
  cardPictureUrl: string;
  illustrationPictureUrl: string;
  chainUnlockNum?: number;
  chain?: number;
  activeChainNum?: number;
  resonantChainUnlockNum?: number;
  texts: {
    language: string;
    name: string;
    skillDisplay: string;
  }[];
  element: {
    gbId: string;
    pictureUrl: string;
    secondPictureUrl: string | null;
  };
}

export interface KuroSyncResult {
  player: KuroPlayerRecord;
  acquiredCount: number;
  newlyAddedCount: number;
  totalCatalogCount: number;
  characters: {
    name: string;
    isAcquired: boolean;
    star: number;
  }[];
  syncedCount: number;
  failedCount: number;
  attemptedCount: number;
}

/**
 * Kuro Games H5SDK Password Obfuscation Algorithm
 * Decompiled verbatim from /pro/h5sdk/assets/index-5dabe3e3.js
 */
function shuffle(t: string[], n: number): string[] {
  let o: string;
  for (
    let a = n;
    a < t.length &&
    ((o = t[a]), (t[a] = t[a + 2]), (t[a + 2] = o), !(a + 6 >= t.length));
    a += 4
  );
  return t;
}

export function encodeKuroPassword(password: string): string {
  const o = btoa(password).split("");
  shuffle(o, 0);
  shuffle(o, 1);
  return o.join("");
}

function getDeviceNum(): string {
  const storageKey = "kuro_sdk_device_num";
  let dev = localStorage.getItem(storageKey);
  if (!dev) {
    dev = "ww_" + Math.random().toString(36).substring(2) + Date.now().toString(36);
    localStorage.setItem(storageKey, dev);
  }
  return dev;
}

function toSequenceValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    // A valid resonance chain sequence in WuWa is strictly 0 to 6.
    // Values >= 1000 (such as 10023, 10024) are Kuro internal catalog/sort IDs, not sequence counts.
    if (value >= 0 && value <= 6) {
      return Math.round(value);
    }
    return undefined;
  }
  if (typeof value === "string" && value.trim() !== "" && !Number.isNaN(Number(value))) {
    const num = Number(value);
    if (num >= 0 && num <= 6) {
      return Math.round(num);
    }
    return undefined;
  }
  return undefined;
}

function extractFromChainArray(arr: unknown[]): number | undefined {
  if (!Array.isArray(arr) || arr.length === 0) return undefined;

  const hasFlags = arr.some((c) => {
    if (!c || typeof c !== "object") return false;
    const r = c as Record<string, unknown>;
    return (
      "isAcquired" in r ||
      "acquired" in r ||
      "isUnlock" in r ||
      "unlocked" in r ||
      "unlock" in r ||
      "isLock" in r ||
      "lock" in r ||
      "is_locked" in r
    );
  });

  if (!hasFlags) return undefined;

  const unlocked = arr.filter((c) => {
    if (!c || typeof c !== "object") return false;
    const r = c as Record<string, unknown>;
    if (r.isLock === true || r.lock === true || r.is_locked === true) return false;
    if (r.isAcquired === false || r.acquired === false) return false;
    if (r.isUnlock === false || r.unlocked === false || r.unlock === false) return false;

    if (r.isLock === false || r.lock === false || r.is_locked === false) return true;
    if (r.isAcquired === true || r.acquired === true) return true;
    if (r.isUnlock === true || r.unlocked === true || r.unlock === true) return true;
    return false;
  });

  let maxSeq = 0;
  for (const item of unlocked) {
    if (item && typeof item === "object") {
      const r = item as Record<string, unknown>;
      const seq = toSequenceValue(r.resonanceSequence ?? r.sequence ?? r.seq);
      if (seq !== undefined && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  const count = Math.max(unlocked.length, maxSeq);
  return Math.max(0, Math.min(6, count));
}

function extractSequence(payload: unknown, depth = 0): number | undefined {
  if (!payload || typeof payload !== "object" || depth > 5) return undefined;
  const obj = payload as Record<string, unknown>;

  // 1. Direct explicit numeric fields (strictly 0..6)
  const directKeys = [
    "chainUnlockNum",
    "activeChainNum",
    "resonantChainUnlockNum",
    "chain",
    "unlockNum",
    "resonanceUnlockNum",
    "chainNum",
  ];
  for (const key of directKeys) {
    const value = toSequenceValue(obj[key]);
    if (value !== undefined) return value;
  }

  // 2. Official Kuro guide structure: roleResonance / resonance / resonanceChain
  for (const rk of ["roleResonance", "resonance", "resonanceChain", "roleResonances"]) {
    const resObj = obj[rk];
    if (resObj && typeof resObj === "object") {
      const rr = resObj as Record<string, unknown>;
      for (const key of directKeys) {
        const val = toSequenceValue(rr[key]);
        if (val !== undefined) return val;
      }
      if (rr.isFinished === true && Array.isArray(rr.items) && rr.items.length >= 6) {
        return 6;
      }
      if (Array.isArray(rr.items)) {
        const fromItems = extractFromChainArray(rr.items);
        if (fromItems !== undefined) return fromItems;
      }
      if (Array.isArray(resObj)) {
        const fromArr = extractFromChainArray(resObj);
        if (fromArr !== undefined) return fromArr;
      }
    }
  }

  // 3. Array fields on current object
  const arrayKeys = [
    "items",
    "chainList",
    "roleChainList",
    "resonantChainList",
    "chains",
    "roleChains",
    "resonanceList",
    "resonanceItems",
  ];
  for (const key of arrayKeys) {
    const arr = obj[key];
    if (Array.isArray(arr) && arr.length > 0) {
      const fromArr = extractFromChainArray(arr);
      if (fromArr !== undefined) return fromArr;
    }
  }

  // 4. Recursive descent into common nested containers
  const containerKeys = [
    "roleResonance",
    "resonance",
    "resonanceChain",
    "role",
    "roleInfo",
    "avatar",
    "data",
    "current",
    "roleDetail",
    "base",
    "roleBaseInfo",
  ];
  for (const key of containerKeys) {
    const nested = obj[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const value = extractSequence(nested, depth + 1);
      if (value !== undefined) return value;
    }
  }

  return undefined;
}



export const kuroSyncService = {
  /**
   * Phase 1: Login with Email & Password through Kuro's official SDK
   */
  async loginWithEmail(email: string, rawPassword: string): Promise<{ token: string; cUid: string; cName: string }> {
    const deviceNum = getDeviceNum();

    // 1. Sys Conf bootstrap
    const confParams = new URLSearchParams({
      redirect_uri: "1",
      __e__: "1",
      pack_mark: "1",
      platform: "h5",
      version: "2.3.0",
      sdkVersion: "2.3.0",
      deviceNum,
      projectId: PROJECT_ID,
      productId: PRODUCT_ID,
      pkg: "com.kurogame.wutheringwaves.global.sign",
      channelId: CHANNEL_ID,
    });

    try {
      await fetch(`${SDK_BASE_URL}/v2/sys/conf.lg`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Kr-Ver": "2.3.0",
          "Origin": "https://sdk-prod-cdn-aws.kurogame-service.com",
        },
        body: confParams.toString(),
      });
    } catch {
      // conf is advisory bootstrap, continue even if network warns
    }

    // 2. Email & Password Login
    const loginParams = new URLSearchParams({
      redirect_uri: "1",
      __e__: "1",
      pack_mark: "1",
      platform: "h5",
      version: "2.3.0",
      sdkVersion: "2.3.0",
      deviceNum,
      response_type: "code",
      email: email.trim(),
      password: encodeKuroPassword(rawPassword),
      projectId: PROJECT_ID,
      productId: PRODUCT_ID,
      client_id: CLIENT_ID,
      channelId: CHANNEL_ID,
    });

    const loginRes = await fetch(`${SDK_BASE_URL}/v2/login/emailPwd.lg`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Kr-Ver": "2.3.0",
        "Origin": "https://sdk-prod-cdn-aws.kurogame-service.com",
        "Accept-Language": "en",
      },
      body: loginParams.toString(),
    });

    const loginData = await loginRes.json();
    if (loginData.code !== 0) {
      throw new Error(loginData.msg || "Kuro Games login failed. Please check your email and password.");
    }

    const code = loginData.data?.code;
    const cuid = loginData.data?.cuid || loginData.data?.id;
    const username = loginData.data?.username || loginData.data?.email || "Rover";

    if (!code) {
      throw new Error("Authorization code not returned from Kuro SDK.");
    }

    // 3. Trade code for SDK access token
    const tokenParams = new URLSearchParams({
      redirect_uri: "1",
      __e__: "1",
      pack_mark: "1",
      platform: "h5",
      version: "2.3.0",
      sdkVersion: "2.3.0",
      deviceNum,
      response_type: "code",
      grant_type: "authorization_code",
      code,
      projectId: PROJECT_ID,
      productId: PRODUCT_ID,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      channelId: CHANNEL_ID,
    });

    const tokenRes = await fetch(`${SDK_BASE_URL}/v2/auth/getToken.lg`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Kr-Ver": "2.3.0",
        "Origin": "https://sdk-prod-cdn-aws.kurogame-service.com",
        "Accept-Language": "en",
      },
      body: tokenParams.toString(),
    });

    const tokenData = await tokenRes.json();
    if (tokenData.code !== 0) {
      throw new Error(tokenData.msg || "Failed to exchange SDK token.");
    }

    const accessToken = tokenData.data?.access_token;
    if (!accessToken) {
      throw new Error("SDK access_token missing in response.");
    }

    // Phase 2: Exchange SDK Token with Guide Server
    const guideRes = await fetch(`${GUIDE_BASE_URL}/user/login/sdk`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Origin": "https://wuwaguide.kurogames.com",
      },
      body: JSON.stringify({
        cUid: String(cuid),
        cName: String(username),
        accessToken,
      }),
    });

    const guideData = await readGuideJson(guideRes, "Check the deployment.");
    if (guideData.code !== 200 || !guideData.data?.token) {
      throw new Error(guideData.message || "Failed to obtain Guide Server token.");
    }

    return {
      token: guideData.data.token,
      cUid: String(cuid),
      cName: String(username),
    };
  },

  /**
   * Phase 3.1: Fetch available game player accounts across all servers
   */
  async fetchPlayerList(token: string): Promise<KuroPlayerRecord[]> {
    const res = await fetch(`${GUIDE_BASE_URL}/user/player/list?_t=${Date.now()}`, {
      headers: {
        "x-token": token,
        "x-language": "en",
      },
    });

    const data = await readGuideJson(res, "Check the deployment.");
    if (data.code !== 200) {
      throw guideFailure(data, res, "Failed to fetch player account list.");
    }

    return (data.data || []).filter((p: KuroPlayerRecord) => p.playerId !== null);
  },

  /**
   * Phase 3.2: Confirm active player profile
   */
  async choosePlayer(token: string, playerId: number, serverId: string): Promise<any> {
    const res = await fetch(`${GUIDE_BASE_URL}/user/player/choose`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-token": token,
        "x-language": "en",
      },
      body: JSON.stringify({ playerId, serverId }),
    });

    const data = await readGuideJson(res, "Check the deployment.");
    if (data.code !== 200) {
      throw guideFailure(data, res, "Failed to choose active player.");
    }

    return data.data?.profile;
  },

  /**
   * Phase 3.3: Fetch the full authenticated character roster
   */
  async fetchRoster(token: string): Promise<KuroAvatarRecord[]> {
    const res = await fetch(`${GUIDE_BASE_URL}/role/avatar/list?_t=${Date.now()}`, {
      headers: {
        "x-token": token,
        "x-language": "en",
      },
    });

    const data = await readGuideJson(res, "Check the deployment.");
    if (data.code !== 200) {
      throw guideFailure(data, res, "Failed to fetch character roster.");
    }

    return data.data || [];
  },

  /**
   * Sync the fetched Kuro roster into the local IndexedDB account
   */
  async syncToAccount(
    player: KuroPlayerRecord,
    avatars: KuroAvatarRecord[],
    token?: string,
    onProgress?: (completed: number, total: number) => void
  ): Promise<KuroSyncResult> {
    const catalogCharacters = await catalogRepo.getCharacters();
    const existingInstances = await resonatorsRepo.getAll();
    const existingMap = new Map<string, ResonatorInstance>(
      existingInstances.map((r) => [r.characterId, r])
    );

    let acquiredCount = 0;
    let newlyAddedCount = 0;

    const characterStatusList: { name: string; isAcquired: boolean; star: number; chainUnlockNum?: number }[] = [];

    // Build a set of characterIds that the NEW Kuro account owns
    const newAccountCharIds = new Set<string>();
    for (const avatar of avatars) {
      if (!avatar.isAcquired) continue;
      const enText = avatar.texts?.find((t) => t.language === "en");
      const charName = enText?.name || "Unknown";
      const matchedCatalog = catalogCharacters.find((c) => {
        const cleanName = c.name.toLowerCase().replace(/[^a-z0-9]/g, "");
        const targetName = charName.toLowerCase().replace(/[^a-z0-9]/g, "");
        return cleanName === targetName || cleanName.includes(targetName) || targetName.includes(cleanName);
      });
      if (matchedCatalog) newAccountCharIds.add(matchedCatalog.id);
    }

    // Fetch per-character guide data with bounded parallelism. Results are
    // stored by input index so final ordering stays deterministic.
    const rosterContext: RosterRequestContext = {
      concurrency: { value: DEFAULT_ROSTER_CONCURRENCY },
      active: { value: 0 },
    };
    const acquiredAvatarIndices: number[] = [];
    for (let i = 0; i < avatars.length; i++) {
      if (!avatars[i].isAcquired) continue;
      const enText = avatars[i].texts?.find((t) => t.language === "en");
      const charName = enText?.name || "Unknown";
      const matchedCatalog = catalogCharacters.find((c) => {
        const cleanName = c.name.toLowerCase().replace(/[^a-z0-9]/g, "");
        const targetName = charName.toLowerCase().replace(/[^a-z0-9]/g, "");
        return cleanName === targetName || cleanName.includes(targetName) || targetName.includes(cleanName);
      });
      if (!matchedCatalog) continue;
      acquiredAvatarIndices.push(i);
    }

    let completedGuideCount = 0;
    const characterGuides = await mapWithConcurrency(acquiredAvatarIndices, rosterContext, async (avatarIndex) => {
      const avatar = avatars[avatarIndex];
      const result = token && avatar.roleGbId
        ? await fetchCharacterGuide(avatar.roleGbId, token, rosterContext)
        : {
            fetchedKuroData: undefined,
            fetchedGrade: undefined,
            detailSequence: undefined,
            detailResonancePreview: null,
            queriedOfficialDetail: false,
            failed: false,
          };
      completedGuideCount++;
      onProgress?.(completedGuideCount, acquiredAvatarIndices.length);
      return result;
    });

    // 1. Remove resonators that the new account does NOT own (replace, not merge)
    for (const existing of existingInstances) {
      if (!newAccountCharIds.has(existing.characterId)) {
        await resonatorsRepo.remove(existing.id);
      }
    }

    // 2. Update user profile
    await accountDb.profile.put({
      id: "me",
      nickname: player.playerName || "Rover",
      roverGender: "female",
      uid: String(player.playerId || ""),
      worldLevel: player.level ? Math.min(8, Math.floor(player.level / 10)) : 8,
      unionLevel: player.level || 70,
      createdAt: Date.now(),
    });

    // 3. Map and update character ownership
    let guideFailureCount = 0;
    for (let avatarIndex = 0; avatarIndex < avatars.length; avatarIndex++) {
      const avatar = avatars[avatarIndex];
      const enText = avatar.texts?.find((t) => t.language === "en");
      const charName = enText?.name || "Unknown";

      const sequence = extractSequence(avatar);
      characterStatusList.push({
        name: charName,
        isAcquired: Boolean(avatar.isAcquired),
        star: avatar.star,
        chainUnlockNum: sequence,
      });

      if (!avatar.isAcquired) continue;
      acquiredCount++;

      // Find corresponding catalog entry by name or slug
      const matchedCatalog = catalogCharacters.find((c) => {
        const cleanName = c.name.toLowerCase().replace(/[^a-z0-9]/g, "");
        const targetName = charName.toLowerCase().replace(/[^a-z0-9]/g, "");
        return cleanName === targetName || cleanName.includes(targetName) || targetName.includes(cleanName);
      });

      if (matchedCatalog) {
        const guideIndex = acquiredAvatarIndices.indexOf(avatarIndex);
        const prefetched = guideIndex >= 0 ? characterGuides[guideIndex] : undefined;
        const fetchedKuroData = prefetched?.fetchedKuroData;
        const fetchedGrade = prefetched?.fetchedGrade;
        const detailSequence = prefetched?.detailSequence;
        const detailResonancePreview = prefetched?.detailResonancePreview ?? null;
        const queriedOfficialDetail = Boolean(prefetched?.queriedOfficialDetail);
        const avatarSequence = extractSequence(avatar);
        if (prefetched?.failed) guideFailureCount++;

        const existing = existingMap.get(matchedCatalog.id);
        const autoStatus = getAutoBuildStatus(fetchedGrade);

        const detailDataSequence = extractSequence(fetchedKuroData);
        const syncedSequence =
          detailSequence ??
          detailDataSequence ??
          avatarSequence ??
          existing?.sequence ??
          0;

        if (import.meta.env.DEV) {
          const chainLike = (payload: unknown) => {
            if (!payload || typeof payload !== "object") return {};
            const out: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(payload as Record<string, unknown>)) {
              if (/chain|seq|reson|unlock|dupe/i.test(k)) out[k] = Array.isArray(v) ? `array(${v.length})` : v;
            }
            return out;
          };
          console.log("[KuroSync] sequence", {
            name: charName,
            roleGbId: avatar.roleGbId,
            avatar: avatarSequence,
            detail: detailSequence,
            info: detailDataSequence,
            existing: existing?.sequence,
            final: syncedSequence,
            queriedOfficialDetail,
            avatarChainFields: chainLike(avatar),
            roleResonancePreview: detailResonancePreview,
          });
        }
        const statusItem = characterStatusList.find((c) => c.name === charName);
        if (statusItem) {
          statusItem.chainUnlockNum = syncedSequence;
        }
        if (existing) {
          // Replace all synced fields — don't keep stale data from a previous account/sync
          const updates: Partial<ResonatorInstance> = {
            owned: true,
            sequence: syncedSequence,
            grade: fetchedGrade,
            kuroPlayerData: fetchedKuroData,
            buildStatus: autoStatus,
          };
          // Cleanse legacy artifact where player's Union Level was mistakenly assigned to resonator level
          if (player.level && existing.level === player.level) {
            updates.level = 1;
            updates.ascension = 0;
          }
          await resonatorsRepo.update(existing.id, updates);
          newlyAddedCount++;
        } else {
          await resonatorsRepo.claimOrAdd(matchedCatalog.id, {
            level: 1, // Individual Resonator levels are not tracked by Kuro's guide API; defaults to Level 1
            ascension: 0,
            sequence: syncedSequence,
            owned: true,
            grade: fetchedGrade,
            kuroPlayerData: fetchedKuroData,
            buildStatus: autoStatus,
            source: "user",
          });
          newlyAddedCount++;
        }
      }
    }

    // 3. Log Activity
    await activitiesRepo.log({
      type: "resonator_update",
      entityType: "resonator",
      entityId: String(player.playerId || "kuro_sync"),
      summary: `Synced with Kuro Games (${player.playerName} -> ${player.serverName}) -> synced ${acquiredCount - guideFailureCount} of ${acquiredCount} Resonators (${acquiredCount} acquired).`,
      source: "user",
    });

    return {
      player,
      acquiredCount,
      newlyAddedCount,
      totalCatalogCount: catalogCharacters.length,
      characters: characterStatusList,
      syncedCount: acquiredCount - guideFailureCount,
      failedCount: guideFailureCount,
      attemptedCount: acquiredCount,
    };
  },
};
