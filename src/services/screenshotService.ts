export const DEFAULT_SYNC_PORT = 48291;

export interface ScreenshotItem {
  id: string;
  filename: string;
  path: string;
  file_size: number;
  modified_at: number;
  formatted_date: string;
}

export interface ScreenshotGalleryResponse {
  success: boolean;
  folder_path?: string;
  total_count: number;
  screenshots: ScreenshotItem[];
  message: string;
}

export const screenshotService = {
  /**
   * Fetches the list of all in-game screenshots detected on the machine
   */
  async getScreenshots(customPath?: string): Promise<ScreenshotGalleryResponse> {
    try {
      const query = customPath ? `?path=${encodeURIComponent(customPath)}` : "";
      const response = await fetch(`http://127.0.0.1:${DEFAULT_SYNC_PORT}/api/screenshots${query}`);
      if (!response.ok) {
        return {
          success: false,
          total_count: 0,
          screenshots: [],
          message: `Gagal memuat tangkapan layar (HTTP ${response.status}).`,
        };
      }
      return (await response.json()) as ScreenshotGalleryResponse;
    } catch {
      return {
        success: false,
        total_count: 0,
        screenshots: [],
        message: "Aplikasi desktop WuWa Companion tidak terhubung.",
      };
    }
  },

  /**
   * Returns direct local stream URL for displaying the image
   */
  getImageUrl(filePath: string): string {
    return `http://127.0.0.1:${DEFAULT_SYNC_PORT}/api/screenshot-file?path=${encodeURIComponent(filePath)}`;
  },

  /**
   * Opens the file in Windows Explorer with the file selected
   */
  async openInExplorer(filePath: string): Promise<boolean> {
    try {
      const response = await fetch(`http://127.0.0.1:${DEFAULT_SYNC_PORT}/api/open-explorer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: filePath }),
      });
      if (response.ok) {
        const data = await response.json();
        return Boolean(data.success);
      }
      return false;
    } catch {
      return false;
    }
  },
};
