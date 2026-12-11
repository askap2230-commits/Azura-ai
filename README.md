# AI Asisten (Tauri v2 + Gemini API)

## Prasyarat
1. Node.js 18+  2. Rust (https://rustup.rs)  3. Prasyarat OS Tauri v2:
   https://v2.tauri.app/start/prerequisites/  (Windows: WebView2 + MSVC Build Tools)
4. API key gratis: https://aistudio.google.com/apikey

## Menjalankan
    npm install
    npx tauri icon app-icon.png    # membuat folder src-tauri/icons (WAJIB sekali)
    npm run tauri dev

## Build installer (.exe/.msi/.dmg/.deb/.AppImage)
    npm run tauri build
Hasil: src-tauri/target/release/bundle/

## Catatan
- Nama model bisa diganti di kolom model (mis. gemini-2.5-pro).
- API key disimpan lokal di perangkat pengguna. Jangan menanam key di kode jika aplikasi dibagikan.
- Android/iOS: npm run tauri android init / ios init (butuh SDK terkait).
