import { useMemo } from "react";

import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { CharacterCatalogItem } from "@/domain/types";
import type { EncoreCharacterDetail } from "@/services/encoreCharacterService";
import { getEncoreCharacterName } from "@/services/encoreCharacterService";

interface ResonatorDetailTabProps {
  catalogItem: CharacterCatalogItem;
  encoreDetail: EncoreCharacterDetail | null;
  loading: boolean;
  /** Hide the built-in portrait column (the Resonator stage already shows the character). */
  hidePortrait?: boolean;
}

function stripHtml(value: unknown): string {
  if (value == null) return "";
  let text = "";
  if (typeof value === "string") text = value;
  else if (typeof value === "number" || typeof value === "boolean") text = String(value);
  else if (Array.isArray(value)) text = value.map(stripHtml).filter(Boolean).join("\n");
  else if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.Content === "string") text = obj.Content;
    else if (typeof obj.Title === "string") text = obj.Title;
    else if (typeof obj.Name === "string") text = obj.Name;
  }
  if (!text) return "";
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function toResourceUrl(path?: string): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/Game/") ? `/Data${path}` : path;
  return `https://api-v2.encore.moe/resource${normalized.startsWith("/") ? normalized : `/${normalized}`}`;
}

export function ResonatorDetailTab({ catalogItem, encoreDetail, loading, hidePortrait = false }: ResonatorDetailTabProps) {
  const name = getEncoreCharacterName(encoreDetail) || catalogItem.name;
  const skin = encoreDetail?.Skins?.[0];

  const tags = useMemo(() => {
    const raw = encoreDetail?.Tags || [];
    return raw
      .map((t) => ({
        name: (t.Name || t.TagName || "").trim(),
        icon: toResourceUrl(t.Icon || t.TagIcon),
      }))
      .filter((t) => t.name.length > 0);
  }, [encoreDetail]);

  const portraitImage =
    encoreDetail?.RolePortrait ||
    skin?.PreviewRoleCard ||
    encoreDetail?.FormationRoleCard ||
    encoreDetail?.Card ||
    catalogItem.illustrationPictureUrl ||
    catalogItem.cardPictureUrl ||
    catalogItem.encoreHeadIcon ||
    "";

  const infoRows = useMemo(() => {
    const d = encoreDetail;
    if (!d) return [] as Array<{ label: string; value: string }>;
    const f = d.favorRole;
    const rows: Array<{ label: string; value: string }> = [];
    const add = (label: string, ...values: unknown[]) => {
      for (const value of values) {
        const v = stripHtml(value);
        if (v) {
          rows.push({ label, value: v });
          return;
        }
      }
    };
    add("Birthday", f?.Birthday, d.Birthday);
    add("Gender", f?.Gender, f?.Sex, d.Gender, d.Sex);
    add("Birthplace", f?.BirthPlace, d.BirthPlace, d.Birthplace);
    add("Affiliation", f?.Influence, f?.Country, d.Affiliation, d.Country);
    add("Weapon Type", d.WeaponTypeName);
    add("EN CV", f?.CVNameEn, d.CvNameEn);
    add("JP CV", f?.CVNameJp, d.CvNameJp);
    add("CN CV", f?.CVNameCn, d.CvNameCn);
    add("KO CV", f?.CVNameKo, d.CvNameKo);
    return rows;
  }, [encoreDetail]);

  if (loading) {
    return (
      <Card className="border-[#383832] bg-[#1B1B19]">
        <CardContent className="py-10 text-center text-sm text-[#C1B9AE]">Loading Encore.moe character details...</CardContent>
      </Card>
    );
  }

  if (!encoreDetail) {
    return (
      <Card className="border-[#383832] bg-[#1B1B19]">
        <CardContent className="py-10 text-center space-y-2">
          <p className="text-sm text-[#FCEEE3] font-semibold">Detail data unavailable</p>
          <p className="text-xs text-[#C1B9AE]">Could not load Encore.moe details for this resonator.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-[#383832] bg-[#1B1B19] overflow-hidden">
      <CardContent className="p-0">
        <div className={hidePortrait ? "grid grid-cols-1 gap-0" : "grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-0"}>
          {!hidePortrait && (
            <div className="bg-[#0f0f0e] border-b lg:border-b-0 lg:border-r border-[#383832] p-0">
              <div className="relative min-h-[420px] lg:min-h-[560px] h-full overflow-hidden flex items-center justify-center">
                {portraitImage ? (
                  <img
                    src={portraitImage}
                    alt={name}
                    className="block h-full w-full object-contain"
                    loading="lazy"
                    onError={(e) => {
                      const img = e.currentTarget;
                      const fallback = catalogItem.illustrationPictureUrl || catalogItem.cardPictureUrl || catalogItem.encoreHeadIcon || "";
                      if (fallback && img.src !== fallback) img.src = fallback;
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#929290] text-sm">No portrait</div>
                )}
              </div>
            </div>
          )}

          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-2xl font-bold text-[#FCEEE3]">{name}</h2>
                  {encoreDetail.ElementIcon ? (
                    <img src={toResourceUrl(encoreDetail.ElementIcon) || ""} alt={encoreDetail.ElementName || "Element"} className="h-6 w-6 object-contain" loading="lazy" />
                  ) : null}
                </div>
                <p className="text-sm text-[#C1B9AE] leading-relaxed">{stripHtml(encoreDetail.Introduction) || "No introduction available."}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {encoreDetail.ElementName && <Badge variant="default">{encoreDetail.ElementName}</Badge>}
              {encoreDetail.WeaponTypeName && <Badge variant="default">{encoreDetail.WeaponTypeName}</Badge>}
            </div>

            {tags.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-semibold text-[#C1B9AE] uppercase tracking-wide">Tags</p>
                <div className="flex flex-wrap gap-2">
                  {tags.map((t, i) => (
                    <div key={`${t.name}-${i}`} className="inline-flex items-center gap-1.5 border border-[#383832] bg-[#0f0f0e] px-2 py-1">
                      {t.icon ? <img src={t.icon} alt="" className="h-4 w-4 object-contain" loading="lazy" /> : null}
                      <span className="text-[11px] text-[#FCEEE3]">{t.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-semibold text-[#C1B9AE] uppercase tracking-wide">Info</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(infoRows.length > 0 ? infoRows : [
                  { label: "Birthday", value: "-" },
                  { label: "Gender", value: "-" },
                  { label: "Birthplace", value: "-" },
                  { label: "Affiliation", value: "-" },
                  { label: "Weapon Type", value: encoreDetail.WeaponTypeName || "-" },
                ]).map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-2 border border-[#383832]/60 bg-[#0f0f0e] px-3 py-2">
                    <span className="text-xs text-[#C1B9AE]">{row.label}</span>
                    <span className="text-[11px] text-[#FCEEE3] text-right">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
