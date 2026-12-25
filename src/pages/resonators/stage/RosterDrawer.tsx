import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, Check, ChevronDown, Search, X } from "lucide-react";
import { AssetImage } from "@/components/domain/AssetImage";
import { cn } from "@/lib/cn";
import type { BuildStatus, ElementType, WeaponType } from "@/domain/types";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import {
  BUILD_TRACK,
  RARITY_COLOR,
  STATUS_RANK,
  STATUS_STYLE,
  type RosterEntry,
} from "./stageUtils";

const ELEMENTS: ElementType[] = ["Glacio", "Fusion", "Electro", "Aero", "Spectro", "Havoc"];
const WEAPONS: WeaponType[] = ["Broadblade", "Sword", "Pistols", "Gauntlets", "Rectifier"];

type OwnershipFilter = "all" | "owned" | "unowned" | "upcoming";
type SortOption = "rarity" | "sequence" | "name" | "status";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "rarity", label: "Rarity" },
  { value: "sequence", label: "Sequence" },
  { value: "name", label: "Name (A-Z)" },
  { value: "status", label: "Build status" },
];

interface RosterDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Every character in the catalog, owned or not. */
  entries: RosterEntry[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  loggedIn: boolean;
}

const chipBase =
  "flex h-8 cursor-pointer items-center gap-1.5 border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DDBF61]";
const chipOn = "border-[#DDBF61] bg-[#DDBF61]/15 text-[#DDBF61]";
const chipOff = "border-[#383832] bg-[#0f0f0e] text-[#C1B9AE] hover:border-[#DDBF61] hover:text-[#FCEEE3]";
interface DropdownProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  ariaLabel: string;
  /** Text shown before the selected label, e.g. "Sort by:" */
  prefix?: string;
  className?: string;
}

