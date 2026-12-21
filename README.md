# Azura AI v1.4.2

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

## Baru di v0.7.0: mode suara
Ketuk ikon gelombang di samping tombol kirim (atau **+ → Mode suara**) lalu bicara. Azura mendeteksi saat kamu selesai bicara, menjawab dengan suara, lalu mendengarkan lagi. Ketuk bulatan untuk langsung mengirim atau menyela jawaban. Pilih suara (Kore, Puck, Aoede, Charon, Zephyr) dan bisukan mikrofon dari layar yang sama. Percakapan suara masuk ke riwayat chat.
- Alur: rekam → Gemini memahami audio → Gemini TTS bersuara (cadangan: suara bawaan perangkat). Jeda per giliran sekitar 3-6 detik, bukan real-time penuh.
- Nada suara mengikuti suasana hati Azura.
- Gunakan headset atau volume rendah agar mikrofon tidak menangkap suara Azura sendiri.
- Android: izin RECORD_AUDIO ditambahkan otomatis oleh workflow; macOS: lewat `src-tauri/Info.plist`.

## Baru di v0.6.0
Semua fitur ada di satu tombol **+** (kiri bawah kotak chat); tombol kirim pindah ke kanan.
- **Lampiran**: foto, video, PDF, teks/CSV/kode, audio (tempel dengan Ctrl+V atau seret ke jendela juga bisa). Batas total ±18 MB per pesan.
- **Buat gambar** (Nano Banana) dan **buat video** (Gemini Omni Flash, butuh API key akun berbayar). Gambar bisa diedit lewat tombol "Ubah gambar ini".
- **Pencarian web** (Google Search grounding) dengan daftar sumber.
- **Mode Pro**: model lebih kuat + pencarian web + eksekusi kode + aturan verifikasi. Lebih teliti, **bukan jaminan 100% akurat**.
- **Mode Curhat**: didengerin dulu, tanpa ceramah. Ada aturan keamanan untuk tanda krisis.
- **Emosi Azura**: setiap jawaban membawa suasana hati (badge di avatar, chip di atas, warna latar ikut berubah).
- **Skill**: pasang dari pustaka, buat sendiri, impor/ekspor JSON. **AI lain**: hubungkan layanan kompatibel OpenAI, panggil dengan `@nama`.
- **Plugin**: baca tautan, eksekusi kode, dan webhook ke aplikasi lain (`/perintah`).
- **Sistem desain**: warna aksen, font, ukuran teks, sudut, blur kaca, animasi.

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
   git tag v1.4.2 && git push origin v1.4.2
   ```

## Catatan
- `api-key.txt` ada di `.gitignore`. Key tertanam di dalam aplikasi hasil build,
  jadi hanya bagikan installer ke orang tepercaya.
- Ganti model di konstanta `MODELS` pada `src/main.js` (chat, pro, image, video).
- Kunci API untuk "AI lain" disimpan di localStorage perangkat (tanpa enkripsi). Kunci Gemini tetap hanya di sisi Rust.
- Klik chip sumber web menyalin tautannya (membuka browser belum dipasang).
- Gambar/video buatan dan lampiran disimpan lokal di IndexedDB, ikut terhapus saat percakapan dihapus.
- Naikkan versi di `package.json`, `src-tauri/Cargo.toml`, dan `src-tauri/tauri.conf.json` bersamaan.

## Catatan v0.8.2
Fitur video dimatikan (butuh API berbayar). Untuk menyalakan lagi: ubah `VIDEO_AKTIF` menjadi `true` di bagian atas `src/main.js`.

## Build APK Android lewat GitHub Actions

Paket ini menyertakan workflow khusus Android di `.github/workflows/build-android.yml`.

1. Unggah/push seluruh folder proyek ke repository GitHub milikmu.
2. Buka **Settings → Secrets and variables → Actions → New repository secret**.
3. Buat secret bernama `GEMINI_API_KEY` dan isi dengan API key Gemini milikmu.
4. Buka tab **Actions → Build Azura AI Android APK → Run workflow**.
5. Setelah selesai, buka hasil run dan unduh artifact **Azura-AI-Android-APK**. Di dalamnya ada `Azura-AI.apk` dan `Azura-AI-Android.zip`.
6. Pindahkan APK ke ponsel Android, lalu buka untuk memasang. Jika diminta, izinkan instalasi dari sumber tersebut.

**Penting:** build ini membutuhkan GitHub Actions karena lingkungan lokal harus memiliki Rust, Android SDK, dan NDK. APK ditandatangani dengan kunci sementara untuk build tersebut; versi berikutnya mungkin perlu menghapus aplikasi lama sebelum memasang APK baru. API key Gemini dikompilasi ke aplikasi sesuai arsitektur proyek saat ini, jadi jangan membagikan APK secara publik atau ke orang yang tidak dipercaya.


## Companion Skill (v1.4.2)

The optional virtual companion is available quietly in **Tambah fitur → Skill & AI lain → Skill → Pustaka** as **Teman Virtual**. It is not shown as a prominent chat mode or in the main settings menu. Install or disable it from the Skills panel. The isolated persona module at `src/intimate-companion.js` contributes instructions to Gemini `system_instruction` only while the skill is enabled and the user has confirmed they are at least 18.

- Uses the existing local settings store and skill activation toggle.
- Disabling or removing the skill removes the Companion prompt layer; the standard Azura persona remains active.
- The module does not disable or bypass model/provider safety policies.

## Tampilan Mono Liquid Glass
- Warna hanya hitam dan putih (mengikuti tema gelap/terang), efek kaca cair di semua panel.
- Logo diperkecil dan monokrom; `logo.png` berwarna abu-putih dan dibalik otomatis di tema terang.
- Intro baru: gelembung menyatu menjadi bola kaca berisi logo (klik, Enter, atau Esc untuk melewati).
- Pergantian tema beranimasi (lingkaran melebar dari tombol tema).
- Tombol profil dan tema ada di bawah sidebar.
- Setelah mengganti `app-icon.png`, jalankan `npx tauri icon app-icon.png` agar ikon aplikasi ikut berubah (CI sudah melakukannya).

## Karakter 3D (mode suara)
- Karakter VTuber chibi hitam-putih dibuat dari bentuk dasar three.js (`src/avatar.js`), tanpa file model, jadi jalan offline.
- three.js r149 (MIT) ada di `src/vendor/` karena CSP aplikasi hanya mengizinkan skrip lokal.
- Mulutnya mengikuti level suara, mengedip, mengikuti kursor/sentuhan, dan ekspresinya berubah sesuai mood (senang, sedih, kaget, mikir, dll.).
- Kalau WebGL tidak tersedia, aplikasi otomatis kembali menampilkan logo di bulatan suara.
- Bar atas kini overlay: tanpa kotak, hanya bingkai blur yang memudar.


## Azura AI v1.4.0 — Signature Redesign

- Identitas visual diperbarui ke palet Starlight Violet, Indigo, dan Aurora Cyan.
- Mode suara mendapat tampilan panggung karakter yang lebih khas Azura, bukan lagi orb generik.
- Pilihan suara diberi nama dan deskripsi yang lebih mudah dipahami; ID suara provider tetap kompatibel.
- Penyempurnaan prioritas pemilihan TTS Bahasa Indonesia dan tempo bicara browser agar lebih nyaman didengar.
- Default avatar diarahkan ke kombinasi warna rambut ungu, mata cyan, outfit indigo, dan aksen aurora.

Catatan: kualitas suara browser tetap bergantung pada voice pack yang tersedia di perangkat. Untuk suara neural, gunakan opsi Gemini TTS dan pastikan API key serta akses model tersedia.


## Azura AI v1.4.1 — Oceanlight 3D

- Palet ungu dihapus dari lapisan redesign: identitas baru memakai deep navy, ocean teal, cyan lembut, dan pearl.
- Default karakter 3D memakai rambut navy-teal, mata teal bercahaya, outfit navy, serta aksen cyan.
- Karakter tetap berupa model 3D real-time berbasis Three.js (bukan gambar 2D atau avatar statis). Model mendukung rotasi dan animasi ekspresi.
- Tampilan voice diselaraskan dengan identitas Oceanlight Azura.
