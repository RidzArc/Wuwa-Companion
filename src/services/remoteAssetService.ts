import { assetsDb } from "@/data/db/assetsDb";
import type { ElementType } from "@/domain/types";
import fullResonators from "@/data/seed/full-resonators-catalog.json";
import fullEchoes from "@/data/seed/full-echoes-catalog.json";
import fullSonatas from "@/data/seed/full-sonata-catalog.json";

// API Endpoints
const PRIMARY_API_BASE = "https://api-v2.encore.moe/api/en";
const SECONDARY_API_BASE = "https://api.encore.moe/en";

// Standard Official Round Element Badges from Encore CDN
export const ELEMENT_REMOTE_ICONS: Record<ElementType, string> = {
  Aero: "https://api-v2.encore.moe/resource/Data/Game/Aki/UI/UIResources/Common/Image/IconElement/T_IconElementWind2.webp",
  Electro: "https://api-v2.encore.moe/resource/Data/Game/Aki/UI/UIResources/Common/Image/IconElement/T_IconElementThunder2.webp",
  Havoc: "https://api-v2.encore.moe/resource/Data/Game/Aki/UI/UIResources/Common/Image/IconElement/T_IconElementDark2.webp",
  Glacio: "https://api-v2.encore.moe/resource/Data/Game/Aki/UI/UIResources/Common/Image/IconElement/T_IconElementIce2.webp",
  Spectro: "https://api-v2.encore.moe/resource/Data/Game/Aki/UI/UIResources/Common/Image/IconElement/T_IconElementLight2.webp",
  Fusion: "https://api-v2.encore.moe/resource/Data/Game/Aki/UI/UIResources/Common/Image/IconElement/T_IconElementFire2.webp",
};

interface DynamicMediaCache {
  characters: Map<string, { roleGbId?: string; headIcon?: string; card?: string; portrait?: string }>;
  weapons: Map<string, string>;
  echoes: Map<string, string>;
  sonatas: Map<string, string>;
}

// In-memory lookup tables
const memoryCache: DynamicMediaCache = {
  characters: new Map(),
  weapons: new Map(),
  echoes: new Map(),
  sonatas: new Map(),
};

// Pre-fill memory cache from existing catalog seeds
for (const r of fullResonators) {
  const entry = {
    roleGbId: r.roleGbId,
    headIcon: (r as any).encoreHeadIcon,
    card: r.cardPictureUrl,
    portrait: r.illustrationPictureUrl || r.cardPictureUrl,
  };
  if (r.id) memoryCache.characters.set(r.id.toLowerCase(), entry);
  if (r.name) memoryCache.characters.set(r.name.toLowerCase().replace(/[^a-z0-9]/g, ""), entry);
  if (r.roleGbId) memoryCache.characters.set(`gbid:${r.roleGbId}`, entry);
}

for (const e of fullEchoes) {
  if (e.icon) {
    if (e.id) memoryCache.echoes.set(e.id.toLowerCase(), e.icon);
    if (e.name) memoryCache.echoes.set(e.name.toLowerCase().replace(/[^a-z0-9]/g, ""), e.icon);
  }
}

for (const s of fullSonatas) {
  if (s.icon) {
    if (s.key) memoryCache.sonatas.set(s.key.toLowerCase(), s.icon);
    if (s.name) memoryCache.sonatas.set(s.name.toLowerCase().replace(/[^a-z0-9]/g, ""), s.icon);
  }
}

let isIndexFetching = false;
let hasLoadedIndexedDBCache = false;

async function fetchFromEncoreWithFallback<T>(path: string): Promise<T | null> {
  // 1. Try primary API (api-v2)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${PRIMARY_API_BASE}/${path}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timer);
    if (res.ok) {
      return (await res.json()) as T;
    }
  } catch {
    // Primary timed out or errored, proceed to fallback
  }

  // 2. Try secondary API (api.encore.moe)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${SECONDARY_API_BASE}/${path}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timer);
    if (res.ok) {
      return (await res.json()) as T;
    }
  } catch {
    // Both failed
  }

  return null;
}

