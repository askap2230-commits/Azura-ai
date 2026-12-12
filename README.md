# AI Asisten (Tauri v2 + Gemini API)

## Fitur
- Chat dengan Gemini API (`gemini-2.5-flash` atau model lain sesuai pilihan)
- Dukungan **Google Search** grounding
- Tombol **Tema Gelap / Terang** (`🌙 Gelap` / `☀️ Terang`) yang tersimpan otomatis

## Prasyarat
1. Node.js 18+
2. Rust (<https://rustup.rs>)
3. Prasyarat OS Tauri v2: <https://v2.tauri.app/start/prerequisites/> (Windows: WebView2 + MSVC Build Tools)
4. API key gratis: <https://aistudio.google.com/apikey>

## Menjalankan Lokal
```bash
# 1. Isi api-key.txt dengan API key Gemini (satu baris, jangan di-commit)
npm install
npx tauri icon app-icon.png    # membuat folder src-tauri/icons (WAJIB sekali)
npm run tauri dev
```

## Build Installer Lokal
```bash
npm run tauri build
```
Hasil build berada di `src-tauri/target/release/bundle/`.

## Push ke GitHub & Jalankan GitHub Actions
Workflow `.github/workflows/build.yml` sudah siap untuk build otomatis (Windows, Linux, macOS) dan membuat GitHub Release.

1. Tambahkan secret `GEMINI_API_KEY` di repo GitHub:
   **Settings → Secrets and variables → Actions → New repository secret**
2. Push kode ke GitHub:
   ```bash
   git init
   git add .
   git commit -m "Rapikan UI dan tambah tombol tema gelap/terang"
   git branch -M main
   git remote add origin https://github.com/USERNAME/REPO.git
   git push -u origin main
   ```
3. Jalankan GitHub Actions dengan salah satu cara:
   - **Otomatis via tag versi**:
     ```bash
     git tag v0.1.0
     git push origin v0.1.0
     ```
   - **Manual**: buka tab **Actions** di GitHub → pilih **Build AI Asisten** → klik **Run workflow**.

## Catatan
- File `api-key.txt` sudah masuk `.gitignore` agar API key lokal tidak ikut ter-push ke GitHub.
- Nama model bisa diganti di kolom model (mis. `gemini-2.5-pro`).
