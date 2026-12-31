import fullResonators from "@/data/seed/full-resonators-catalog.json";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import { tagCatalogService } from "@/services/tagCatalogService";
import type { ElementType } from "@/domain/types";

/**
 * Hover previews for names in AI answers.
 *
 * `decorateMentions` wraps known Resonator and element names in the rendered answer HTML with a
 * <span data-mention="...">. The message component listens for hover on those spans and shows the
 * head icon (Resonators) or the element icon (elements) in a small popup.
 */

export type Mention =
  | { kind: "resonator"; label: string; head: string }
  | { kind: "element"; label: string; icon: string };

interface CatalogRow {
  name?: string;
  encoreHeadIcon?: string;
  cardPictureUrl?: string;
}

const mentions = new Map<string, Mention>();

function register(term: string, mention: Mention) {
  if (term && !mentions.has(term)) mentions.set(term, mention);
}

for (const r of fullResonators as unknown as CatalogRow[]) {
  if (!r.name) continue;
  const head = r.encoreHeadIcon || tagCatalogService.getAsset(r.name, "HeadIcon") || r.cardPictureUrl;
  if (!head) continue;
  const mention: Mention = { kind: "resonator", label: r.name, head };
  register(r.name, mention);
  // Models drop the colon: "Yangyang: Xuanling" is usually written "Yangyang Xuanling", "Rover: Aero" as "Rover Aero".
  if (r.name.includes(": ")) register(r.name.replace(": ", " "), mention);
  // "Yangyang: Xuanling" is also written as just "Xuanling", "Luuk Herssen" as "Luuk".
  if (r.name === "Yangyang: Xuanling") register("Xuanling", mention);
  if (r.name === "Luuk Herssen") register("Luuk", mention);
}

for (const element of Object.keys(ELEMENT_REMOTE_ICONS) as ElementType[]) {
  register(element, { kind: "element", label: element, icon: ELEMENT_REMOTE_ICONS[element] });
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Longest first so "Yangyang: Xuanling" wins over "Yangyang", and "Rover: Aero" over "Aero".
const terms = Array.from(mentions.keys()).sort((a, b) => b.length - a.length);

// Case-sensitive on purpose: names are capitalised, and "Lupa" must not match Indonesian "lupa".
// The trailing check keeps "Encore" from matching inside "Encore.moe".
const MENTION_RE = terms.length
  ? new RegExp(`(?<![A-Za-z0-9])(${terms.map(escapeRegex).join("|")})(?![A-Za-z0-9])(?!\\.[A-Za-z])`, "g")
  : null;

const SKIP_OPEN = /^<(a|code|button)\b/i;
const SKIP_CLOSE = /^<\/(a|code|button)>/i;

const MENTION_CLASS =
  "ai-mention cursor-help underline decoration-dotted decoration-[#ddbf61]/45 underline-offset-[3px] transition-colors hover:text-[#fceee3] hover:decoration-[#ddbf61]";

/** Wraps known names found in text nodes only. Tags, attributes, links and inline code are left alone. */
export function decorateMentions(html: string): string {
  if (!MENTION_RE) return html;
  let skipDepth = 0;
  return html
    .split(/(<[^>]*>)/)
    .map((part) => {
      if (part.startsWith("<")) {
        if (SKIP_OPEN.test(part)) skipDepth++;
        else if (SKIP_CLOSE.test(part)) skipDepth = Math.max(0, skipDepth - 1);
        return part;
      }
      if (skipDepth > 0 || !part) return part;
      return part.replace(
        MENTION_RE,
        (_m, name: string) => `<span class="${MENTION_CLASS}" data-mention="${name}">${name}</span>`
      );
    })
    .join("");
}

export function getMention(key: string | undefined): Mention | undefined {
  return key ? mentions.get(key) : undefined;
}
