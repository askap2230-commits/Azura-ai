use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
struct Pesan {
    role: String,
    text: String,
}

#[tauri::command]
async fn tanya_ai(
    api_key: String,
    model: String,
    system: String,
    cari: bool,
    pesan: Vec<Pesan>,
) -> Result<String, String> {
    if api_key.trim().is_empty() {
        return Err("API key belum diisi.".into());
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
        .header("x-goog-api-key", api_key.trim())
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
