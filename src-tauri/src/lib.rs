use serde::Deserialize;
use serde_json::{json, Value};

const API_KEY: &str = env!("GEMINI_API_KEY");

#[derive(Deserialize)]
struct Pesan {
    role: String,
    text: String,
}

#[tauri::command]
async fn tanya_ai(
    model: String,
    system: String,
    cari: bool,
    pesan: Vec<Pesan>,
) -> Result<String, String> {
    if API_KEY.is_empty() || API_KEY.starts_with("ISI_") {
        return Err("API key belum dipasang. Isi file api-key.txt lalu jalankan ulang.".into());
    }
    let contents: Vec<Value> = pesan
        .iter()
        .map(|m| json!({ "role": m.role, "parts": [{ "text": m.text }] }))
        .collect();

    let mut body = json!({
        "system_instruction": { "parts": [{ "text": system }] },
        "contents": contents
    });
    if cari {
        body["tools"] = json!([{ "google_search": {} }]);
    }

    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent",
        model.trim()
    );
    let res = reqwest::Client::new()
        .post(url)
        .header("x-goog-api-key", API_KEY)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Gagal terhubung: {e}"))?;

    let status = res.status();
    let v: Value = res.json().await.map_err(|e| format!("Respons tidak valid: {e}"))?;

    if !status.is_success() {
        return Err(v["error"]["message"]
            .as_str()
            .unwrap_or("Terjadi kesalahan dari server.")
            .to_string());
    }

    let teks = v["candidates"][0]["content"]["parts"]
        .as_array()
        .map(|p| p.iter().filter_map(|x| x["text"].as_str()).collect::<Vec<_>>().join(""))
        .unwrap_or_default();

    if teks.is_empty() {
        Err("Respons kosong (mungkin diblokir filter keamanan).".into())
    } else {
        Ok(teks)
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![tanya_ai])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan aplikasi Tauri");
}
