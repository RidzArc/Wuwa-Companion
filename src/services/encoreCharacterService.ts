export interface EncoreCharacterProperty {
  Icon?: string;
  Name?: string;
  BaseValue?: number;
  GrowthValues?: Array<{ growthId: number; level: number; value: number | string }>;
}

export interface EncoreSkillAttribute {
  Name?: string;
  Values?: string[];
}

export interface EncoreSkill {
  SkillId?: number;
  SkillType?: number;
  SkillName?: string;
  SkillDescribe?: string;
  Icon?: string;
  SkillAttributes?: EncoreSkillAttribute[];
}

export interface EncoreResonantChain {
  Id?: number;
  GroupIndex?: number;
  NodeName?: string;
  AttributesDescription?: string;
  NodeIcon?: string;
}

export interface EncoreBreach {
  BreachLevel?: number;
  MaxLevel?: number;
  BreachConsume?: Array<{ Key?: number; Value?: number; Name?: string; Icon?: string }>;
  Items?: Array<{ Key?: number; Value?: number; Name?: string; Icon?: string }>;
}

export interface EncoreStory {
  Id?: number;
  Sort?: number;
  Title?: string;
  Content?: string;
}

export interface EncoreWord {
  Id?: number;
  Title?: string;
  Content?: string;
  Type?: number;
  IsOwn?: boolean;
}

export interface EncoreSkin {
  Id?: number;
  Name?: string;
  RoleStand?: string;
  PreviewRoleCard?: string;
}

export interface EncoreFavorRole {
  Birthday?: string | { Content?: string };
  Sex?: string | { Content?: string };
  Gender?: string | { Content?: string };
  BirthPlace?: string | { Content?: string };
  Country?: string | { Content?: string };
  Influence?: string | { Content?: string };
  CVNameCn?: string | { Content?: string };
  CVNameJp?: string | { Content?: string };
  CVNameKo?: string | { Content?: string };
  CVNameEn?: string | { Content?: string };
  Info?: string | { Content?: string };
}

export interface EncoreCharacterDetail {
  Id: number;
  Name: string | { Title?: string; Content?: string };
  NickName?: string | { Title?: string; Content?: string };
  Introduction?: string;
  Tag?: string[];
  RolePortrait?: string;
  Card?: string;
  FormationRoleCard?: string;
  RoleHeadIcon?: string;
  RoleHeadIconLarge?: string;
  RoleStand?: string;
  QualityName?: string;
  QualityId?: number;
  ElementName?: string;
  ElementIcon?: string;
  WeaponTypeName?: string;
  WeaponTypeIcon?: string;
  Birthday?: string;
  Sex?: string;
  Gender?: string;
  BirthPlace?: string;
  Birthplace?: string;
  Country?: string;
  Affiliation?: string;
  CvNameEn?: string;
  CvNameJp?: string;
  CvNameCn?: string;
  CvNameKo?: string;
  Tags?: Array<{ Name?: string; Icon?: string; TagName?: string; TagIcon?: string; TagNameColor?: string; TagDesc?: string }>;
  Properties?: EncoreCharacterProperty[];
  Skills?: EncoreSkill[];
  ResonantChain?: EncoreResonantChain[];
  Breaches?: EncoreBreach[];
  Stories?: EncoreStory[];
  Words?: EncoreWord[];
  Skins?: EncoreSkin[];
  favorRole?: EncoreFavorRole;
}

const PRIMARY_API_BASE = "https://api-v2.encore.moe/api/en";
const SECONDARY_API_BASE = "https://api.encore.moe/en";

const detailCache = new Map<string, EncoreCharacterDetail>();
const inflight = new Map<string, Promise<EncoreCharacterDetail | null>>();

async function fetchFromEncoreWithFallback<T>(path: string): Promise<T | null> {
  for (const base of [PRIMARY_API_BASE, SECONDARY_API_BASE]) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${base}/${path}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      clearTimeout(timer);
      if (res.ok) return (await res.json()) as T;
    } catch {
      // try next
    }
  }
  return null;
}

function normalizeName(name: unknown): string {
  if (typeof name === "string") return name;
  if (name && typeof name === "object" && "Content" in (name as any)) {
    return String((name as any).Content || "");
  }
  return "";
}

export function getEncoreCharacterName(detail: EncoreCharacterDetail | null | undefined): string {
  return normalizeName(detail?.Name);
}

/** Synchronous cache lookup: the detail if this character was already fetched this session, otherwise null. */
export function peekEncoreCharacterDetail(id: string | number | undefined): EncoreCharacterDetail | null {
  if (id === undefined || id === null || id === "") return null;
  return detailCache.get(String(id)) ?? null;
}

export async function getEncoreCharacterDetail(id: string | number): Promise<EncoreCharacterDetail | null> {
  const key = String(id);
  if (detailCache.has(key)) return detailCache.get(key)!;
  if (inflight.has(key)) return inflight.get(key)!;

  const promise = (async () => {
    const data = await fetchFromEncoreWithFallback<EncoreCharacterDetail>(`character/${encodeURIComponent(key)}`);
    if (data && data.Id) {
      detailCache.set(key, data);
      return data;
    }
    return null;
  })();

  inflight.set(key, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(key);
  }
}