export const remoteAssetService = {
  /**
   * Initializes or refreshes dynamic indices in background if unknown characters/items are encountered
   */
  async ensureIndexLoaded(): Promise<void> {
    if (hasLoadedIndexedDBCache || isIndexFetching) return;
    try {
      hasLoadedIndexedDBCache = true;
      const cached = await assetsDb.assetMeta.get("remote_media_index");
      if (cached?.value && typeof cached.value === "object") {
        const val = cached.value as any;
        if (Array.isArray(val.characters)) {
          for (const c of val.characters) {
            memoryCache.characters.set(c.key, c.data);
          }
        }
        if (Array.isArray(val.weapons)) {
          for (const w of val.weapons) {
            memoryCache.weapons.set(w.key, w.url);
          }
        }
        if (Array.isArray(val.echoes)) {
          for (const e of val.echoes) {
            memoryCache.echoes.set(e.key, e.url);
          }
        }
      }
    } catch {
      // IndexedDB meta read advisory
    }
  },

  /**
   * Fetches latest characters/weapons from Encore.moe API and updates cache
   */
  async syncLiveCatalogMedia(): Promise<void> {
    if (isIndexFetching) return;
    isIndexFetching = true;
    try {
      const [charData, weaponData] = await Promise.all([
        fetchFromEncoreWithFallback<{ roleList: any[] }>("character"),
        fetchFromEncoreWithFallback<{ weapons: any[] }>("weapon"),
      ]);

      if (charData?.roleList) {
        for (const c of charData.roleList) {
          const cleanName = c.Name ? c.Name.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
          const entry = {
            roleGbId: String(c.Id),
            headIcon: c.RoleHeadIcon,
          };
          if (cleanName) memoryCache.characters.set(cleanName, entry);
          if (c.Id) memoryCache.characters.set(`gbid:${c.Id}`, entry);
        }
      }

      if (weaponData?.weapons) {
        for (const w of weaponData.weapons) {
          const cleanName = w.Name ? w.Name.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
          if (cleanName && w.Icon) {
            memoryCache.weapons.set(cleanName, w.Icon);
            memoryCache.weapons.set(`weapon:${w.Id}`, w.Icon);
          }
        }
      }

      // Persist in IndexedDB meta
      const charArr: { key: string; data: any }[] = [];
      memoryCache.characters.forEach((data, key) => charArr.push({ key, data }));
      const weaponArr: { key: string; url: string }[] = [];
      memoryCache.weapons.forEach((url, key) => weaponArr.push({ key, url }));

      await assetsDb.assetMeta.put({
        key: "remote_media_index",
        value: {
          characters: charArr,
          weapons: weaponArr,
          updatedAt: Date.now(),
        },
      });
    } catch {
      // Network advisory
    } finally {
      isIndexFetching = false;
    }
  },

  /**
   * Resolve online media URL for a Resonator
   * Priorities:
   * 1. Official Kuro Illustration/Splash art (if requested for cover or high-res display)
   * 2. Official Kuro Card art
   * 3. Encore.moe Head Icon / Portrait
   */
  async resolveResonatorUrl({
    catalogId,
    name,
    roleGbId,
    slot = "portrait",
  }: {
    catalogId?: string;
    name?: string;
    roleGbId?: string;
    slot?: "portrait" | "icon" | "cover" | "splash" | "element";
  }): Promise<string | undefined> {
    await this.ensureIndexLoaded();

    const cleanName = name ? name.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
    const cleanId = catalogId ? catalogId.toLowerCase() : "";

    const cached =
      (cleanId ? memoryCache.characters.get(cleanId) : undefined) ||
      (cleanName ? memoryCache.characters.get(cleanName) : undefined) ||
      (roleGbId ? memoryCache.characters.get(`gbid:${roleGbId}`) : undefined);

    if (slot === "splash") {
      // Half-body splash illustration only; never a head icon or banner.
      return cached?.portrait;
    }

    if (slot === "cover") {
      // `portrait` here is illustrationPictureUrl (falls back to the card art in the seed).
      return cached?.portrait || cached?.card || cached?.headIcon;
    }

    if (slot === "icon") {
      // Head Icon only. Never substitute card or splash art here; when there is no
      // official head icon, the asset resolver falls back to TAG's HeadIcon.
      return cached?.headIcon;
    }

    // Default portrait slot: prioritize card art, then splash, then head icon
    return cached?.card || cached?.portrait || cached?.headIcon;
  },

  /**
   * Resolve online media URL for an Echo
   */
  async resolveEchoUrl({
    catalogId,
    name,
  }: {
    catalogId?: string;
    name?: string;
  }): Promise<string | undefined> {
    await this.ensureIndexLoaded();

    const cleanId = catalogId ? catalogId.toLowerCase() : "";
    const cleanName = name ? name.toLowerCase().replace(/[^a-z0-9]/g, "") : "";

    return (
      (cleanId && memoryCache.echoes.get(cleanId)) ||
      (cleanName && memoryCache.echoes.get(cleanName))
    );
  },

  /**
   * Resolve online media URL for a Weapon
   */
  async resolveWeaponUrl({
    id,
    name,
  }: {
    id?: string;
    name?: string;
  }): Promise<string | undefined> {
    await this.ensureIndexLoaded();

    const cleanId = id ? id.toLowerCase() : "";
    const cleanName = name ? name.toLowerCase().replace(/[^a-z0-9]/g, "") : "";

    let url =
      (cleanId && memoryCache.weapons.get(cleanId)) ||
      (cleanName && memoryCache.weapons.get(cleanName));

    if (!url && (name || id)) {
      // Lazy fetch weapons from Encore.moe
      await this.syncLiveCatalogMedia();
      url =
        (cleanId && memoryCache.weapons.get(cleanId)) ||
        (cleanName && memoryCache.weapons.get(cleanName));
    }

    return url;
  },

  /**
   * Resolve Element round icon directly from Encore CDN
   */
  resolveElementIcon(element: ElementType): string {
    return ELEMENT_REMOTE_ICONS[element] || ELEMENT_REMOTE_ICONS.Spectro;
  },

  /**
   * Resolve Sonata icon directly from Encore CDN
   */
  resolveSonataIcon(nameOrKey: string): string | undefined {
    const clean = nameOrKey.toLowerCase().replace(/[^a-z0-9]/g, "");
    return memoryCache.sonatas.get(clean);
  },
};
