import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    spine?: any;
  }
}

const SPINE_PLAYER_JS = "https://unpkg.com/@esotericsoftware/spine-player@4.2.82/dist/iife/spine-player.js";
const SPINE_PLAYER_CSS = "https://unpkg.com/@esotericsoftware/spine-player@4.2.82/dist/spine-player.css";

let scriptPromise: Promise<void> | null = null;

function ensureSpinePlayer(): Promise<void> {
  if (window.spine?.SpinePlayer) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    if (!document.querySelector(`link[data-spine-player]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = SPINE_PLAYER_CSS;
      link.setAttribute("data-spine-player", "true");
      document.head.appendChild(link);
    }
    const existing = document.querySelector(`script[data-spine-player]`) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load spine-player")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = SPINE_PLAYER_JS;
    script.async = true;
    script.setAttribute("data-spine-player", "true");
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load spine-player"));
    document.body.appendChild(script);
  });
  return scriptPromise;
}

function toResourceUrl(path?: string): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  // Encore gives /Game/Aki/...; convert to resource URL
  const normalized = path.startsWith("/Game/") ? `/Data${path}` : path;
  return `https://api-v2.encore.moe/resource${normalized.startsWith("/") ? normalized : `/${normalized}`}`;
}

export function SpinePortrait({
  skeletonPath,
  atlasPath,
  className,
}: {
  skeletonPath?: string;
  atlasPath?: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const skelUrl = toResourceUrl(skeletonPath);
    const atlasUrl = toResourceUrl(atlasPath);
    if (!skelUrl || !atlasUrl) {
      setError("Live2D data unavailable.");
      setLoading(false);
      return;
    }

    setError(null);
    setLoading(true);

    const onWindowError = (event: ErrorEvent) => {
      const msg = String(event.message || "");
      if (cancelled) return;
      if (msg.includes("SkeletonBinary") || msg.includes("string table") || msg.includes("Spine")) {
        event.preventDefault();
        setError("Live2D format not supported for this asset.");
        setLoading(false);
      }
    };
    window.addEventListener("error", onWindowError);

    void ensureSpinePlayer()
      .then(() => {
        if (cancelled || !containerRef.current || !window.spine?.SpinePlayer) return;
        containerRef.current.innerHTML = "";
        try {
          playerRef.current = new window.spine.SpinePlayer(containerRef.current, {
            skelUrl,
            atlasUrl,
            alpha: true,
            backgroundColor: "#00000000",
            showControls: false,
            showLoading: false,
            premultipliedAlpha: true,
            preserveDrawingBuffer: false,
            defaultAnimation: undefined,
            success: () => {
              if (!cancelled) setLoading(false);
            },
            error: () => {
              if (!cancelled) {
                setError("Failed to load Live2D portrait.");
                setLoading(false);
              }
            },
          });
        } catch {
          if (!cancelled) {
            setError("Live2D format not supported.");
            setLoading(false);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to load Live2D player.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      window.removeEventListener("error", onWindowError);
      try {
        playerRef.current?.dispose?.();
      } catch {
        // ignore
      }
      playerRef.current = null;
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
  }, [skeletonPath, atlasPath]);

  return (
    <div className={`relative ${className ?? ""}`}>
      <div ref={containerRef} className="w-full h-full" />
      {loading && !error && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-[#A1AFBC]">Loading Live2D...</div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-[#E5B76D] px-4 text-center">{error}</div>
      )}
    </div>
  );
}
