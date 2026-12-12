use std::{env, fs};

fn main() {
    println!("cargo:rerun-if-env-changed=GEMINI_API_KEY");
    println!("cargo:rerun-if-changed=../api-key.txt");
    // Prioritas: variabel lingkungan (GitHub Actions secret), lalu file api-key.txt di folder proyek
    let key = env::var("GEMINI_API_KEY")
        .ok()
        .filter(|k| !k.trim().is_empty())
        .or_else(|| fs::read_to_string("../api-key.txt").ok())
        .unwrap_or_default();
    println!("cargo:rustc-env=GEMINI_API_KEY={}", key.trim());
    tauri_build::build()
}
