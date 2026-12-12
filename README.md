# Azura AI v0.4.1

Asisten AI desktop & Android berbasis **Tauri v2** + **Gemini API**.

## Fitur
- Antarmuka modern: sidebar riwayat tetap di desktop, drawer di layar kecil
- Tema gelap / terang (tersimpan otomatis)
- Markdown ringan (judul, daftar, kutipan, kode) dengan tombol **Salin**
- Riwayat percakapan tersimpan lokal (maks. 100): dikelompokkan per hari, bisa dicari, diubah namanya, dan dihapus
- Percakapan terakhir dibuka otomatis saat aplikasi dijalankan lagi
- Pesan error berbahasa Indonesia

## Prasyarat
1. Node.js 18+  2. Rust (<https://rustup.rs>)
3. Prasyarat OS Tauri v2: <https://v2.tauri.app/start/prerequisites/>
4. API key: <https://aistudio.google.com/apikey>

## Menjalankan
```bash
# 1. Isi api-key.txt dengan API key Gemini (satu baris)
npm install
npx tauri icon app-icon.png     # membuat src-tauri/icons (sekali saja)
npm run tauri dev
```

## Build installer
```bash
npm run tauri build
```
Hasil: `src-tauri/target/release/bundle/`

## GitHub Actions
1. Repo → **Settings → Secrets and variables → Actions** → tambah secret `GEMINI_API_KEY`
2. Repo → **Settings → Actions → General → Workflow permissions** → *Read and write*
3. Jalankan lewat tab **Actions → Build Azura AI → Run workflow**, atau:
   ```bash
   git tag v0.4.1 && git push origin v0.4.1
   ```

## Catatan
- `api-key.txt` ada di `.gitignore`. Key tertanam di dalam aplikasi hasil build,
  jadi hanya bagikan installer ke orang tepercaya.
- Ganti model di konstanta `MODEL` pada `src/main.js`.
- Naikkan versi di `package.json`, `src-tauri/Cargo.toml`, dan `src-tauri/tauri.conf.json` bersamaan.
