use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_opener::OpenerExt;

const API_KEY: &str = env!("GEMINI_API_KEY");
const BASE: &str = "https://generativelanguage.googleapis.com/v1beta/";

fn cek_key() -> Result<(), String> {
    if API_KEY.is_empty() || API_KEY.starts_with("ISI_") {
        return Err("API key belum dipasang. Isi file api-key.txt lalu jalankan ulang.".into());
    }
    Ok(())
}

fn pesan_error(v: &Value) -> String {
    v["error"]["message"]
        .as_str()
        .unwrap_or("Terjadi kesalahan dari server.")
        .to_string()
}

/// POST ke Gemini API. `path` contoh: "models/gemini-3.5-flash-lite:generateContent".
/// API key tetap di sisi Rust, tidak pernah sampai ke JavaScript.
#[tauri::command]
async fn gemini_post(path: String, body: Value) -> Result<Value, String> {
    cek_key()?;
    if path.contains("..") || path.starts_with('/') {
        return Err("Path tidak valid.".into());
    }
    let res = reqwest::Client::new()
        .post(format!("{BASE}{path}"))
        .header("x-goog-api-key", API_KEY)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Gagal terhubung: {e}"))?;
    let status = res.status();
    let v: Value = res.json().await.map_err(|e| format!("Respons tidak valid: {e}"))?;
    if !status.is_success() {
        return Err(pesan_error(&v));
    }
    Ok(v)
}

/// GET status operasi (dipakai untuk polling pembuatan video).
#[tauri::command]
async fn gemini_get(path: String) -> Result<Value, String> {
    cek_key()?;
    if path.contains("..") || path.starts_with('/') {
        return Err("Path tidak valid.".into());
    }
    let res = reqwest::Client::new()
        .get(format!("{BASE}{path}"))
        .header("x-goog-api-key", API_KEY)
        .send()
        .await
        .map_err(|e| format!("Gagal terhubung: {e}"))?;
    let status = res.status();
    let v: Value = res.json().await.map_err(|e| format!("Respons tidak valid: {e}"))?;
    if !status.is_success() {
        return Err(pesan_error(&v));
    }
    Ok(v)
}

/// Unduh video hasil pembuat video sebagai base64. Hanya host Google yang boleh,
/// supaya API key tidak bocor ke alamat lain.
#[tauri::command]
async fn gemini_download(uri: String) -> Result<String, String> {
    cek_key()?;
    if !uri.starts_with("https://generativelanguage.googleapis.com/") {
        return Err("Alamat unduhan tidak diizinkan.".into());
    }
    let res = reqwest::Client::new()
        .get(&uri)
        .header("x-goog-api-key", API_KEY)
        .send()
        .await
        .map_err(|e| format!("Gagal terhubung: {e}"))?;
    if !res.status().is_success() {
        return Err(format!("Gagal mengunduh video ({}).", res.status()));
    }
    let bytes = res.bytes().await.map_err(|e| format!("Gagal membaca video: {e}"))?;
    Ok(STANDARD.encode(bytes))
}

/// POST JSON ke layanan lain (AI kompatibel OpenAI, atau webhook aplikasi lain).
/// Hanya https, atau http untuk alamat lokal (mis. Ollama di komputer sendiri).
#[tauri::command]
async fn http_post(
    url: String,
    headers: HashMap<String, String>,
    body: Value,
) -> Result<Value, String> {
    let lokal = ["http://localhost", "http://127.0.0.1", "http://10.0.2.2"]
        .iter()
        .any(|p| url.starts_with(p));
    if !url.starts_with("https://") && !lokal {
        return Err("Alamat harus diawali https:// (http:// hanya untuk localhost).".into());
    }
    let mut req = reqwest::Client::new().post(&url).json(&body);
    for (k, v) in headers {
        req = req.header(k, v);
    }
    let res = req
        .send()
        .await
        .map_err(|e| format!("Gagal terhubung: {e}"))?;
    let status = res.status();
    let teks = res.text().await.map_err(|e| format!("Respons tidak valid: {e}"))?;
    let v: Value = serde_json::from_str(&teks).unwrap_or_else(|_| json!({ "text": teks }));
    if !status.is_success() {
        let m = v["error"]["message"]
            .as_str()
            .or_else(|| v["error"].as_str())
            .or_else(|| v["message"].as_str())
            .map(String::from)
            .unwrap_or_else(|| format!("Server membalas status {status}."));
        return Err(m);
    }
    Ok(v)
}

/// Buka alamat https di browser sistem (dipakai untuk login Google).
#[tauri::command]
fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Alamat tidak diizinkan.".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| format!("Gagal membuka browser: {e}"))
}

/// Alamat azura://... terakhir yang membuka aplikasi (disimpan di sini supaya tidak hilang
/// kalau event terlewat saat aplikasi di latar belakang).
#[derive(Default)]
struct LastUrl(Mutex<Option<String>>);

#[tauri::command]
fn auth_initial_url(app: AppHandle, last: State<'_, LastUrl>) -> Result<Option<String>, String> {
    if let Some(u) = last.0.lock().map_err(|e| e.to_string())?.clone() {
        return Ok(Some(u));
    }
    let cur = app.deep_link().get_current().map_err(|e| e.to_string())?;
    Ok(cur.and_then(|v| v.into_iter().next()).map(|u| u.to_string()))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(LastUrl::default())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| {
            let handle = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                let urls: Vec<String> = event.urls().into_iter().map(|u| u.to_string()).collect();
                if let Some(st) = handle.try_state::<LastUrl>() {
                    if let Ok(mut g) = st.0.lock() {
                        *g = urls.first().cloned();
                    }
                }
                let _ = handle.emit("auth-callback", urls);
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            gemini_post,
            gemini_get,
            gemini_download,
            http_post,
            open_external,
            auth_initial_url
        ])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan aplikasi Tauri");
}
