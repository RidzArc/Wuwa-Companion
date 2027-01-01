# WuWa Companion — Desktop App (Tauri v2 + Rust)

Aplikasi desktop native ultra-ringan untuk **WuWa Companion** yang dibangun menggunakan **Tauri v2** dan **Rust**, dirancang khusus untuk berjalan berdampingan dengan Wuthering Waves tanpa membebani RAM & CPU (menggunakan native Windows WebView2, hanya memakan ~40–80MB RAM vs 1GB+ di browser Chromium biasa).

Aplikasi ini mengimplementasikan **Model Opsi A: Live Sync LAN / Local P2P Server**.

---

## ⚡ Fitur Utama Desktop & Sync

1. **Hemat Resource Memori:**
   - Berjalan di native Windows WebView2 runtime.
   - Tidak ada proses browser Chromium berat yang memicu micro-stuttering in-game.

2. **Embedded Rust Live Sync Server (Port `48291`):**
   - Backend Rust menjalankan micro HTTP & WebSocket server asinkron (Axum + Tokio) di `127.0.0.1:48291`.
   - Mengelola state akun, preset build, tim, dan inventaris Echo.
   - Menyimpan persistensi data di disk lokal (`%APPDATA%/com.wuwa.companion/wuwa_companion_sync.json`).

3. **Sinkronisasi Otomatis Dua Arah (Web ↔ Desktop):**
   - Ketika versi web (Chrome, Edge, HP/Tablet di Wi-Fi lokal) dibuka, web otomatis mendeteksi server desktop.
   - Indikator di Sidebar akan berubah hijau: **"Desktop Live Sync: Connected"**.
   - Setiap mutasi data di Web (menambah Echo, lock build, dll.) otomatis di-stream ke Desktop via WebSocket.
   - Bila Desktop app ditutup, versi web tetap berjalan normal dalam mode *Standalone (IndexedDB Dexie)* tanpa gangguan.

---

## 🚀 Cara Menjalankan

### Mode Pengembangan (Dev Mode)

Dari folder root project:
```bash
npm run desktop:dev
```

Atau dari dalam folder `app/`:
```bash
cd app
npm run dev
```

Ini akan:
1. Menjalankan server dev Vite web (`http://localhost:5173`).
2. Mengompilasi kode Rust di `src-tauri`.
3. Membuka jendela desktop WuWa Companion dengan fitur Hot Module Replacement (HMR).

---

### Mode Produksi (Build Release .exe)

Dari folder root:
```bash
npm run desktop:build
```

Hasil installer dan binary executable release akan berada di:
`app/src-tauri/target/release/wuwa-companion-desktop.exe`

---

## 📁 Struktur Folder `app/`

```
app/
├── package.json          # Script Tauri CLI & dependency desktop wrapper
├── src-tauri/
│   ├── Cargo.toml        # Dependensi Rust (Tauri 2, Axum, Tokio, Serde)
│   ├── tauri.conf.json   # Konfigurasi Window, Identifier, & build path
│   ├── build.rs          # Tauri build script
│   └── src/
│       ├── main.rs       # Entry point Windows binary
│       ├── lib.rs        # Inisialisasi Tauri & background sync server
│       └── sync/
│           ├── mod.rs
│           └── server.rs # Axum WebSocket server, broadcast channel, & state manager
```
