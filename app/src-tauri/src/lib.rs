pub mod gacha;
pub mod ocr;
pub mod screen_capture;
pub mod screenshots;
pub mod sync;
pub mod translator;

use gacha::GachaUrlResult;
use screenshots::ScreenshotGalleryResponse;
use std::sync::{atomic::Ordering, Arc};
use sync::{start_sync_server, AppState, DEFAULT_SYNC_PORT};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use translator::{spawn_translation_loop, LiveTranslatorState};

#[tauri::command]
async fn get_sync_status(
    state: tauri::State<'_, AppState>,
) -> Result<sync::ServerHealthResponse, String> {
    let last_synced = *state.last_synced_at.read().await;
    Ok(sync::ServerHealthResponse {
        status: "ok".to_string(),
        app: "wuwa-companion-desktop".to_string(),
        port: DEFAULT_SYNC_PORT,
        version: "0.1.0".to_string(),
        connected_clients: state.active_clients.load(std::sync::atomic::Ordering::SeqCst),
        last_synced_at: last_synced,
    })
}

#[tauri::command]
async fn get_gacha_url(custom_path: Option<String>) -> Result<GachaUrlResult, String> {
    Ok(gacha::extract_gacha_url_from_all_logs(custom_path.as_deref()))
}

#[tauri::command]
async fn get_screenshots(custom_path: Option<String>) -> Result<ScreenshotGalleryResponse, String> {
    Ok(screenshots::load_screenshots(custom_path.as_deref()))
}

