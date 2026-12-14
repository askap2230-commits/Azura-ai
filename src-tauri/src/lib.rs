use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_opener::OpenerExt;

const API_KEY: &str = env!("GEMINI_API_KEY");
const BASE: &str = "https://generativelanguage.googleapis.com/v1beta/";


fn is_safe_url(url: &str, allow_local: bool) -> Result<(), String> {
    let lower = url.to_ascii_lowercase();
    if lower.contains("169.254.") || lower.contains("0.0.0.0") || lower.contains("[::1]") || lower.contains("metadata.google.internal") {
        return Err("Alamat diblokir demi keamanan jaringan.".into());
    }
    let lokal = ["http://localhost", "http://127.0.0.1", "http://10.0.2.2"]
        .iter()
        .any(|p| lower.starts_with(p));
    if lower.starts_with("https://") {
        return Ok(());
    }
    if allow_local && lokal {
        return Ok(());
    }
    Err(if allow_local {
        "Alamat harus diawali https:// (http:// hanya untuk localhost).".into()
    } else {
        "Alamat harus diawali https://.".into()
    })
}

fn http_client(secs: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(secs))
        .build()
        .map_err(|e| format!("Gagal inisialisasi klien HTTP: {e}"))
}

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
    is_safe_url(&url, true)?;
    let mut req = http_client(180)?.post(&url).json(&body);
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


/// GET JSON ke layanan lain (untuk polling status antrean video AI seperti fal.ai).
#[tauri::command]
async fn http_get(url: String, headers: HashMap<String, String>) -> Result<Value, String> {
    is_safe_url(&url, true)?;
    let mut req = http_client(60)?.get(&url);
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
            .or_else(|| v["detail"].as_str())
            .or_else(|| v["message"].as_str())
            .map(String::from)
            .unwrap_or_else(|| format!("Server membalas status {status}."));
        return Err(m);
    }
    Ok(v)
}

/// Unduh berkas biner (seperti video MP4) dari URL https:// menjadi base64.
#[tauri::command]
async fn http_download(url: String, headers: Option<HashMap<String, String>>) -> Result<String, String> {
    is_safe_url(&url, true)?;
    let mut req = http_client(120)?.get(&url);
    if let Some(hdrs) = headers {
        for (k, v) in hdrs {
            req = req.header(k, v);
        }
    }
    let res = req
        .send()
        .await
        .map_err(|e| format!("Gagal terhubung: {e}"))?;
    if !res.status().is_success() {
        return Err(format!("Gagal mengunduh berkas ({}).", res.status()));
    }
    let bytes = res.bytes().await.map_err(|e| format!("Gagal membaca berkas: {e}"))?;
    if bytes.len() > 100 * 1024 * 1024 {
        return Err("Ukuran berkas melebihi batas aman 100 MB.".into());
    }
    Ok(STANDARD.encode(bytes))
}


/// Panggil Gradio Space di Hugging Face ZeroGPU secara aman.
/// Hanya mengizinkan domain https://*.hf.space agar token HF tidak pernah bocor ke domain lain.
#[tauri::command]
async fn hf_gradio_call(
    space_url: String,
    api_name: String,
    data: Value,
    hf_token: Option<String>,
) -> Result<Value, String> {
    let base = space_url.trim().trim_end_matches('/');
    let host_part = base.strip_prefix("https://").ok_or("URL Space harus diawali https://.")?;
    let host_only = host_part.split('/').next().unwrap_or("");
    if !host_only.ends_with(".hf.space") || host_only.contains('@') || host_only.contains(' ') {
        return Err("URL harus berupa domain resmi Hugging Face Space (*.hf.space).".into());
    }
    let fn_clean = api_name.trim().trim_start_matches('/');
    if fn_clean.is_empty() || fn_clean.contains("..") || fn_clean.contains('/') {
        return Err("Nama endpoint Gradio tidak valid.".into());
    }

    let client = http_client(240)?;
    let post_url = format!("https://{host_only}/gradio_api/call/{fn_clean}");
    let mut req = client.post(&post_url).json(&json!({ "data": data }));
    if let Some(tok) = hf_token.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
        req = req.header("Authorization", format!("Bearer {tok}"));
    }

    let res = req.send().await.map_err(|e| format!("Gagal terhubung ke Hugging Face Space: {e}"))?;
    let status = res.status();
    let body_text = res.text().await.map_err(|e| format!("Respons Space tidak valid: {e}"))?;
    let v: Value = serde_json::from_str(&body_text).unwrap_or_else(|_| json!({ "raw": body_text }));
    if !status.is_success() {
        return Err(format!("Space menolak permintaan ({status}). Cek kuota harian atau token HF."));
    }
    let event_id = v["event_id"]
        .as_str()
        .ok_or("Space tidak mengembalikan event_id.")?;

    let get_url = format!("https://{host_only}/gradio_api/call/{fn_clean}/{event_id}");
    let mut greq = client.get(&get_url);
    if let Some(tok) = hf_token.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
        greq = greq.header("Authorization", format!("Bearer {tok}"));
    }
    let gres = greq.send().await.map_err(|e| format!("Gagal mengambil hasil dari Space: {e}"))?;
    if !gres.status().is_success() {
        return Err(format!("Gagal mengambil hasil video ({}).", gres.status()));
    }
    let sse = gres.text().await.map_err(|e| format!("Gagal membaca stream Space: {e}"))?;

    // Parse SSE lines for "event: error" or "event: complete"
    let mut last_event = "";
    for line in sse.lines() {
        let l = line.trim();
        if let Some(ev) = l.strip_prefix("event:") {
            last_event = ev.trim();
        } else if let Some(d) = l.strip_prefix("data:") {
            let payload = d.trim();
            if last_event == "error" {
                return Err(format!("Antrean ZeroGPU penuh atau gagal: {payload}"));
            }
            if last_event == "complete" {
                let parsed: Value = serde_json::from_str(payload)
                    .map_err(|_| "Format hasil video Space tidak dikenali.".to_string())?;
                return Ok(json!({ "base": format!("https://{host_only}"), "data": parsed }));
            }
        }
    }
    Err("Proses video di Space selesai tanpa hasil (coba ulangi beberapa saat lagi).".into())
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
            http_get,
            http_download,
            hf_gradio_call,
            open_external,
            auth_initial_url
        ])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan aplikasi Tauri");
}