/** Styled replacement for the native <select>, so the open menu matches the warm-dark theme. */
function Dropdown<T extends string>({ value, options, onChange, ariaLabel, prefix, className }: DropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        // close only the menu, not the whole drawer
        e.stopPropagation();
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-10 w-full cursor-pointer items-center justify-between gap-2 border bg-[#0f0f0e] px-3 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DDBF61]",
          open ? "border-[#DDBF61] text-[#FCEEE3]" : "border-[#383832] text-[#C1B9AE] hover:border-[#DDBF61] hover:text-[#FCEEE3]"
        )}
      >
        <span className="truncate">
          {prefix && <span className="text-[#929290]">{prefix} </span>}
          {current?.label ?? value}
        </span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-[#DDBF61] transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 top-full z-50 mt-1 min-w-full border border-[#DDBF61]/60 bg-[#1B1B19] py-1 shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
        >
          {options.map((o) => {
            const active = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-3 whitespace-nowrap px-3 py-2 text-left text-[13px] transition-colors",
                    active
                      ? "bg-[#DDBF61]/15 text-[#DDBF61]"
                      : "text-[#C1B9AE] hover:bg-[#242421] hover:text-[#FCEEE3]"
                  )}
                >
                  {o.label}
                  {active && <Check className="h-3.5 w-3.5" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function RosterDrawer({ open, onClose, entries, selectedId, onSelect, loggedIn }: RosterDrawerProps) {
  const [search, setSearch] = useState("");
  const [ownership, setOwnership] = useState<OwnershipFilter>("all");
  const [element, setElement] = useState<ElementType | "all">("all");
  const [rarity, setRarity] = useState<number | "all">("all");
  const [weapon, setWeapon] = useState<WeaponType | "all">("all");
  const [status, setStatus] = useState<BuildStatus | "all">("all");
  const [sortBy, setSortBy] = useState<SortOption>("rarity");

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const ownedCount = entries.filter((e) => e.isOwned).length;
  const upcomingCount = entries.filter((e) => e.catalog.isUpcoming).length;
  const unownedCount = entries.filter((e) => !e.isOwned && !e.catalog.isUpcoming).length;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries
      .filter(({ catalog, instance, isOwned }) => {
        if (ownership === "owned" && !isOwned) return false;
        if (ownership === "unowned" && (isOwned || catalog.isUpcoming)) return false;
        if (ownership === "upcoming" && !catalog.isUpcoming) return false;
        if (element !== "all" && catalog.element !== element) return false;
        if (rarity !== "all" && catalog.rarity !== rarity) return false;
        if (weapon !== "all" && catalog.weaponType !== weapon) return false;
        if (status !== "all" && (!instance || instance.buildStatus !== status)) return false;
        if (
          q &&
          !(
            catalog.name.toLowerCase().includes(q) ||
            catalog.element.toLowerCase().includes(q) ||
            catalog.weaponType.toLowerCase().includes(q)
          )
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isOwned !== b.isOwned) return a.isOwned ? -1 : 1;
        if (sortBy === "name") return a.catalog.name.localeCompare(b.catalog.name);
        if (sortBy === "sequence") {
          const d = (b.instance?.sequence || 0) - (a.instance?.sequence || 0);
          if (d !== 0) return d;
        }
        if (sortBy === "status") {
          const d =
            (STATUS_RANK[b.instance?.buildStatus ?? ""] ?? -1) -
            (STATUS_RANK[a.instance?.buildStatus ?? ""] ?? -1);
          if (d !== 0) return d;
        }
        if (b.catalog.rarity !== a.catalog.rarity) return b.catalog.rarity - a.catalog.rarity;
        return a.catalog.name.localeCompare(b.catalog.name);
      });
  }, [entries, search, ownership, element, rarity, weapon, status, sortBy]);

  function resetFilters() {
    setSearch("");
    setOwnership("all");
    setElement("all");
    setRarity("all");
    setWeapon("all");
    setStatus("all");
  }

  return (
    <>
      {/* scrim */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={cn(
          "absolute inset-0 z-30 bg-[#0f0f0e]/60 transition-opacity duration-200",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      />

      <aside
        role="dialog"
        aria-label="Resonator roster"
        aria-hidden={!open}
        className={cn(
          "absolute inset-y-0 right-0 z-40 flex w-[520px] max-w-full flex-col border-l border-[#383832] bg-[#1B1B19] shadow-[-24px_0_48px_rgba(0,0,0,0.35)] transition-transform duration-[260ms] ease-[cubic-bezier(.2,.7,.2,1)]",
          open ? "translate-x-0" : "translate-x-[110%]"
        )}
      >
        <div className="flex items-center justify-between px-6 pb-4 pt-5">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#DDBF61]">Roster</div>
            <div className="mt-0.5 text-[22px] font-semibold text-[#FCEEE3]">All Resonators</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close roster drawer"
            className="flex h-10 w-10 cursor-pointer items-center justify-center border border-[#383832] bg-[#0f0f0e] text-[#C1B9AE] transition-colors hover:border-[#DDBF61] hover:text-[#FCEEE3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DDBF61]"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="flex flex-col gap-3 px-6">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#929290]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, element, or weapon type..."
              aria-label="Search Resonators"
              className="h-11 w-full border border-[#383832] bg-[#0f0f0e] pl-10 pr-3.5 text-[13px] text-[#FCEEE3] placeholder-[#777770] transition-colors focus:border-[#DDBF61] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-4 gap-[3px] border border-[#383832] bg-[#0f0f0e] p-[3px]">
            {(
              [
                { id: "all", label: "All Roster", count: entries.length },
                { id: "owned", label: "Owned", count: ownedCount },
                { id: "unowned", label: "Unowned", count: unownedCount },
                { id: "upcoming", label: "Upcoming", count: upcomingCount },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOwnership(tab.id)}
                className={cn(
                  "h-9 cursor-pointer text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#DDBF61]",
                  ownership === tab.id
                    ? "bg-[#DDBF61] text-[#0f0f0e]"
                    : "bg-transparent text-[#C1B9AE] hover:text-[#FCEEE3]"
                )}
              >
                {tab.label} <span className="font-mono text-[10px] opacity-75">{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <ArrowUpDown className="h-[18px] w-[18px] text-[#929290]" />
            <Dropdown
              value={sortBy}
              options={SORT_OPTIONS}
              onChange={setSortBy}
              ariaLabel="Sort"
              prefix="Sort by:"
              className="min-w-[200px]"
            />
            <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.08em] text-[#929290]">
              {visible.length} shown
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setElement("all")}
              className={cn(chipBase, element === "all" ? chipOn : chipOff)}
            >
              <span className="h-[7px] w-[7px] rotate-45 bg-[#DDBF61]" />
              All Elements
            </button>
            {ELEMENTS.map((el) => (
              <button
                key={el}
                type="button"
                onClick={() => setElement(element === el ? "all" : el)}
                className={cn(chipBase, element === el ? chipOn : chipOff)}
              >
                <img src={ELEMENT_REMOTE_ICONS[el]} alt="" aria-hidden="true" className="h-4 w-4 object-contain" />
                {el}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 border-b border-[#383832] pb-3.5">
            <button
              type="button"
              onClick={() => setRarity(rarity === 5 ? "all" : 5)}
              className={cn(chipBase, rarity === 5 ? chipOn : chipOff)}
            >
              5-star Only
            </button>
            <button
              type="button"
              onClick={() => setRarity(rarity === 4 ? "all" : 4)}
              className={cn(chipBase, rarity === 4 ? chipOn : chipOff)}
            >
              4-star Only
            </button>
            <Dropdown<WeaponType | "all">
              value={weapon}
              options={[{ value: "all", label: "All Weapons" }, ...WEAPONS.map((w) => ({ value: w, label: w }))]}
              onChange={setWeapon}
              ariaLabel="Weapon filter"
              className="min-w-[150px] [&>button]:h-8 [&>button]:text-xs"
            />
            <Dropdown<BuildStatus | "all">
              value={status}
              options={[
                { value: "all", label: "All Statuses" },
                ...[...BUILD_TRACK].reverse().map((s) => ({ value: s as BuildStatus, label: s })),
              ]}
              onChange={setStatus}
              ariaLabel="Build status filter"
              className="min-w-[150px] [&>button]:h-8 [&>button]:text-xs"
            />
          </div>
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-4"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#383832 transparent" }}
        >
          {visible.length === 0 ? (
            <div className="border border-dashed border-[#383832] px-6 py-10 text-center">
              <div className="text-[15px] font-semibold text-[#FCEEE3]">
                {ownership === "owned" && !loggedIn ? "No roster synced yet" : "No Resonators match"}
              </div>
              <div className="mt-1.5 text-[13px] leading-relaxed text-[#C1B9AE]">
                {ownership === "owned" && !loggedIn
                  ? "Sync your Kuro account to see the Resonators you own."
                  : "Try clearing a filter or searching a different name."}
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 h-9 cursor-pointer border border-[#DDBF61]/40 bg-[#DDBF61]/10 px-4 text-xs font-semibold text-[#DDBF61] transition-colors hover:bg-[#DDBF61]/20"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {visible.map(({ catalog, instance, isOwned }) => {
                const selected = catalog.id === selectedId;
                const rarityColor = RARITY_COLOR[catalog.rarity] ?? "#383832";
                const status = isOwned && instance ? STATUS_STYLE[instance.buildStatus] : undefined;
                return (
                  <button
                    key={catalog.id}
                    type="button"
                    onClick={() => {
                      onSelect(catalog.id);
                      onClose();
                    }}
                    className={cn(
                      "group relative flex cursor-pointer flex-col overflow-hidden bg-[#0f0f0e] text-left text-[#FCEEE3] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DDBF61]",
                      selected ? "border-2 border-[#DDBF61]" : "border border-[#383832] hover:border-[#DDBF61]",
                      !isOwned && "opacity-75"
                    )}
                  >
                    <div className="relative aspect-square overflow-hidden bg-[#1B1B19]">
                      <AssetImage
                        catalogId={catalog.id}
                        kind="resonator"
                        slot="icon"
                        itemName={catalog.name}
                        element={catalog.element}
                        className={cn(
                          "h-full w-full object-cover object-center transition-all",
                          !isOwned && !catalog.isUpcoming && "grayscale group-hover:grayscale-0",
                          catalog.isUpcoming && "opacity-95"
                        )}
                      />
                      {/* rarity glow rising from the bottom edge */}
                      <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5"
                        style={{ background: `linear-gradient(to top, ${rarityColor}73, transparent)` }}
                      />
                      {/* rarity lines: top and bottom edge of the art */}
                      <span className="absolute inset-x-0 top-0 h-[2px]" style={{ background: rarityColor }} />
                      <span
                        className="absolute inset-x-0 bottom-0 h-[3px]"
                        style={{ background: rarityColor, boxShadow: `0 0 12px 1px ${rarityColor}` }}
                      />
                      {/* element badge, top-left */}
                      <span className="absolute left-1.5 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-[#383832] bg-[#0f0f0e]/80">
                        <img
                          src={ELEMENT_REMOTE_ICONS[catalog.element]}
                          alt={catalog.element}
                          title={catalog.element}
                          className="h-6 w-6 object-contain"
                        />
                      </span>
                    </div>

                    {/* footer: name + build status */}
                    <div
                      className="space-y-1.5 px-2.5 pb-2.5 pt-2"
                      style={status ? { background: `linear-gradient(to bottom, ${status.color}1f, transparent)` } : undefined}
                    >
                      <div className="truncate text-[13px] font-semibold">{catalog.name}</div>
                      {catalog.isUpcoming ? (
                        <div className="flex items-center gap-1.5">
                          <span className="inline-block truncate font-mono text-[9px] font-bold uppercase tracking-[0.06em] text-[#DDBF61] bg-[#DDBF61]/15 border border-[#DDBF61]/30 px-1.5 py-0.5">
                            Upcoming · {catalog.releasePatch || "Future"}
                          </span>
                        </div>
                      ) : status && instance ? (
                        <div className="flex items-center gap-1.5" title={instance.buildStatus}>
                          <span className="flex gap-[3px]">
                            {[0, 1, 2].map((i) => (
                              <span
                                key={i}
                                className="h-[5px] w-3.5"
                                style={{ background: i < status.pips ? status.color : "#383832" }}
                              />
                            ))}
                          </span>
                          <span
                            className="truncate font-mono text-[9px] font-bold uppercase tracking-[0.06em]"
                            style={{ color: status.color }}
                          >
                            {status.mark} {instance.buildStatus}
                          </span>
                        </div>
                      ) : (
                        <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#929290]">Not owned</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
