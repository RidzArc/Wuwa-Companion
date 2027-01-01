use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScreenshotItem {
    pub id: String,
    pub filename: String,
    pub path: String,
    pub file_size: u64,
    pub modified_at: u64,
    pub formatted_date: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScreenshotGalleryResponse {
    pub success: bool,
    pub folder_path: Option<String>,
    pub total_count: usize,
    pub screenshots: Vec<ScreenshotItem>,
    pub message: String,
}

/// Discovers the Wuthering Waves ScreenShot directory
pub fn find_screenshot_directory(custom_path: Option<&str>) -> Option<PathBuf> {
    if let Some(cp) = custom_path {
        let p = PathBuf::from(cp);
        if p.is_dir() {
            if p.file_name().and_then(|f| f.to_str()) == Some("ScreenShot") {
                return Some(p);
            }
            let nested = p.join(r"Client\Saved\ScreenShot");
            if nested.is_dir() {
                return Some(nested);
            }
            let game_nested = p.join(r"Wuthering Waves Game\Client\Saved\ScreenShot");
            if game_nested.is_dir() {
                return Some(game_nested);
            }
            return Some(p);
        }
    }

    let known_path = PathBuf::from(r"D:\[55] GAME\Wuthering Waves\Wuthering Waves Game\Client\Saved\ScreenShot");
    if known_path.is_dir() {
        return Some(known_path);
    }

    let candidate_dirs = crate::gacha::detect_game_installations(None);
    for dir in candidate_dirs {
        let p1 = dir.join(r"Client\Saved\ScreenShot");
        if p1.is_dir() {
            return Some(p1);
        }
        let p2 = dir.join(r"Wuthering Waves Game\Client\Saved\ScreenShot");
        if p2.is_dir() {
            return Some(p2);
        }
    }

    None
}

/// Reads all screenshots from the folder, sorted newest first
pub fn load_screenshots(custom_path: Option<&str>) -> ScreenshotGalleryResponse {
    let folder = match find_screenshot_directory(custom_path) {
        Some(f) => f,
        None => {
            return ScreenshotGalleryResponse {
                success: false,
                folder_path: None,
                total_count: 0,
                screenshots: Vec::new(),
                message: "Wuthering Waves ScreenShot folder not found.".to_string(),
            };
        }
    };

    let mut items = Vec::new();

    if let Ok(entries) = std::fs::read_dir(&folder) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }

            let ext = path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_lowercase();

            if ext == "png" || ext == "jpg" || ext == "jpeg" || ext == "webp" {
                let filename = path
                    .file_name()
                    .and_then(|f| f.to_str())
                    .unwrap_or("screenshot.png")
                    .to_string();

                let metadata = match entry.metadata() {
                    Ok(m) => m,
                    Err(_) => continue,
                };

                let file_size = metadata.len();
                let modified_at = metadata
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_millis() as u64)
                    .unwrap_or(0);

                let formatted_date = format_timestamp_or_filename(&filename, modified_at);

                items.push(ScreenshotItem {
                    id: format!("ss_{}", filename.replace('.', "_")),
                    filename,
                    path: path.to_string_lossy().to_string(),
                    file_size,
                    modified_at,
                    formatted_date,
                });
            }
        }
    }

    items.sort_by(|a, b| b.modified_at.cmp(&a.modified_at));

    let total = items.len();
    ScreenshotGalleryResponse {
        success: true,
        folder_path: Some(folder.to_string_lossy().to_string()),
        total_count: total,
        screenshots: items,
        message: format!("Successfully loaded {} screenshots.", total),
    }
}

fn format_timestamp_or_filename(filename: &str, modified_at: u64) -> String {
    let name_without_ext = filename.split('.').next().unwrap_or(filename);
    if name_without_ext.len() >= 14 && name_without_ext.chars().all(|c| c.is_ascii_digit()) {
        let year = &name_without_ext[0..4];
        let month = &name_without_ext[4..6];
        let day = &name_without_ext[6..8];
        let hour = &name_without_ext[8..10];
        let min = &name_without_ext[10..12];
        let sec = &name_without_ext[12..14];
        return format!("{}-{}-{} {}:{}:{}", year, month, day, hour, min, sec);
    }

    if modified_at > 0 {
        return format!("{}", modified_at);
    }

    filename.to_string()
}

pub fn open_in_explorer(target_path: &Path) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        if target_path.is_file() {
            std::process::Command::new("explorer")
                .args(["/select,", &target_path.to_string_lossy()])
                .spawn()
                .map_err(|e| e.to_string())?;
        } else if target_path.is_dir() {
            std::process::Command::new("explorer")
                .arg(&target_path.to_string_lossy().to_string())
                .spawn()
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = target_path;
        Ok(())
    }
}
