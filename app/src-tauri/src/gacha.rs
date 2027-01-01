use serde::{Deserialize, Serialize};
use std::fs::File;
use std::io::Read;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GachaUrlResult {
    pub success: bool,
    pub url: Option<String>,
    pub player_id: Option<String>,
    pub record_id: Option<String>,
    pub server_id: Option<String>,
    pub server_area: Option<String>,
    pub log_path: Option<String>,
    pub error_code: Option<String>,
    pub message: String,
}

/// Unmasks obfuscated Wuthering Waves Client.log bytes
pub fn unmask_log_bytes(bytes: &mut [u8]) {
    for b in bytes.iter_mut() {
        if (*b & 1) == 1 {
            *b ^= 0xA5;
        } else {
            *b ^= 0xEF;
        }
    }
}

/// Safely opens a file with read/write sharing on Windows
#[cfg(target_os = "windows")]
fn open_shared_file(path: &Path) -> std::io::Result<File> {
    use std::os::windows::fs::OpenOptionsExt;
    // FILE_SHARE_READ (1) | FILE_SHARE_WRITE (2) | FILE_SHARE_DELETE (4)
    std::fs::OpenOptions::new()
        .read(true)
        .share_mode(0x00000001 | 0x00000002 | 0x00000004)
        .open(path)
}

#[cfg(not(target_os = "windows"))]
fn open_shared_file(path: &Path) -> std::io::Result<File> {
    File::open(path)
}

/// Dynamically locates the Wuthering Waves installation directory
pub fn detect_game_installations(custom_path: Option<&str>) -> Vec<PathBuf> {
    let mut game_dirs = Vec::new();

    // 1. If custom path provided, check it first
    if let Some(cp) = custom_path {
        let p = PathBuf::from(cp);
        if p.exists() {
            game_dirs.push(p);
        }
    }

    // 2. Check running processes on Windows (Wuthering Waves, launcher, Client-Win64-Shipping)
    #[cfg(target_os = "windows")]
    {
        if let Ok(output) = std::process::Command::new("powershell")
            .args([
                "-NoProfile",
                "-Command",
                "Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^(Wuthering Waves|launcher|Client-Win64-Shipping)$' -and $_.Path } | Select-Object -ExpandProperty Path",
            ])
            .output()
        {
            let text = String::from_utf8_lossy(&output.stdout);
            for line in text.lines() {
                let trimmed = line.trim();
                if !trimmed.is_empty() {
                    let proc_path = PathBuf::from(trimmed);
                    if let Some(parent) = proc_path.parent() {
                        game_dirs.push(parent.to_path_buf());
                        if let Some(grandparent) = parent.parent() {
                            game_dirs.push(grandparent.to_path_buf());
                        }
                    }
                }
            }
        }
    }

    // 3. Known drive scan paths
    let drives = ["C", "D", "E", "F", "G", "H"];
    let subfolders = [
        r"[55] GAME\Wuthering Waves",
        r"Wuthering Waves",
        r"Games\Wuthering Waves",
        r"Program Files\Wuthering Waves",
        r"Program Files (x86)\Wuthering Waves",
        r"Epic Games\WutheringWaves",
        r"Epic Games\WutheringWavesj3oFh",
        r"SteamLibrary\steamapps\common\Wuthering Waves",
        r"Program Files (x86)\Steam\steamapps\common\Wuthering Waves",
        r"Kuro Games\Wuthering Waves",
    ];

    for drive in drives {
        for sub in subfolders {
            let p = PathBuf::from(format!(r"{}:\{}", drive, sub));
            if p.exists() && !game_dirs.contains(&p) {
                game_dirs.push(p);
            }
        }
    }

    game_dirs
}

/// Collects all existing candidate log files (Client.log, backup logs, debug.log)
pub fn collect_all_log_files(custom_path: Option<&str>) -> Vec<PathBuf> {
    let mut files = Vec::new();
    let dirs = detect_game_installations(custom_path);

    for dir in dirs {
        // Option A: dir is "Wuthering Waves" root folder containing "Wuthering Waves Game"
        let potential_bases = [
            dir.clone(),
            dir.join("Wuthering Waves Game"),
            dir.join(r"Client\Saved\Logs"),
        ];

        for base in potential_bases {
            let client_log = base.join(r"Client\Saved\Logs\Client.log");
            if client_log.is_file() && !files.contains(&client_log) {
                files.push(client_log);
            }

            let direct_client_log = base.join("Client.log");
            if direct_client_log.is_file() && !files.contains(&direct_client_log) {
                files.push(direct_client_log);
            }

            // Also check debug.log from embedded KRSDK WebView
            let debug_log = base.join(r"Client\Binaries\Win64\ThirdParty\KrPcSdk_Global\KRSDKRes\KRSDKWebView\debug.log");
            if debug_log.is_file() && !files.contains(&debug_log) {
                files.push(debug_log);
            }

            // Check Client-backup*.log files in Logs directory
            let logs_dir = if base.join(r"Client\Saved\Logs").is_dir() {
                base.join(r"Client\Saved\Logs")
            } else if base.is_dir() && base.ends_with("Logs") {
                base
            } else {
                continue;
            };

            if let Ok(entries) = std::fs::read_dir(logs_dir) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    if let Some(file_name) = path.file_name().and_then(|f| f.to_str()) {
                        if (file_name.starts_with("Client") && file_name.ends_with(".log"))
                            && !files.contains(&path)
                        {
                            files.push(path);
                        }
                    }
                }
            }
        }
    }

    // Sort by LastWriteTime descending (newest file first)
    files.sort_by(|a, b| {
        let meta_a = a.metadata().and_then(|m| m.modified()).ok();
        let meta_b = b.metadata().and_then(|m| m.modified()).ok();
        meta_b.cmp(&meta_a)
    });

    files
}

