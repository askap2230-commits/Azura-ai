# Panduan mengaktifkan akun (login + sinkron chat)

Semua langkah ini gratis. Tanpa langkah ini aplikasi tetap jalan seperti biasa (tanpa login).

## 1. Buat project Supabase
1. Buka https://supabase.com, daftar, klik **New project**.
2. Setelah jadi, buka **Project Settings → API**. Salin **Project URL** dan **anon public key**.
3. Isi keduanya di `src/supabase-config.js`. Jangan pakai `service_role`.

## 2. Buat tabel riwayat chat
Buka **SQL Editor → New query**, tempel isi `supabase-setup.sql`, klik **Run**.

## 3. Atur login
Di **Authentication**:
- **Sign In / Providers → Email**: aktif. Untuk mulai cepat, matikan **Confirm email**
  (jika dinyalakan, pengguna harus klik tautan di email dulu).
- **URL Configuration → Redirect URLs**: tambahkan `azura://auth-callback`.

## 4. Aktifkan login Google
1. Buka https://console.cloud.google.com → buat project → **APIs & Services → OAuth consent screen** (isi nama app, email).
2. **Credentials → Create credentials → OAuth client ID → Web application**.
3. Pada **Authorized redirect URIs** isi: `https://<ID-PROJECT>.supabase.co/auth/v1/callback`
   (alamat persisnya tertulis di Supabase: **Providers → Google**).
4. Salin **Client ID** dan **Client secret** ke Supabase: **Authentication → Providers → Google**, aktifkan, simpan.

## 5. Build ulang
Upload kode ke GitHub, jalankan workflow, hapus aplikasi lama di HP, install APK baru.

## Batasan yang perlu diketahui
- Login Google diprioritaskan untuk Android. Di desktop gunakan email + password.
- Foto/video/lampiran **tidak ikut tersinkron** (hanya teks chat).
- Kunci Gemini masih tertanam di aplikasi. Login membatasi siapa yang memakai aplikasi, tetapi
  belum melindungi kunci dari orang yang membongkar APK. Untuk itu panggilan Gemini perlu
  dipindah ke server (Supabase Edge Function).
