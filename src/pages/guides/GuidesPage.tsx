import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Search,
  Sword,
  Disc3,
  ExternalLink,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { AssetImage } from "@/components/domain/AssetImage";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { kuroGuideService } from "@/services/kuroGuideService";
import type { ElementType, WeaponType } from "@/domain/types";
import { cn } from "@/lib/cn";

const ELEMENTS: ElementType[] = ["Glacio", "Fusion", "Electro", "Aero", "Spectro", "Havoc"];
const WEAPONS: WeaponType[] = ["Broadblade", "Sword", "Pistols", "Gauntlets", "Rectifier"];

export function GuidesPage() {
  const [search, setSearch] = useState("");
  const [selectedElement, setSelectedElement] = useState<ElementType | "all">("all");
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponType | "all">("all");

  const characters = useLiveQuery(() => catalogRepo.getCharacters(), []);

  const filteredCharacters = useMemo(() => {
    if (!characters) return [];
    return characters.filter((c) => {
      if (selectedElement !== "all" && c.element !== selectedElement) return false;
      if (selectedWeapon !== "all" && c.weaponType !== selectedWeapon) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!c.name.toLowerCase().includes(q) && !c.element.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [characters, selectedElement, selectedWeapon, search]);

  return (
    <PageContainer maxWidth="wide">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2B3946] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl md:text-2xl font-extrabold text-[#F0F3F6] tracking-tight">
              Prydwen & Kuro Guides Hub
            </h1>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-[#54D6CF]/15 text-[#54D6CF] border border-[#54D6CF]/30 uppercase">
              Builds · Echoes · Weapons
            </span>
          </div>
          <p className="text-xs text-[#A1AFBC] mt-0.5">
            Verified character build guides, Best-in-Slot weapons, Echo sonata sets, and skill priorities.
          </p>
        </div>
      </div>

      {/* FILTER BAR */}
      <div className="p-3.5 rounded-[8px] border border-[#2B3946] bg-[#151C25] space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687887]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guides by resonator or element..."
              className="w-full rounded-[4px] border border-[#2B3946] bg-[#0D1117] pl-9 pr-3 py-1.5 text-xs text-[#F0F3F6] placeholder-[#687887] focus:border-[#54D6CF] focus:outline-none"
            />
          </div>

          {/* Weapon Selector */}
          <select
            value={selectedWeapon}
            onChange={(e) => setSelectedWeapon(e.target.value as WeaponType | "all")}
            className="rounded-[4px] border border-[#2B3946] bg-[#0D1117] px-3 py-1.5 text-xs text-[#A1AFBC] focus:border-[#54D6CF] focus:outline-none shrink-0"
          >
            <option value="all">All Weapon Types</option>
            {WEAPONS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>

        {/* Element Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[#2B3946]/50">
          <button
            type="button"
            onClick={() => setSelectedElement("all")}
            className={cn(
              "px-2.5 py-0.5 rounded-[3px] text-xs transition-colors cursor-pointer",
              selectedElement === "all"
                ? "bg-[#1C2632] text-[#54D6CF] font-bold border border-[#54D6CF]/40"
                : "text-[#A1AFBC] hover:text-[#F0F3F6]"
            )}
          >
            All Elements
          </button>
          {ELEMENTS.map((el) => (
            <button
              key={el}
              type="button"
              onClick={() => setSelectedElement(selectedElement === el ? "all" : el)}
              className={cn(
                "px-2.5 py-0.5 rounded-[3px] text-xs transition-colors cursor-pointer",
                selectedElement === el
                  ? "bg-[#54D6CF]/20 text-[#54D6CF] font-bold border border-[#54D6CF]"
                  : "bg-[#0D1117] text-[#A1AFBC] border border-[#2B3946] hover:text-[#F0F3F6]"
              )}
            >
              {el}
            </button>
          ))}
        </div>
      </div>

      {/* GUIDES GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCharacters.map((char) => {
          const guide = kuroGuideService.getGuide(char.roleGbId, char.name);
          const bisWeapon = guide?.weapons?.bestInSlot;
          const mainEcho = guide?.echo?.mainEchoName;

          return (
            <Link
              key={char.id}
              to={`/resonators/${char.id.replace(/^resonator:/, "")}`}
              className="rounded-[10px] border border-[#2B3946] bg-[#151C25] p-4 hover:border-[#54D6CF]/70 hover:bg-[#1C2632] transition-all flex flex-col justify-between gap-3 shadow-sm select-none group"
            >
              <div>
                <div className="flex items-center gap-3">
                  <div className="relative h-14 w-12 rounded-[4px] overflow-hidden border border-[#2B3946] bg-[#0D1117] shrink-0 group-hover:scale-105 transition-transform">
                    <AssetImage
                      catalogId={char.id}
                      kind="resonator"
                      slot="portrait"
                      itemName={char.name}
                      element={char.element}
                      className="h-full w-full object-cover"
                    />
                    <div
                      className={`absolute bottom-0 inset-x-0 h-1 ${
                        char.rarity === 5 ? "bg-[#D6B66D]" : "bg-[#A87FFB]"
                      }`}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-extrabold text-sm text-[#F0F3F6] group-hover:text-[#54D6CF] transition-colors truncate">
                        {char.name}
                      </h3>
                      <ElementBadge element={char.element} size="sm" showLabel={false} />
                    </div>
                    <p className="text-[11px] text-[#A1AFBC] mt-0.5">
                      {char.rarity}★ {char.weaponType} · {char.roleTags?.join("/") || "Resonator"}
                    </p>
                  </div>
                </div>

                {/* Quick Build Summary */}
                <div className="mt-3 bg-[#0D1117] p-2.5 rounded-[6px] border border-[#2B3946]/50 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#687887] flex items-center gap-1">
                      <Sword className="h-3 w-3 text-[#D6B66D]" /> BiS Weapon:
                    </span>
                    <span className="font-mono text-[#F0F3F6] truncate max-w-[140px]">
                      {bisWeapon?.name || "Standard Weapon"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#687887] flex items-center gap-1">
                      <Disc3 className="h-3 w-3 text-[#54D6CF]" /> Main Echo:
                    </span>
                    <span className="font-mono text-[#54D6CF] truncate max-w-[140px]">
                      {mainEcho || "4-Cost Class Echo"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#2B3946]/40 flex items-center justify-between text-xs">
                <span className="text-[10px] text-[#687887]">Verified Guide Data</span>
                <span className="text-[#54D6CF] group-hover:underline text-[11px] font-bold flex items-center gap-1">
                  <span>Full Guide</span>
                  <ExternalLink className="h-3 w-3" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </PageContainer>
  );
}
