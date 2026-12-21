import { AssetImage } from "@/components/domain/AssetImage";
import { cn } from "@/lib/cn";
import { ELEMENT_REMOTE_ICONS } from "@/services/remoteAssetService";
import { RARITY_COLOR, type RosterEntry } from "./stageUtils";

interface RosterRailProps {
  entries: RosterEntry[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  /** "OWNED" when logged in, "ALL" otherwise. */
  label: string;
}

/**
 * Vertical, scrollable avatar list. The scrollbar sits on the left edge:
 * the scroller is mirrored with `direction: rtl` and each avatar flips back.
 */
export function RosterRail({ entries, selectedId, onSelect, label }: RosterRailProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-2.5 lg:w-[72px]">
      <div className="text-center font-mono text-[9px] uppercase leading-[1.5] tracking-[0.14em] text-[#929290]">
        {label}
        <br />
        <span className="text-[11px] font-bold text-[#DDBF61]">{entries.length}</span>
      </div>

      <div
        className="flex min-h-0 w-full flex-1 gap-2.5 overflow-auto py-1 max-lg:flex-row lg:flex-col lg:items-center lg:[direction:rtl]"
        style={{
          scrollbarWidth: "thin",
          scrollbarColor: "#383832 transparent",
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 14px), transparent 100%)",
          maskImage:
            "linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 14px), transparent 100%)",
        }}
        role="listbox"
        aria-label="Your Resonators"
      >
        {entries.map(({ catalog, isOwned }) => {
          const selected = catalog.id === selectedId;
          return (
            <button
              key={catalog.id}
              type="button"
              role="option"
              aria-selected={selected}
              title={catalog.name}
              aria-label={catalog.name}
              onClick={() => onSelect(catalog.id)}
              className={cn(
                "group relative lg:[direction:ltr] h-14 w-14 shrink-0 cursor-pointer overflow-hidden border bg-[#1B1B19] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DDBF61]",
                selected ? "border-2 border-[#DDBF61]" : "border-[#383832] hover:border-[#DDBF61]",
                !isOwned && "opacity-50"
              )}
            >
              <AssetImage
                catalogId={catalog.id}
                kind="resonator"
                slot="portrait"
                itemName={catalog.name}
                element={catalog.element}
                className="h-full w-full object-cover object-top"
              />
              <img
                src={ELEMENT_REMOTE_ICONS[catalog.element]}
                alt=""
                aria-hidden="true"
                className="absolute right-0.5 top-0.5 h-4 w-4 object-contain drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              />
              <span
                className="absolute inset-x-0 bottom-0 h-[3px]"
                style={{ background: RARITY_COLOR[catalog.rarity] ?? "#383832" }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
