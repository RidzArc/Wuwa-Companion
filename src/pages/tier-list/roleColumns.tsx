import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, HandHelping, Shuffle, Swords } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AssetImage } from "@/components/domain/AssetImage";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import type { PrydwenRole } from "@/domain/prydwen";
import type { ElementType } from "@/domain/types";
import { cn } from "@/lib/cn";

/**
 * Prydwen sorts every tier into three columns: DPS, Hybrid and Support.
 * Both the Tier List and the Value Tier List use this file so the two pages group the same way.
 */

export type RoleColumn = "dps" | "hybrid" | "support";

export const ROLE_COLUMNS: { id: RoleColumn; label: string; Icon: LucideIcon }[] = [
  { id: "dps", label: "DPS", Icon: Swords },
  { id: "hybrid", label: "Hybrid", Icon: Shuffle },
  { id: "support", label: "Support", Icon: HandHelping },
];

const ROLE_META = Object.fromEntries(ROLE_COLUMNS.map((r) => [r.id, r])) as Record<
  RoleColumn,
  (typeof ROLE_COLUMNS)[number]
>;

/** Main DPS and Sub DPS both live in Prydwen's DPS column. */
export function roleToColumn(role: PrydwenRole | undefined): RoleColumn {
  if (role === "support") return "support";
  if (role === "hybrid") return "hybrid";
  return "dps";
}

export function emptyRoleGroups<T>(): Record<RoleColumn, T[]> {
  return { dps: [], hybrid: [], support: [] };
}

export function guidePath(characterId: string) {
  return `/resonators/${characterId.replace(/^resonator:/, "")}`;
}

/** Tile grid used inside a role column. Fills the column, so a single-role view gets wider tiles. */
export const TILE_GRID = "grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-x-3 gap-y-4";

/**
 * Role columns only sit side by side from xl up. Below that the three groups stack, each with
 * its own small heading, because three narrow columns next to the sidebar are unreadable.
 */
const COLUMNS_CLASS = "xl:grid-cols-[repeat(var(--cols),minmax(0,1fr))]";

function colStyle(count: number): CSSProperties {
  return { "--cols": count } as CSSProperties;
}

function cellClass(index: number) {
  return index > 0 ? "xl:border-l xl:border-[#383832] xl:pl-5" : "";
}

/* ------------------------------------------------------------ primitives */

export function OwnedBadge() {
  return (
    <span
      title="In your roster"
      className="flex h-4 w-4 items-center justify-center bg-[#70c99b] text-[#0f0f0e]"
      aria-label="Owned"
    >
      <Check className="h-3 w-3" strokeWidth={3} />
    </span>
  );
}

interface PortraitTileProps {
  characterId: string;
  name: string;
  element: ElementType;
  rarity: number;
  owned: boolean;
  title?: string;
  /** Short gold label, e.g. the recommended sequence "S0". */
  tag?: ReactNode;
  /** Muted label next to the tag. */
  sub?: ReactNode;
}

/** Compact portrait tile: built for scanning a whole tier at a glance. */
export function PortraitTile({ characterId, name, element, rarity, owned, title, tag, sub }: PortraitTileProps) {
  const elementIcon = ELEMENT_REMOTE_ICONS[element];
  return (
    <Link
      to={guidePath(characterId)}
      title={title}
      className="group flex min-w-0 flex-col focus-visible:outline-none"
    >
      <div className="relative aspect-square w-full overflow-hidden border border-[#383832] bg-[#1b1b19] transition-colors group-hover:border-[#ddbf61]/70 group-focus-visible:border-[#ddbf61] group-focus-visible:ring-2 group-focus-visible:ring-[#ddbf61]">
        <AssetImage
          catalogId={characterId}
          kind="resonator"
          slot="icon"
          itemName={name}
          element={element}
          className="h-full w-full object-cover"
        />
        {owned && (
          <div className="absolute left-1 top-1">
            <OwnedBadge />
          </div>
        )}
        {elementIcon && (
          <img
            src={elementIcon}
            alt={element}
            title={element}
            className="absolute right-1 top-1 h-5 w-5 object-contain drop-shadow-[0_0_3px_rgba(0,0,0,0.7)]"
          />
        )}
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 h-[3px]",
            rarity === 5 ? "bg-gradient-to-r from-[#ddbf61]/80 via-[#ffe072] to-[#ddbf61]/80" : "bg-[#9b7bdb]"
          )}
        />
      </div>
      <span className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-[#fceee3] transition-colors group-hover:text-[#ddbf61]">
        {name}
      </span>
      {(tag || sub) && (
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider">
          {tag && <span className="shrink-0 font-semibold text-[#ddbf61]">{tag}</span>}
          {sub && <span className="truncate text-[#929290]">{sub}</span>}
        </div>
      )}
    </Link>
  );
}