#[tauri::command]
async fn open_in_explorer(path: String) -> Result<bool, String> {
    let p = std::path::PathBuf::from(&path);
    screenshots::open_in_explorer(&p).map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
async fn toggle_hud_overlay(app: tauri::AppHandle) -> Result<bool, String> {
    toggle_window_by_label(&app, "overlay")
}

#[tauri::command]
async fn toggle_main_window(app: tauri::AppHandle) -> Result<bool, String> {
    toggle_window_by_label(&app, "main")
}

#[tauri::command]
async fn toggle_live_translator(
    app: tauri::AppHandle,
    state: tauri::State<'_, Arc<LiveTranslatorState>>,
) -> Result<bool, String> {
    let active = toggle_translator_state(&app, &state).await;
    Ok(active)
}

#[tauri::command]
async fn get_live_translator_status(
    state: tauri::State<'_, Arc<LiveTranslatorState>>,
) -> Result<bool, String> {
    Ok(state.is_active.load(Ordering::SeqCst))
}

#[tauri::command]
async fn set_global_hotkey(
    app: tauri::AppHandle,
    new_hotkey: String,
) -> Result<bool, String> {
    let shortcut: Shortcut = new_hotkey.parse().map_err(|e| format!("Format shortcut salah: {:?}", e))?;
    
    let _ = app.global_shortcut().unregister_all();
    app.global_shortcut()
        .register(shortcut)
        .map_err(|e| format!("Gagal meregistrasi shortcut: {:?}", e))?;

    println!("[Hotkey Config] Registered custom shortcut: {}", new_hotkey);
    log::info!("[Hotkey Config] Registered custom shortcut: {}", new_hotkey);
    Ok(true)
}

async fn toggle_translator_state(app: &tauri::AppHandle, state: &Arc<LiveTranslatorState>) -> bool {
    let current = state.is_active.load(Ordering::SeqCst);
    let new_state = !current;
    state.is_active.store(new_state, Ordering::SeqCst);

    if new_state {
        println!("[Live Translator] Activated!");
        log::info!("[Live Translator] Activated!");
        // Clear previous text
        *state.last_raw_text.write().await = String::new();

        if let Some(sub_win) = app.get_webview_window("subtitles") {
            let _ = sub_win.show();
            let _ = sub_win.set_always_on_top(true);
            let _ = sub_win.set_ignore_cursor_events(true);
        }
    } else {
        println!("[Live Translator] Deactivated.");
        log::info!("[Live Translator] Deactivated.");
        if let Some(sub_win) = app.get_webview_window("subtitles") {
            let _ = sub_win.hide();
        }
    }

    new_state
}

fn toggle_window_by_label(app: &tauri::AppHandle, label: &str) -> Result<bool, String> {
    if let Some(window) = app.get_webview_window(label) {
        let is_visible = window.is_visible().unwrap_or(false);
        let is_minimized = window.is_minimized().unwrap_or(false);
        if is_visible && !is_minimized {
            println!("[Window Manager] Hiding window: {}", label);
            log::info!("[Window Manager] Hiding window: {}", label);
            let _ = window.hide();
            Ok(false)
        } else {
            println!("[Window Manager] Showing & focusing window: {}", label);
            log::info!("[Window Manager] Showing & focusing window: {}", label);
            let _ = window.show();
            let _ = window.unminimize();
            let _ = window.set_focus();
            Ok(true)
        }
    } else {
        eprintln!("[Window Manager] Window with label '{}' not found!", label);
        log::error!("[Window Manager] Window with label '{}' not found!", label);
        Err(format!("Window '{}' not found", label))
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let translator_state = Arc::new(LiveTranslatorState::new());
    let translator_state_for_setup = translator_state.clone();
    let translator_state_for_hotkey = translator_state.clone();

    tauri::Builder::default()
        .setup(move |app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            // Manage Translator State
            app.manage(translator_state_for_setup.clone());

            // 1. Setup System Tray Menu (Main, Overlay, Subtitles, Quit)
            let show_main = MenuItem::with_id(app, "show_main", "Show WuWa Companion (F12)", true, None::<&str>)?;
            let show_overlay = MenuItem::with_id(app, "show_overlay", "Toggle HUD Overlay (F11)", true, None::<&str>)?;
            let toggle_trans = MenuItem::with_id(app, "toggle_trans", "Toggle Live Translator (F10)", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Exit", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_main, &show_overlay, &toggle_trans, &quit_item])?;

            let app_handle_for_tray = app.handle().clone();
            let trans_state_for_tray = translator_state_for_setup.clone();

            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |_app, event| match event.id.as_ref() {
                    "show_main" => {
                        let _ = toggle_window_by_label(&app_handle_for_tray, "main");
                    }
                    "show_overlay" => {
                        let _ = toggle_window_by_label(&app_handle_for_tray, "overlay");
                    }
                    "toggle_trans" => {
                        let h = app_handle_for_tray.clone();
                        let s = trans_state_for_tray.clone();
                        tauri::async_runtime::spawn(async move {
                            toggle_translator_state(&h, &s).await;
                        });
                    }
                    "quit" => {
                        println!("[System Tray] User requested quit.");
                        std::process::exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let _ = toggle_window_by_label(tray.app_handle(), "main");
                    }
                })
                .build(app)?;

            // 2. Parse Default Hotkeys
            let f12: Shortcut = "F12".parse().expect("valid shortcut");
            let f11: Shortcut = "F11".parse().expect("valid shortcut");
            let f10: Shortcut = "F10".parse().expect("valid shortcut");
            let alt_f12: Shortcut = "Alt+F12".parse().expect("valid shortcut");
            let alt_f11: Shortcut = "Alt+F11".parse().expect("valid shortcut");
            let alt_f10: Shortcut = "Alt+F10".parse().expect("valid shortcut");

            let f12_clone = f12.clone();
            let f11_clone = f11.clone();
            let f10_clone = f10.clone();
            let alt_f12_clone = alt_f12.clone();
            let alt_f11_clone = alt_f11.clone();
            let alt_f10_clone = alt_f10.clone();

            let trans_state_hotkey = translator_state_for_hotkey.clone();

            app.handle().plugin(
                tauri_plugin_global_shortcut::Builder::new()
                    .with_handler(move |app_handle, shortcut, event| {
                        println!("[Global Hotkey] Triggered: {:?}, state: {:?}", shortcut, event.state());
                        log::info!("[Global Hotkey] Triggered: {:?}, state: {:?}", shortcut, event.state());

                        if event.state() == ShortcutState::Pressed {
                            if shortcut == &f12_clone || shortcut == &alt_f12_clone {
                                println!("[Global Hotkey Action] Toggle MAIN Window triggered!");
                                let _ = toggle_window_by_label(app_handle, "main");
                            } else if shortcut == &f11_clone || shortcut == &alt_f11_clone {
                                println!("[Global Hotkey Action] Toggle HUD OVERLAY Window triggered!");
                                let _ = toggle_window_by_label(app_handle, "overlay");
                            } else if shortcut == &f10_clone || shortcut == &alt_f10_clone {
                                println!("[Global Hotkey Action] Toggle LIVE TRANSLATOR triggered!");
                                let h = app_handle.clone();
                                let s = trans_state_hotkey.clone();
                                tauri::async_runtime::spawn(async move {
                                    toggle_translator_state(&h, &s).await;
                                });
                            }
                        }
                    })
                    .build(),
            )?;

            // Register shortcuts and log results
            for s in [&f12, &f11, &f10, &alt_f12, &alt_f11, &alt_f10] {
                match app.global_shortcut().register((*s).clone()) {
                    Ok(_) => {
                        println!("[Global Hotkey] Registered shortcut: {:?}", s);
                        log::info!("[Global Hotkey] Registered shortcut: {:?}", s);
                    }
                    Err(err) => {
                        eprintln!("[Global Hotkey] FAILED to register shortcut {:?}: {:?}", s, err);
                        log::error!("[Global Hotkey] FAILED to register shortcut {:?}: {:?}", s, err);
                    }
                }
            }

            // 3. Ensure Windows are positioned properly
            if let Some(sub_win) = app.get_webview_window("subtitles") {
                // Position subtitles window at bottom-center of the screen
                let _ = sub_win.set_ignore_cursor_events(true);
                let _ = sub_win.set_always_on_top(true);
            }

            // 4. Start Live Translation Worker Loop
            spawn_translation_loop(app.handle().clone(), translator_state_for_setup.clone());

            // 5. Determine local data persistence path
            let storage_path = match app.path().app_data_dir() {
                Ok(mut dir) => {
                    dir.push("wuwa_companion_sync.json");
                    Some(dir)
                }
                Err(_) => None,
            };

            // 6. Start background Sync Server (Local LAN / WebSocket)
            tauri::async_runtime::block_on(async {
                match start_sync_server(DEFAULT_SYNC_PORT, storage_path).await {
                    Ok(state) => {
                        println!("[Sync Server] Running on http://127.0.0.1:{}", DEFAULT_SYNC_PORT);
                        log::info!("[Tauri] Sync Server running on port {}", DEFAULT_SYNC_PORT);
                        app.manage(state);
                    }
                    Err(err) => {
                        eprintln!("[Sync Server] Failed to start: {}", err);
                        log::error!("[Tauri] Failed to start Sync Server: {}", err);
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            // When closing any window, hide instead of quitting
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                println!("[Window Manager] Window '{}' close requested -> Hiding to tray.", window.label());
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_sync_status,
            get_gacha_url,
            get_screenshots,
            open_in_explorer,
            toggle_hud_overlay,
            toggle_main_window,
            toggle_live_translator,
            get_live_translator_status,
            set_global_hotkey
        ])
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
