import { useState, useEffect, useMemo } from "react";
import {
  Camera,
  RefreshCw,
  FolderOpen,
  Calendar,
  HardDrive,
  Copy,
  Check,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  ExternalLink,
  SlidersHorizontal,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { screenshotService, type ScreenshotItem, type ScreenshotGalleryResponse } from "@/services/screenshotService";
import { useIsDesktop } from "@/lib/platform";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function ScreenshotsPage() {
  const isDesktop = useIsDesktop();
  const [data, setData] = useState<ScreenshotGalleryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest" | "size">("newest");
  const [activeItem, setActiveItem] = useState<ScreenshotItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [customPath, setCustomPath] = useState("");
  const [showPathInput, setShowPathInput] = useState(false);

  const fetchScreenshots = async (path?: string) => {
    setLoading(true);
    try {
      const res = await screenshotService.getScreenshots(path || undefined);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScreenshots();
  }, []);

  const filteredItems = useMemo(() => {
    if (!data?.screenshots) return [];
    let items = [...data.screenshots];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter(
        (i) => i.filename.toLowerCase().includes(q) || i.formatted_date.toLowerCase().includes(q)
      );
    }

    if (sortOrder === "newest") {
      items.sort((a, b) => b.modified_at - a.modified_at);
    } else if (sortOrder === "oldest") {
      items.sort((a, b) => a.modified_at - b.modified_at);
    } else if (sortOrder === "size") {
      items.sort((a, b) => b.file_size - a.file_size);
    }

    return items;
  }, [data?.screenshots, searchQuery, sortOrder]);

  const activeIndex = useMemo(() => {
    if (!activeItem) return -1;
    return filteredItems.findIndex((i) => i.id === activeItem.id);
  }, [activeItem, filteredItems]);

  const handlePrev = () => {
    if (activeIndex > 0) {
      setActiveItem(filteredItems[activeIndex - 1]);
    }
  };

  const handleNext = () => {
    if (activeIndex >= 0 && activeIndex < filteredItems.length - 1) {
      setActiveItem(filteredItems[activeIndex + 1]);
    }
  };

  // Keyboard navigation for lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeItem) return;
      if (e.key === "Escape") setActiveItem(null);
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeItem, activeIndex, filteredItems]);

  const handleOpenFolder = (filePath?: string) => {
    const target = filePath || data?.folder_path;
    if (target) {
      screenshotService.openInExplorer(target);
    }
  };

  const handleCopyImage = async (item: ScreenshotItem) => {
    try {
      const url = screenshotService.getImageUrl(item.path);
      const res = await fetch(url);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type]: blob }),
      ]);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      navigator.clipboard.writeText(item.path);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#383832] pb-5">
          <div>
            <div className="mb-2 flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#ddbf61]">
              <span className="h-px w-5 bg-[#ddbf61]" />
              SYSTEM ARCHIVE
            </div>
            <div className="flex items-center gap-3">
              <Camera className="h-6 w-6 text-[#f4d259]" />
              <h1 className="text-2xl font-bold tracking-tight text-[#fceee3]">
                In-Game Captures
              </h1>
            </div>
            <p className="mt-1.5 text-xs text-[#929290]">
              Official in-game photos and screenshots captured directly inside Wuthering Waves.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data?.folder_path && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleOpenFolder()}
                className="h-8 border-[#383832] bg-[#1a1a17] text-xs text-[#c1b9ae] hover:bg-[#252522] hover:text-[#fceee3]"
              >
                <FolderOpen className="mr-1.5 h-3.5 w-3.5 text-[#f4d259]" />
                Open Folder
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => fetchScreenshots(customPath || undefined)}
              className="h-8 border-[#383832] bg-[#1a1a17] text-xs text-[#c1b9ae] hover:bg-[#252522]"
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Desktop Exclusive Warning if visited from pure web */}
        {!isDesktop && (
          <div className="rounded border border-amber-900/60 bg-amber-950/30 p-4 text-xs text-amber-200">
            <p className="font-semibold text-sm text-[#fceee3] mb-1">
              Desktop Mode Required
            </p>
            <p className="text-[#c1b9ae] leading-relaxed">
              This page accesses local game screenshot files directly from your computer storage (<code className="text-[#fceee3] font-mono">Client\Saved\ScreenShot</code>). Run through <strong>WuWa Companion Desktop</strong> to view your gallery.
            </p>
          </div>
        )}

        {/* Directory Bar & Controls */}
        <div className="flex flex-col gap-3 rounded border border-[#2b2b27] bg-[#161614] p-3.5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2 overflow-hidden text-xs text-[#929290]">
            <HardDrive className="h-4 w-4 shrink-0 text-[#777770]" />
            <span className="shrink-0 text-[#777770]">Folder Path:</span>
            <span
              className="truncate font-mono text-[11px] text-[#fceee3] bg-[#20201d] px-2 py-0.5 rounded border border-[#2e2e29]"
              title={data?.folder_path || "Scanning..."}
            >
              {data?.folder_path || "Scanning for game screenshot directory..."}
            </span>
            <button
              type="button"
              onClick={() => setShowPathInput(!showPathInput)}
              className="text-[10px] text-[#f4d259] hover:underline shrink-0 ml-1"
            >
              {showPathInput ? "Close" : "Change"}
            </button>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] text-[#777770]">
            <span>Total:</span>
            <span className="font-bold text-[#fceee3]">{filteredItems.length}</span>
            <span>Photos</span>
          </div>
        </div>

        {/* Custom Path Input Box */}
        {showPathInput && (
          <div className="rounded border border-[#383832] bg-[#1a1a17] p-3 text-xs space-y-2">
            <p className="text-[11px] text-[#929290]">
              Enter custom <code className="text-[#fceee3] font-mono">ScreenShot</code> directory if stored elsewhere:
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={customPath}
                onChange={(e) => setCustomPath(e.target.value)}
                placeholder="Example: D:\[55] GAME\Wuthering Waves\Wuthering Waves Game\Client\Saved\ScreenShot"
                className="h-8 flex-1 rounded border border-[#383832] bg-[#161614] px-3 font-mono text-xs text-[#fceee3] focus:border-[#f4d259] focus:outline-none"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchScreenshots(customPath)}
                className="h-8 border-[#383832] bg-[#22221f] text-xs"
              >
                Apply
              </Button>
            </div>
          </div>
        )}

        {/* Search & Sort Toolbars */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between text-xs">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#777770]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search filename or date..."
              className="h-8 w-full rounded border border-[#383832] bg-[#161614] pl-8 pr-3 text-xs text-[#fceee3] focus:border-[#f4d259] focus:outline-none placeholder:text-[#52524e]"
            />
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#777770]" />
            <span className="text-[11px] text-[#777770]">Sort by:</span>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as any)}
              className="h-8 rounded border border-[#383832] bg-[#1a1a17] px-2.5 text-xs text-[#fceee3] focus:border-[#f4d259] focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="size">File Size</option>
            </select>
          </div>
        </div>

        {/* Gallery Grid */}
        {loading ? (
          <div className="flex h-64 items-center justify-center rounded border border-[#2b2b27] bg-[#161614]">
            <div className="flex flex-col items-center gap-2 text-xs text-[#929290]">
              <RefreshCw className="h-6 w-6 animate-spin text-[#f4d259]" />
              <span>Loading screenshots from storage...</span>
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded border border-[#2b2b27] bg-[#161614] p-6 text-center text-xs text-[#929290]">
            <Camera className="h-10 w-10 text-[#383832] mb-2" />
            <p className="font-semibold text-sm text-[#fceee3]">No screenshots found</p>
            <p className="text-[11px] mt-1 text-[#777770] max-w-sm">
              Take photos in-game using Wuthering Waves' camera mode to populate this archive.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="group relative flex flex-col overflow-hidden rounded border border-[#2e2e29] bg-[#181815] transition-all hover:border-[#f4d259]/60 hover:shadow-lg"
              >
                {/* Thumbnail Image Container */}
                <div
                  onClick={() => setActiveItem(item)}
                  className="relative aspect-video w-full overflow-hidden bg-[#0f0f0e] cursor-pointer"
                >
                  <img
                    src={screenshotService.getImageUrl(item.path)}
                    alt={item.filename}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <span className="rounded-full bg-black/70 p-2 text-[#fceee3] backdrop-blur-xs">
                      <Maximize2 className="h-4 w-4" />
                    </span>
                  </div>
                </div>

                {/* Info & Footer */}
                <div className="flex flex-1 flex-col justify-between p-2.5">
                  <div className="overflow-hidden">
                    <p className="truncate font-mono text-[11px] font-semibold text-[#fceee3]" title={item.filename}>
                      {item.filename}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[#777770]">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {item.formatted_date}
                      </span>
                      <span>{formatBytes(item.file_size)}</span>
                    </div>
                  </div>

                  {/* Actions Toolbar */}
                  <div className="mt-2.5 flex items-center justify-between border-t border-[#262622] pt-2">
                    <button
                      type="button"
                      onClick={() => handleCopyImage(item)}
                      title="Copy image to clipboard"
                      className="flex items-center gap-1 text-[10px] text-[#929290] hover:text-[#fceee3] transition-colors"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenFolder(item.path)}
                      title="Show in Windows Explorer"
                      className="flex items-center gap-1 text-[10px] text-[#929290] hover:text-[#f4d259] transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>Explorer</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-md select-none animate-in fade-in-0 duration-200">
          {/* Top Bar */}
          <div className="flex h-12 items-center justify-between border-b border-[#2b2b27] bg-[#141412] px-4">
            <div className="flex items-center gap-3 overflow-hidden">
              <Camera className="h-4 w-4 text-[#f4d259]" />
              <span className="truncate font-mono text-xs font-semibold text-[#fceee3]">
                {activeItem.filename}
              </span>
              <span className="text-[10px] text-[#777770] hidden sm:inline">
                ({activeIndex + 1} of {filteredItems.length})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleCopyImage(activeItem)}
                className="h-7 text-[11px] border-[#383832] bg-[#1c1c19] text-[#c1b9ae] hover:bg-[#252522]"
              >
                {copiedId === activeItem.id ? (
                  <>
                    <Check className="mr-1 h-3 w-3 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-1 h-3 w-3" />
                    Copy Image
                  </>
                )}
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => handleOpenFolder(activeItem.path)}
                className="h-7 text-[11px] border-[#383832] bg-[#1c1c19] text-[#c1b9ae] hover:bg-[#252522]"
              >
                <FolderOpen className="mr-1 h-3 w-3 text-[#f4d259]" />
                Open Folder
              </Button>

              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="p-1 text-[#929290] hover:text-[#fceee3] transition-colors rounded"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Main Preview Area */}
          <div className="relative flex-1 flex items-center justify-center p-4 overflow-hidden">
            <img
              src={screenshotService.getImageUrl(activeItem.path)}
              alt={activeItem.filename}
              className="max-h-full max-w-full object-contain rounded shadow-2xl"
            />

            {/* Navigation Arrows */}
            {activeIndex > 0 && (
              <button
                type="button"
                onClick={handlePrev}
                className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-[#fceee3] backdrop-blur-xs hover:bg-black/80 transition-colors"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            {activeIndex < filteredItems.length - 1 && (
              <button
                type="button"
                onClick={handleNext}
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-[#fceee3] backdrop-blur-xs hover:bg-black/80 transition-colors"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>

          {/* Bottom Info Bar */}
          <div className="flex h-10 items-center justify-between border-t border-[#2b2b27] bg-[#141412] px-4 font-mono text-[10px] text-[#777770]">
            <span>Captured: {activeItem.formatted_date}</span>
            <span className="truncate max-w-md hidden md:inline text-[9px] opacity-70">
              {activeItem.path}
            </span>
            <span>Size: {formatBytes(activeItem.file_size)}</span>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