/* ------------------------------------------------------------ tier strip */

/** Strip colour per tier: hot tiers are gold, cool ones fade to grey. */
const TIER_STRIP: Record<string, { color: string; text: string }> = {
  T0: { color: "#ddbf61", text: "#0f0f0e" },
  "T0.5": { color: "#b79f4f", text: "#0f0f0e" },
  T1: { color: "#c1b9ae", text: "#0f0f0e" },
  "T1.5": { color: "#929290", text: "#0f0f0e" },
  T2: { color: "#777770", text: "#fceee3" },
  T3: { color: "#4f5551", text: "#fceee3" },
  T4: { color: "#383832", text: "#fceee3" },
};

/**
 * The tier marker: a narrow solid strip down the left edge of a tier block with only the tier text.
 * It is 48px wide (56px from the `sm` breakpoint), which the RoleHeaderBar offsets below rely on.
 */
export function TierStrip({ id, tier, title }: { id: string; tier: string; title: string }) {
  const s = TIER_STRIP[tier] ?? TIER_STRIP.T4;
  return (
    <h2
      id={id}
      title={title}
      className="flex w-12 shrink-0 items-center justify-center font-mono text-lg font-bold tracking-tight sm:w-14 sm:text-xl"
      style={{ backgroundColor: s.color, color: s.text }}
    >
      {tier}
    </h2>
  );
}

/* --------------------------------------------------------------- columns */

/**
 * Sticky heading above the tiers: DPS | Hybrid | Support. The side offsets match a tier block
 * (1px border + 56px tier strip + 16px padding on the left, 16px padding + 1px border on the right),
 * so every heading sits exactly above its column. The heading only shows from `xl`, where the strip is 56px.
 */
export function RoleHeaderBar({ roles, counts }: { roles: RoleColumn[]; counts: Record<RoleColumn, number> }) {
  return (
    <div className="sticky top-0 z-20 hidden bg-[#0f0f0e]/95 py-2 backdrop-blur xl:block">
      <div className={cn("ml-[73px] mr-[17px] grid gap-5", COLUMNS_CLASS)} style={colStyle(roles.length)}>
        {roles.map((role, i) => {
          const { Icon, label } = ROLE_META[role];
          return (
            <div
              key={role}
              className={cn(
                "flex items-center gap-2 border-b-2 border-[#ddbf61]/60 pb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#fceee3]",
                cellClass(i)
              )}
            >
              <Icon className="h-3.5 w-3.5 text-[#ddbf61]" />
              {label}
              <span className="ml-auto tabular-nums text-[#929290]">{counts[role]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** One tier's characters, split into the role columns. Empty columns keep their slot so rows line up. */
export function RoleColumns<T>({
  roles,
  byRole,
  render,
}: {
  roles: RoleColumn[];
  byRole: Record<RoleColumn, T[]>;
  render: (items: T[], role: RoleColumn) => ReactNode;
}) {
  return (
    <div className={cn("grid gap-6 xl:gap-5", COLUMNS_CLASS)} style={colStyle(roles.length)}>
      {roles.map((role, i) => {
        const items = byRole[role];
        const { Icon, label } = ROLE_META[role];
        const empty = items.length === 0;
        return (
          <div key={role} className={cn("min-w-0", cellClass(i), empty && "hidden xl:block")}>
            {empty ? (
              <span className="font-mono text-[11px] text-[#4f5551]">&mdash;</span>
            ) : (
              <>
                <div className="mb-3 flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#929290] xl:hidden">
                  <Icon className="h-3.5 w-3.5 text-[#ddbf61]" />
                  {label}
                  <span className="tabular-nums text-[#ddbf61]">{items.length}</span>
                </div>
                {render(items, role)}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
