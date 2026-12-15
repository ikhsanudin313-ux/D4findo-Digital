# Panduan Instalasi — D4FINDO Katalog Digital v1.0.0

Arsitektur: **backend** Google Apps Script (REST JSON) + **frontend** statis di GitHub Pages. Login pelanggan dan admin memakai Google.

## Yang disediakan
- Berkas backend (diserahkan terpisah): `appsscript.json`, `Config.gs`, `Db.gs`, `Core.gs`, `Logika.gs`, `Sistem.gs`
- `d4findo-frontend-v1.0.0.zip` (frontend, `index.html` di akar zip)

## A. Backend
1. Buka https://script.google.com/home/projects/create dengan akun pemilik aplikasi. Beri nama "D4FINDO Katalog Digital Backend".
2. Setelan proyek → centang "Tampilkan file manifes appsscript.json di editor".
3. Ganti isi `appsscript.json`. Ganti nama `Kode.gs` menjadi `Config`, isi dengan `Config.gs`. Buat berkas baru `Db`, `Core`, `Logika`, `Sistem` dan tempel isinya. Simpan semua.
4. Pilih fungsi `setupAppEnvironment` (berkas `Sistem.gs`) → Jalankan → beri izin ("Lanjutan" → "Buka ... (tidak aman)" → Izinkan). Tunggu log `=== Setup D4FINDO selesai ===`.
   Setup membuat folder Drive, spreadsheet "Database D4FINDO", data contoh, akun Anda sebagai Admin, kunci sesi otomatis, dan pemicu 1 menit. Aman diulang.
5. Deploy → Deployment baru → Aplikasi web. Jalankan sebagai: Saya. Akses: Siapa saja. Salin URL `/exec`.
6. Uji: buka `URL/exec?ping=1`. Harus tampil teks diawali `{"ok":true`.

## B. Frontend (GitHub Pages)
1. Ekstrak zip. Buka folder hasil ekstrak: di barisnya langsung ada `index.html`, `css`, `js`. **Folder inilah yang di-`git init`.** Pastikan `dir`/`ls` menampilkan `index.html` sebelum `git init`.
2. Edit `js/config.js`: ganti `GAS_API_URL` dengan URL `/exec`. Jangan tambah nilai lain.
3. Buat repository Public di https://github.com/new (tanpa README).
4. Di PowerShell dalam folder itu:
```
git init
git add .
git commit -m "D4FINDO Katalog Digital v1.0.0"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```
   Bila diminta password, pakai Personal Access Token (scope `repo`). Layar tidak menampilkan apa pun saat token ditempel; itu normal.
5. Repository → Settings → Pages → Deploy from a branch → `main` / `/ (root)` → Save. Aktifkan Enforce HTTPS. Situs: `https://USERNAME.github.io/NAMA-REPO/`.

## C. Login Google
1. https://console.cloud.google.com/projectcreate → buat proyek.
2. Google Auth Platform → Branding/Audience: External, lalu Publish app.
3. Clients → Create client → Web application. Authorized JavaScript origins: `https://USERNAME.github.io` (tanpa garis miring). Salin Client ID.
4. Apps Script → Setelan proyek → Properti skrip → tambah `GOOGLE_CLIENT_ID` = Client ID. Simpan.

## D. Masuk pertama
Buka `https://USERNAME.github.io/NAMA-REPO/#/masuk`, masuk dengan Google memakai akun pemilik Apps Script (otomatis Admin). Lalu isi Pengaturan, rapikan Produk, dan uji pesanan dengan akun Google lain.
Tambah admin: spreadsheet "Database D4FINDO" → tab Admin → tambah baris (email, nama, `aktif` = `Ya`).

## Keamanan
- Rahasia (`SESSION_SECRET`, `GOOGLE_CLIENT_ID`, ID spreadsheet/folder) hanya di Script Properties. Jangan taruh di kode, Sheets, atau repository. `config.js` hanya berisi URL `/exec`.
- Siapa pun yang menjadi editor proyek Apps Script dapat melihat Script Properties. Batasi editor.
- Berkas desain pelanggan disimpan di Drive dengan akses "siapa saja yang punya tautan" (hanya admin yang melihat tautannya di aplikasi).
- Tidak ada akses darurat berkata sandi; login hanya lewat Google dan daftar Admin.
- Rotasi: jalankan `rotasiSesi` untuk mengeluarkan semua pengguna.

## Pemeliharaan
- Ubah kode backend: Deploy → Kelola deployment → pensil → Versi baru → Deploy (URL tetap).
- Edit langsung di Sheets baru terlihat ≤ 1 jam; jalankan `bersihkanCache` untuk segera.
- Ubah frontend: `git add .`, `git commit -m "..."`, `git push`, lalu Ctrl+Shift+R.
- Email notifikasi memakai kuota harian Google; status di tab Antrian.

## Catatan
Backend belum diuji di runtime Google (hanya pemeriksaan sintaks). Uji alur login, pesanan, dan ubah status setelah pemasangan.
