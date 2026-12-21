import type { CSSProperties } from "react";

interface SpotlightProps {
  /** Element colour. Changing it cross-fades every layer instead of snapping. */
  color: string;
}

const FADE = "background-color 800ms ease";

const verticalFade = "linear-gradient(to bottom, rgba(0,0,0,0.95), rgba(0,0,0,0) 96%)";
const ovalFade = "radial-gradient(closest-side, rgba(0,0,0,1), rgba(0,0,0,0))";

function beam(color: string, clip: string, opacity: number): CSSProperties {
  return {
    backgroundColor: color,
    opacity,
    clipPath: clip,
    maskImage: verticalFade,
    WebkitMaskImage: verticalFade,
    transition: FADE,
  };
}

function oval(color: string, opacity: number): CSSProperties {
  return {
    backgroundColor: color,
    opacity,
    maskImage: ovalFade,
    WebkitMaskImage: ovalFade,
    transition: FADE,
  };
}

/**
 * Stage light: a soft cone falling from above the character, a hotter core
 * inside it, and a pool of light on the floor. Layers are blurred wrappers around
 * clipped, flat-colour shapes, so the colour can transition smoothly between characters.
 * Place it inside the (relative) stage column; it is centred horizontally. It is not clipped to
 * the column, so the light spreads behind the side panels; the page root does the clipping.
 */
export function Spotlight({ color }: SpotlightProps) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* wide cone */}
      <div className="absolute left-1/2 top-0 h-[90%] w-[860px] -translate-x-1/2 blur-[22px]">
        <div className="h-full w-full" style={beam(color, "polygon(41% 0, 59% 0, 100% 100%, 0 100%)", 0.28)} />
      </div>

      {/* brighter core */}
      <div className="absolute left-1/2 top-0 h-[84%] w-[430px] -translate-x-1/2 blur-[12px]">
        <div className="h-full w-full" style={beam(color, "polygon(39% 0, 61% 0, 100% 100%, 0 100%)", 0.22)} />
      </div>

      {/* light source at the top */}
      <div className="absolute -top-10 left-1/2 h-28 w-[260px] -translate-x-1/2 blur-[18px]">
        <div className="h-full w-full rounded-[50%]" style={oval(color, 0.7)} />
      </div>

      {/* pool of light on the floor */}
      <div className="absolute bottom-[2%] left-1/2 h-[170px] w-[720px] -translate-x-1/2 blur-[22px]">
        <div className="h-full w-full rounded-[50%]" style={oval(color, 0.5)} />
      </div>
    </div>
  );
}
