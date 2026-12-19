#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use chrono::{Local, TimeZone, Timelike};
use coach_core::Api;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_updater::UpdaterExt;

struct AppState {
    api: Api,
    matches: Mutex<HashMap<i64, Value>>,
    loading: tokio::sync::Mutex<()>,
}

fn local_hour(t: i64) -> u32 {
    Local.timestamp_opt(t, 0).single().map(|d| d.hour()).unwrap_or(0)
}

/// Тека встановленого Steam з реєстру Windows.
#[cfg(windows)]
fn steam_dir() -> Option<PathBuf> {
    use std::os::windows::ffi::OsStringExt;
    #[link(name = "advapi32")]
    extern "system" {
        fn RegGetValueW(key: isize, subkey: *const u16, value: *const u16, flags: u32, kind: *mut u32, data: *mut u16, size: *mut u32) -> i32;
    }
    const CURRENT_USER: isize = 0x8000_0001u32 as i32 as isize;
    const TEXT_ONLY: u32 = 2;
    let wide = |text: &str| text.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let (key, value) = (wide(r"Software\Valve\Steam"), wide("SteamPath"));
    let mut buffer = [0u16; 1024];
    let mut size = std::mem::size_of_val(&buffer) as u32;
    // SAFETY: рядки завершені нулем, а size - справжній розмір buffer у байтах
    let code = unsafe {
        RegGetValueW(CURRENT_USER, key.as_ptr(), value.as_ptr(), TEXT_ONLY, std::ptr::null_mut(), buffer.as_mut_ptr(), &mut size)
    };
    let length = (size as usize / 2).saturating_sub(1);
    (code == 0).then(|| std::ffi::OsString::from_wide(&buffer[..length]).into())
}

#[cfg(not(windows))]
fn steam_dir() -> Option<PathBuf> {
    None
}

/// Кеш веб-запитів Steam: гра лишає там адреси записів матчів, які завантажила.
fn steam_cache() -> Option<PathBuf> {
    let dir = steam_dir()?.join("appcache").join("httpcache");
    dir.is_dir().then_some(dir)
}

#[tauri::command]
fn settings(app: AppHandle, state: State<'_, AppState>) -> Value {
    let mut saved: Value = std::fs::read_to_string(state.api.dir.join("settings.json"))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_else(|| json!({}));
    saved["version"] = json!(app.package_info().version.to_string());
    saved
}

#[tauri::command]
async fn find(state: State<'_, AppState>, text: String) -> Result<Vec<Value>, String> {
    let ids = state.api.resolve_account(&text).await?;
    let names = if ids.len() > 1 { state.api.names(&ids).await } else { HashMap::new() };
    Ok(ids.iter().map(|id| json!({"account_id": id, "name": names.get(id)})).collect())
}

#[tauri::command]
async fn load(
    app: AppHandle,
    state: State<'_, AppState>,
    account_id: i64,
    limit: usize,
    remember: Option<bool>,
    fresh: Option<bool>,
    steam: Option<bool>,
) -> Result<Value, String> {
    let _busy = state.loading.try_lock().map_err(|_| "Завантаження вже триває".to_string())?;
    let progress = move |text: &str, done: usize, total: usize| {
        let _ = app.emit("progress", json!({"text": text, "done": done, "total": total}));
    };
    let cache = steam.unwrap_or(false).then(steam_cache).flatten();
    let loaded = state.api.load(account_id, limit, fresh.unwrap_or(false), cache, local_hour, &progress).await?;
    *state.matches.lock().map_err(|e| e.to_string())? = loaded.matches;
    // перегляд чужого профілю не змінює, хто відкривається при запуску
    if remember != Some(false) {
        let _ = std::fs::create_dir_all(&state.api.dir);
        let _ = std::fs::write(
            state.api.dir.join("settings.json"),
            json!({"account_id": account_id, "limit": limit}).to_string(),
        );
    }
    Ok(loaded.data)
}

#[tauri::command]
fn get_match(state: State<'_, AppState>, match_id: i64) -> Option<Value> {
    state.matches.lock().ok()?.get(&match_id).cloned()
}

/// Ніки учасників матчу: підвантажуються, коли матч відкрито.
#[tauri::command]
async fn player_names(state: State<'_, AppState>, ids: Vec<i64>) -> Result<HashMap<i64, String>, String> {
    Ok(state.api.names(&ids).await)
}

#[tauri::command]
async fn check_update(app: AppHandle) -> Result<Option<Value>, String> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    let update = updater.check().await.map_err(|e| e.to_string())?;
    Ok(update.map(|u| json!({"version": u.version, "notes": u.body})))
}

#[tauri::command]
async fn install_update(app: AppHandle) -> Result<(), String> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    let Some(update) = updater.check().await.map_err(|e| e.to_string())? else {
        return Ok(());
    };
    update.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    app.restart();
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let dir = app.path().app_local_data_dir()?.join("data");
            app.manage(AppState {
                api: Api::new(dir),
                matches: Mutex::new(HashMap::new()),
                loading: tokio::sync::Mutex::new(()),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![settings, find, load, get_match, player_names, check_update, install_update])
        .run(tauri::generate_context!())
        .expect("не вдалося запустити Deadlock Coach");
}
