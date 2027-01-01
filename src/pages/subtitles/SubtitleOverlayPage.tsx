import { useState, useEffect } from "react";
import { Move } from "lucide-react";

interface SubtitlePayload {
  speaker?: string | null;
  original_text: string;
  translated_text: string;
  is_visible: boolean;
}

async function getTauri() {
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const { listen } = await import("@tauri-apps/api/event");
    return { getCurrentWindow, listen };
  } catch {
    return null;
  }
}

export function SubtitleOverlayPage() {
  const [data, setData] = useState<SubtitlePayload>({
    speaker: "Brant",
    original_text: "Ha! Of course not. No mortal's ever laid eyes on the divine Sentinel up in the heaven of heavens. But the Laureate may hear the Sentinel's voice.",
    translated_text: "Ha! Tentu saja tidak. Tak ada manusia pun yang pernah melihat Sang Penjaga Ilahi di surga yang paling tinggi. Namun, Sang Penyair mungkin dapat mendengar suara Sang Penjaga.",
    is_visible: true,
  });

  const [opacity] = useState<number>(95);
  const [showDragHandle, setShowDragHandle] = useState<boolean>(false);

  useEffect(() => {
    let unlistenFn: (() => void) | undefined;

    getTauri().then((tauri) => {
      if (!tauri) return;

      // Listen to backend translation events
      tauri.listen<SubtitlePayload>("subtitle_update", (event) => {
        setData(event.payload);
      }).then((unlisten) => {
        unlistenFn = unlisten;
      });
    });

    return () => {
      if (unlistenFn) unlistenFn();
    };
  }, []);

  const handleDragMouseDown = async (e: React.MouseEvent) => {
    if (e.button === 0) {
      const tauri = await getTauri();
      if (tauri) {
        try {
          await tauri.getCurrentWindow().startDragging();
        } catch (err) {
          console.warn("[Subtitles] Drag failed:", err);
        }
      }
    }
  };

  if (!data.is_visible || !data.translated_text) {
    return (
      <div className="h-screen w-screen bg-transparent pointer-events-none select-none" />
    );
  }

  return (
    <div
      onMouseEnter={() => setShowDragHandle(true)}
      onMouseLeave={() => setShowDragHandle(false)}
      className="relative flex h-screen w-screen flex-col items-center justify-center select-none overflow-hidden bg-transparent font-sans"
    >
      {/* Optional drag handle on hover */}
      {showDragHandle && (
        <div
          data-tauri-drag-region
          onMouseDown={handleDragMouseDown}
          className="absolute top-1 flex cursor-move items-center gap-1.5 rounded bg-black/80 px-2 py-0.5 text-[10px] font-mono text-[#f4d259] border border-[#383832] shadow-md z-50 pointer-events-auto"
        >
          <Move className="h-3 w-3" />
          <span>Geser Posisi Subtitle</span>
        </div>
      )}

      {/* Subtitle Dialogue Container (Persis seperti Image 2) */}
      <div className="flex max-w-4xl flex-col items-center px-4 transition-all duration-200">
        {/* Speaker Name Tag */}
        {data.speaker && (
          <div className="mb-1 text-center font-bold text-sm tracking-wide text-[#f4d259] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
            {data.speaker}
          </div>
        )}

        {/* Translated Text Overlay Box */}
        <div
          style={{ backgroundColor: `rgba(0, 0, 0, ${opacity / 100})` }}
          className="rounded-lg px-6 py-2.5 text-center text-[15px] font-medium leading-relaxed tracking-wide text-white shadow-2xl backdrop-blur-xs transition-opacity duration-200"
        >
          <p className="drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
            {data.translated_text}
          </p>
        </div>
      </div>
    </div>
  );
}
