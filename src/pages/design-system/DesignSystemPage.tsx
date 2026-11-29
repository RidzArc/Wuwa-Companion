import { PageContainer } from "@/layout/PageContainer";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/ui/StatCard";
import { ElementBadge } from "@/components/domain/ElementBadge";
import { BuildStatusBadge } from "@/components/domain/BuildStatusBadge";
import { RarityStars } from "@/components/domain/RarityStars";
import { ResonatorCard } from "@/components/domain/ResonatorCard";
import { useUiStore } from "@/stores/ui";
import { Sparkles, Users, Award, Disc3 } from "lucide-react";
import type { ElementType, ResonatorInstance, CharacterCatalogItem } from "@/domain/types";

export function DesignSystemPage() {
  const { density, setDensity, accent, setAccent } = useUiStore();

  const mockResonator: ResonatorInstance = {
    id: "res_mock_1",
    characterId: "resonator:jinhsi",
    level: 90,
    ascension: 6,
    sequence: 2,
    forteLevels: {
      normalAttack: 6,
      resonanceSkill: 10,
      resonanceLiberation: 10,
      forteCircuit: 10,
      introSkill: 8,
    },
    owned: true,
    favorite: true,
    priority: 1,
    buildStatus: "Optimized",
    source: "demo",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const mockCatalog: CharacterCatalogItem = {
    id: "resonator:jinhsi",
    name: "Jinhsi",
    rarity: 5,
    element: "Spectro",
    weaponType: "Broadblade",
    baseHp: 10625,
    baseAtk: 437,
    baseDef: 1184,
    releasePatch: "1.1",
    roleTags: ["Main DPS"],
  };

  const elements: ElementType[] = ["Glacio", "Fusion", "Electro", "Aero", "Spectro", "Havoc"];

  return (
    <PageContainer>
      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight text-[#F0F3F6]">
          Design System & UI Component Specimen
        </h2>
        <p className="text-sm text-[#A1AFBC]">
          Reference gallery verifying all tactical tokens, component states, and theme modifiers per Blueprint §2 & §16.
        </p>
      </div>

      {/* Theme & Density Live Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Runtime Token Modifiers</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#A1AFBC]">Density:</span>
            <Button
              size="sm"
              variant={density === "comfortable" ? "primary" : "secondary"}
              onClick={() => setDensity("comfortable")}
            >
              Comfortable (Default)
            </Button>
            <Button
              size="sm"
              variant={density === "compact" ? "primary" : "secondary"}
              onClick={() => setDensity("compact")}
            >
              Compact
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#A1AFBC]">Accent Theme:</span>
            {(["cyan", "gold", "violet", "emerald"] as const).map((acc) => (
              <Button
                key={acc}
                size="sm"
                variant={accent === acc ? "primary" : "secondary"}
                onClick={() => setAccent(acc)}
                className="capitalize"
              >
                {acc}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Buttons Gallery */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Action Buttons (All CVA Variants)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Primary Action</Button>
            <Button variant="secondary">Secondary Card</Button>
            <Button variant="outline">Outline Border</Button>
            <Button variant="ghost">Ghost State</Button>
            <Button variant="accent">Accent Gold</Button>
            <Button variant="danger">Destructive Action</Button>
            <Button variant="primary" disabled>Disabled State</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="primary">Small (sm)</Button>
            <Button size="md" variant="primary">Medium (md)</Button>
            <Button size="lg" variant="primary">Large (lg)</Button>
            <Button size="icon" variant="secondary"><Sparkles className="h-4 w-4" /></Button>
          </div>
        </CardContent>
      </Card>

      {/* Badges & Status Gallery */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Badges, Elements & Build Statuses</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#687887]">Element Badges</div>
            <div className="flex flex-wrap gap-2">
              {elements.map((el) => (
                <ElementBadge key={el} element={el} />
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#687887]">Build Evaluation Badges (Blueprint §8)</div>
            <div className="flex flex-wrap gap-2">
              <BuildStatusBadge status="Optimized" />
              <BuildStatusBadge status="Recommended" />
              <BuildStatusBadge status="In Progress" />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#687887]">General System Badges</div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="default">Default</Badge>
              <Badge variant="accent">Cyan Accent</Badge>
              <Badge variant="gold">Gold Rarity</Badge>
              <Badge variant="success">Sync Success</Badge>
              <Badge variant="warning">Conflict Alert</Badge>
              <Badge variant="danger">Invalid State</Badge>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#687887]">Rarity Stars</div>
            <div className="flex items-center gap-4">
              <RarityStars rarity={5} />
              <RarityStars rarity={4} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Metric Cards Gallery */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-[#F0F3F6]">Tactical Stat Cards (Blueprint §4.B)</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <StatCard
            label="Total Resonators"
            value={60}
            subValue="Roster Target"
            icon={<Users className="h-4 w-4" />}
          />
          <StatCard
            label="Built Characters"
            value={14}
            trend={{ text: "50% combat readiness", positive: true }}
            icon={<Award className="h-4 w-4" />}
          />
          <StatCard
            label="Echo Inventory"
            value={142}
            subValue="32 Equipped"
            icon={<Disc3 className="h-4 w-4" />}
          />
        </div>
      </div>

      {/* Domain Cards & Deterministic Placeholders */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-[#F0F3F6]">
          Domain Cards & Deterministic Asset Placeholders (Blueprint §5.1 & §16)
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          <ResonatorCard
            instance={mockResonator}
            catalogItem={mockCatalog}
          />
          <ResonatorCard
            instance={{
              ...mockResonator,
              id: "res_mock_2",
              characterId: "resonator:changli",
              buildStatus: "Recommended",
              sequence: 0,
            }}
            catalogItem={{
              ...mockCatalog,
              id: "resonator:changli",
              name: "Changli",
              element: "Fusion",
              weaponType: "Sword",
            }}
          />
          <ResonatorCard
            instance={{
              ...mockResonator,
              id: "res_mock_3",
              characterId: "resonator:shorekeeper",
              buildStatus: "Recommended",
              sequence: 0,
            }}
            catalogItem={{
              ...mockCatalog,
              id: "resonator:shorekeeper",
              name: "Shorekeeper",
              element: "Spectro",
              weaponType: "Rectifier",
            }}
          />
          <ResonatorCard
            instance={{
              ...mockResonator,
              id: "res_mock_4",
              characterId: "resonator:yinlin",
              buildStatus: "In Progress",
              sequence: 0,
            }}
            catalogItem={{
              ...mockCatalog,
              id: "resonator:yinlin",
              name: "Yinlin",
              element: "Electro",
              weaponType: "Rectifier",
            }}
          />
          <ResonatorCard
            instance={{
              ...mockResonator,
              id: "res_mock_5",
              characterId: "resonator:sanhua",
              buildStatus: "Recommended",
              sequence: 6,
            }}
            catalogItem={{
              ...mockCatalog,
              id: "resonator:sanhua",
              name: "Sanhua",
              rarity: 4,
              element: "Glacio",
              weaponType: "Sword",
            }}
          />
        </div>
      </div>
    </PageContainer>
  );
}
