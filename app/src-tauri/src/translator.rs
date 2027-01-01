use std::{
    collections::HashMap,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::Duration,
};
use tauri::{Emitter, Manager};
use tokio::sync::RwLock;

use crate::{
    ocr::NativeOcr,
    screen_capture::{capture_subtitle_region, CapturedFrame},
};

pub struct LiveTranslatorState {
    pub is_active: AtomicBool,
    pub cache: RwLock<HashMap<String, String>>,
    pub last_raw_text: RwLock<String>,
}

impl LiveTranslatorState {
    pub fn new() -> Self {
        Self {
            is_active: AtomicBool::new(false),
            cache: RwLock::new(HashMap::new()),
            last_raw_text: RwLock::new(String::new()),
        }
    }
}

#[derive(serde::Serialize, Clone, Debug)]
pub struct SubtitlePayload {
    pub speaker: Option<String>,
    pub original_text: String,
    pub translated_text: String,
    pub is_visible: bool,
}

/// Translates English text to Indonesian using Google Translate endpoint
pub async fn translate_to_indonesian(text: &str) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_millis(3000))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
        .build()
        .map_err(|e| e.to_string())?;

    let url = format!(
        "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=id&q={}",
        urlencoding::encode(text)
    );

    let resp = client.get(&url).send().await.map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("Translate API error: {}", resp.status()));
    }

    let json_text = resp.text().await.map_err(|e| e.to_string())?;
    // Response is JSON array: ["Teks Terjemahan"]
    if let Ok(parsed) = serde_json::from_str::<Vec<String>>(&json_text) {
        if let Some(first) = parsed.into_iter().next() {
            return Ok(first);
        }
    }

    // Fallback: try raw string extraction
    Ok(json_text.trim_matches(|c| c == '[' || c == ']' || c == '"').to_string())
}

/// Checks if the captured frame has high-contrast white/yellow text pixels
fn has_dialogue_text(frame: &CapturedFrame) -> bool {
    let mut high_contrast_count = 0;
    let total_pixels = (frame.width * frame.height) as usize;
    let sample_step = 8; // Sample every 8th pixel for speed

    for i in (0..frame.bgra_bytes.len()).step_by(4 * sample_step) {
        let b = frame.bgra_bytes[i] as u32;
        let g = frame.bgra_bytes[i + 1] as u32;
        let r = frame.bgra_bytes[i + 2] as u32;

        // White/Light text (R > 185, G > 185, B > 185)
        let is_white = r > 185 && g > 185 && b > 185;
        // Yellow/Gold speaker name (R > 180, G > 140, B < 120)
        let is_yellow = r > 180 && g > 140 && b < 120;

        if is_white || is_yellow {
            high_contrast_count += 1;
        }
    }

    // Require at least 0.25% sampled high-contrast pixels
    let sampled_total = total_pixels / sample_step;
    high_contrast_count > (sampled_total / 400)
}

/// Splits speaker name from dialogue text if OCR detected a name on the first line
fn parse_speaker_and_dialogue(ocr_text: &str) -> (Option<String>, String) {
    let clean = ocr_text.trim();
    let lines: Vec<&str> = clean.lines().map(|l| l.trim()).filter(|l| !l.is_empty()).collect();

    if lines.is_empty() {
        return (None, String::new());
    }

    if lines.len() >= 2 {
        let first = lines[0];
        // Speaker names are usually short (1 to 3 words, < 24 chars) and don't end in punctuation
        if first.len() < 24 && !first.ends_with('.') && !first.ends_with('?') && !first.ends_with('!') {
            let dialogue = lines[1..].join(" ");
            return (Some(first.to_string()), dialogue);
        }
    }

    (None, lines.join(" "))
}

/// Starts the background translation loop on a dedicated OS thread
pub fn spawn_translation_loop(app: tauri::AppHandle, state: Arc<LiveTranslatorState>) {
    std::thread::spawn(move || {
        println!("[Live Translator] Dedicated OS worker thread started.");

        let rt = match tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
        {
            Ok(r) => r,
            Err(e) => {
                eprintln!("[Live Translator] Failed to create current_thread runtime: {}", e);
                return;
            }
        };

        rt.block_on(async move {
            let ocr = match NativeOcr::new() {
                Ok(engine) => engine,
                Err(e) => {
                    eprintln!("[Live Translator] Failed to initialize OCR: {}", e);
                    return;
                }
            };

            let mut consecutive_empty_count = 0;

            loop {
                tokio::time::sleep(Duration::from_millis(350)).await;

                if !state.is_active.load(Ordering::SeqCst) {
                    consecutive_empty_count = 0;
                    continue;
                }

                // 1. Capture dialogue region at bottom center (X: 18%..82%, Y: 73%..92%)
                let frame = match capture_subtitle_region(0.18, 0.73, 0.64, 0.19) {
                    Ok(f) => f,
                    Err(err) => {
                        eprintln!("[Live Translator] Capture error: {}", err);
                        continue;
                    }
                };

                // 2. Pre-filter: if region doesn't have dialogue text, hide after 2 ticks
                if !has_dialogue_text(&frame) {
                    consecutive_empty_count += 1;
                    if consecutive_empty_count == 2 {
                        let _ = app.emit(
                            "subtitle_update",
                            SubtitlePayload {
                                speaker: None,
                                original_text: String::new(),
                                translated_text: String::new(),
                                is_visible: false,
                            },
                        );
                    }
                    continue;
                }

                consecutive_empty_count = 0;

                // 3. Native OCR
                let raw_text = match ocr.recognize_bgra_pixels(&frame.bgra_bytes, frame.width, frame.height).await {
                    Ok(t) => t,
                    Err(err) => {
                        eprintln!("[Live Translator] OCR error: {}", err);
                        continue;
                    }
                };

                let clean_raw = raw_text.trim().to_string();
                if clean_raw.len() < 3 {
                    continue;
                }

                // Check if text has changed
                {
                    let last = state.last_raw_text.read().await;
                    if *last == clean_raw {
                        continue; // Same dialogue text, do not re-translate
                    }
                }

                // Update last seen text
                {
                    let mut last = state.last_raw_text.write().await;
                    *last = clean_raw.clone();
                }

                let (speaker, dialogue) = parse_speaker_and_dialogue(&clean_raw);
                if dialogue.is_empty() {
                    continue;
                }

                // 4. Translate dialogue (with cache check)
                let translated = {
                    let cache_read = state.cache.read().await;
                    cache_read.get(&dialogue).cloned()
                };

                let translated_text = match translated {
                    Some(cached) => cached,
                    None => match translate_to_indonesian(&dialogue).await {
                        Ok(res) => {
                            let mut cache_write = state.cache.write().await;
                            cache_write.insert(dialogue.clone(), res.clone());
                            res
                        }
                        Err(err) => {
                            eprintln!("[Live Translator] Translate error: {}", err);
                            dialogue.clone()
                        }
                    },
                };

                // 5. Emit payload to Subtitle Overlay window
                let payload = SubtitlePayload {
                    speaker,
                    original_text: dialogue,
                    translated_text,
                    is_visible: true,
                };

                if let Some(sub_win) = app.get_webview_window("subtitles") {
                    let _ = sub_win.show();
                }

                let _ = app.emit("subtitle_update", payload);
            }
        });
    });
}
