# Azura AI v0.5.0

Asisten AI desktop & Android berbasis **Tauri v2** + **Gemini API**.

## Fitur
- Desain **Liquid Glass**: panel kaca tembus pandang dengan blur, kilau, dan latar cahaya bergerak
- Tema gelap / terang dengan transisi lingkaran halus (mengikuti tema sistem pada pembukaan pertama, lalu tersimpan)
- Animasi halus: pesan muncul bertahap, drawer, kartu, dan tombol (otomatis mati jika sistem memilih "kurangi gerakan")
- Sidebar riwayat melayang di desktop, drawer di layar kecil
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
   git tag v0.5.0 && git push origin v0.5.0
   ```

## Catatan
- `api-key.txt` ada di `.gitignore`. Key tertanam di dalam aplikasi hasil build,
  jadi hanya bagikan installer ke orang tepercaya.
- Ganti model di konstanta `MODEL` pada `src/main.js`.
- Naikkan versi di `package.json`, `src-tauri/Cargo.toml`, dan `src-tauri/tauri.conf.json` bersamaan.