/// Parses the latest gacha convene record URL from existing log files
pub fn extract_gacha_url_from_all_logs(custom_path: Option<&str>) -> GachaUrlResult {
    let candidate_files = collect_all_log_files(custom_path);

    if candidate_files.is_empty() {
        return GachaUrlResult {
            success: false,
            url: None,
            player_id: None,
            record_id: None,
            server_id: None,
            server_area: None,
            log_path: None,
            error_code: Some("GAME_NOT_FOUND".to_string()),
            message: "Folder instalasi Wuthering Waves tidak ditemukan secara otomatis. Silakan masukkan path folder game secara manual.".to_string(),
        };
    }

    let mut last_inspected_path = None;

    for path in candidate_files {
        last_inspected_path = Some(path.to_string_lossy().to_string());

        let mut file = match open_shared_file(&path) {
            Ok(f) => f,
            Err(_) => continue,
        };

        let mut buffer = Vec::new();
        if file.read_to_end(&mut buffer).is_err() {
            continue;
        }

        // 1. Try plain text matching first
        let plain_text = String::from_utf8_lossy(&buffer);
        if let Some(url) = find_gacha_url_in_text(&plain_text) {
            return build_success_result(url, &path);
        }

        // 2. Try unmasking XOR obfuscation
        unmask_log_bytes(&mut buffer);
        let unmasked_text = String::from_utf8_lossy(&buffer);
        if let Some(url) = find_gacha_url_in_text(&unmasked_text) {
            return build_success_result(url, &path);
        }
    }

    GachaUrlResult {
        success: false,
        url: None,
        player_id: None,
        record_id: None,
        server_id: None,
        server_area: None,
        log_path: last_inspected_path,
        error_code: Some("NO_RECORD_FOUND".to_string()),
        message: "File log game berhasil ditemukan, namun URL riwayat belum tercatat. Buka menu Convene di dalam game, lalu klik tombol 'History' sekali agar Kuro Games mencatat link sesi.".to_string(),
    }
}

fn find_gacha_url_in_text(text: &str) -> Option<String> {
    let mut latest_url: Option<String> = None;
    let markers = [
        "https://aki-gm-resources",
        "https://gmserver-api",
        "/aki/gacha/index.html#/record",
    ];

    for line in text.lines() {
        for marker in markers {
            if let Some(start_idx) = line.find(marker) {
                // If marker doesn't start with https://, try finding https:// in the line
                let url_start = if marker.starts_with("https://") {
                    start_idx
                } else if let Some(h) = line[..start_idx].rfind("https://") {
                    h
                } else {
                    continue;
                };

                let sub = &line[url_start..];
                let end_idx = sub
                    .find(|c: char| c.is_whitespace() || c == '"' || c == '\'' || c == '<' || c == '>' || c == '\0')
                    .unwrap_or(sub.len());
                let candidate = sub[..end_idx].trim().to_string();

                if candidate.contains("record_id") || candidate.contains("player_id") || candidate.contains("/record?") {
                    latest_url = Some(candidate);
                }
            }
        }
    }

    latest_url
}

fn build_success_result(url: String, path: &Path) -> GachaUrlResult {
    let player_id = extract_query_param(&url, "player_id")
        .or_else(|| extract_query_param(&url, "playerId"));
    let record_id = extract_query_param(&url, "record_id");
    let server_id = extract_query_param(&url, "svr_id")
        .or_else(|| extract_query_param(&url, "serverId"));
    let server_area = extract_query_param(&url, "svr_area");

    GachaUrlResult {
        success: true,
        url: Some(url),
        player_id,
        record_id,
        server_id,
        server_area,
        log_path: Some(path.to_string_lossy().to_string()),
        error_code: None,
        message: "Berhasil membaca riwayat convene dari file log game!".to_string(),
    }
}

fn extract_query_param(url: &str, param_name: &str) -> Option<String> {
    let key = format!("{}=", param_name);
    if let Some(pos) = url.find(&key) {
        let after = &url[pos + key.len()..];
        let end = after.find('&').unwrap_or(after.len());
        let val = &after[..end];
        if !val.is_empty() {
            return Some(val.to_string());
        }
    }
    None
}
