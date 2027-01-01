export interface GachaUrlDetection {
  success: boolean;
  url?: string;
  player_id?: string;
  record_id?: string;
  server_id?: string;
  server_area?: string;
  log_path?: string;
  error_code?: string;
  message: string;
}

export const conveneLogService = {
  /**
   * Fetches the latest Gacha Convene Record URL directly from the local WWCP Desktop Daemon
   * Automatically decrypts XOR obfuscated Client.log and checks debug.log
   */
  async detectGachaUrl(customPath?: string): Promise<GachaUrlDetection> {
    try {
      const query = customPath ? `?path=${encodeURIComponent(customPath)}` : "";
      const response = await fetch(`http://127.0.0.1:48291/api/gacha-url${query}`);
      if (!response.ok) {
        return {
          success: false,
          error_code: "SERVER_ERROR",
          message: `Desktop daemon merespons dengan kode HTTP ${response.status}`,
        };
      }
      return (await response.json()) as GachaUrlDetection;
    } catch {
      return {
        success: false,
        error_code: "DESKTOP_OFFLINE",
        message: "Aplikasi desktop WuWa Companion tidak terdeteksi berjalan di background (127.0.0.1:48291). Pastikan aplikasi desktop sudah dibuka.",
      };
    }
  },
};
