import type { ElementType } from "@/domain/types";

const ELEMENT_COLORS: Record<ElementType | "default", { from: string; to: string; accent: string }> = {
  Glacio: { from: "#102a45", to: "#1d4468", accent: "#71c6ff" },
  Fusion: { from: "#3d1810", to: "#5a2418", accent: "#ff6847" },
  Electro: { from: "#2e1245", to: "#451c68", accent: "#c370ff" },
  Aero: { from: "#103828", to: "#18523c", accent: "#44e29b" },
  Spectro: { from: "#3d3610", to: "#544b18", accent: "#ffe072" },
  Havoc: { from: "#3d142d", to: "#581d42", accent: "#d559a4" },
  default: { from: "#151c25", to: "#1c2632", accent: "#54d6cf" },
};

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function generatePlaceholderSvg({
  id,
  name,
  kind,
  element,
}: {
  id: string;
  name: string;
  kind: "resonator" | "weapon" | "echo" | "element";
  element?: ElementType;
}): string {
  const colors = element ? ELEMENT_COLORS[element] || ELEMENT_COLORS.default : ELEMENT_COLORS.default;
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase() || "WU";

  const seed = hashString(id);
  const patternSeed = (seed % 6) + 1;

  // Tactical SVG with geometric grid and monogram
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
  <defs>
    <linearGradient id="bg-${seed}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${colors.from}"/>
      <stop offset="100%" stop-color="${colors.to}"/>
    </linearGradient>
    <pattern id="grid-${seed}" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="${colors.accent}" stroke-width="0.5" stroke-opacity="0.15"/>
    </pattern>
  </defs>
  <rect width="200" height="200" fill="url(#bg-${seed})"/>
  <rect width="200" height="200" fill="url(#grid-${seed})"/>
  
  <!-- Outer tactical framing -->
  <polygon points="10,25 25,10 175,10 190,25 190,175 175,190 25,190 10,175" fill="none" stroke="${colors.accent}" stroke-width="1.2" stroke-opacity="0.4"/>
  <rect x="16" y="16" width="6" height="6" fill="${colors.accent}" opacity="0.6"/>
  <rect x="178" y="16" width="6" height="6" fill="${colors.accent}" opacity="0.6"/>
  <rect x="16" y="178" width="6" height="6" fill="${colors.accent}" opacity="0.6"/>
  <rect x="178" y="178" width="6" height="6" fill="${colors.accent}" opacity="0.6"/>
  
  <!-- Center Glyph Ring -->
  <circle cx="100" cy="92" r="46" fill="#0d1117" fill-opacity="0.6" stroke="${colors.accent}" stroke-width="1.5" stroke-dasharray="4 2"/>
  
  <!-- Monogram text -->
  <text x="100" y="103" text-anchor="middle" font-family="'Inter Variable', sans-serif" font-weight="700" font-size="32" fill="${colors.accent}" letter-spacing="1">${initials}</text>
  
  <!-- Bottom Kind Badge -->
  <rect x="35" y="152" width="130" height="22" rx="3" fill="#0d1117" fill-opacity="0.8" stroke="#2b3946" stroke-width="1"/>
  <text x="100" y="167" text-anchor="middle" font-family="'Inter Variable', sans-serif" font-weight="600" font-size="10" fill="#a1afbc" letter-spacing="1.5">${kind.toUpperCase()} · P-${patternSeed}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
