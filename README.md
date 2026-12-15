# D4FINDO Katalog Digital — Frontend

Frontend statis (HTML/CSS/JS murni, tanpa framework dan tanpa CDN skrip) untuk katalog cetak foto dan cetak undangan. Backend berjalan di Google Apps Script (berkas terpisah).

## Struktur

```
index.html          ← titik masuk (wajib di root repository)
css/style.css       ← seluruh gaya
js/config.js        ← satu-satunya konfigurasi: URL Aplikasi web (/exec)
js/ui.js            ← format, ikon, toast, dialog
js/api.js           ← klien REST ke Apps Script
js/data.js          ← cache, gabung baca (batch), prefetch
js/pages.js         ← halaman: katalog, detail, masuk, riwayat, dashboard, pesanan, produk, laporan, pengaturan
js/app.js           ← router, kerangka, boot
```

## Mengisi konfigurasi

Buka `js/config.js` dan ganti `GANTI_DENGAN_ID_DEPLOYMENT` dengan ID deployment dari URL Aplikasi web (yang berakhiran `/exec`). Hanya URL itu yang boleh ada di frontend. Tidak ada rahasia, token, atau ID spreadsheet di berkas ini.

## Menjalankan secara lokal

Buka `index.html` lewat server statis apa pun (contoh: `python -m http.server` di folder ini). Login Google hanya berfungsi bila alamat situs sudah terdaftar di *Authorized JavaScript origins* pada OAuth Client ID.

## Catatan kinerja

- Pindah menu tidak memanggil server bila data masih segar (30 detik). Data basi tampil dulu lalu diperbarui di latar.
- Semua baca dalam satu tik digabung menjadi satu panggilan `batch`.
- Setelah menyimpan, hasil bacaan berikutnya ikut dikirim dalam panggilan yang sama (`_sesudah`), sehingga layar langsung terbarui.
- Kursor atau jari di atas tautan menu akan mengambil data lebih dulu.

## Publikasi ke GitHub Pages

Lihat `PANDUAN-INSTALASI.md`. Ringkasnya: folder ini (yang berisi `index.html` di baris teratas) menjadi root repository. Jalankan `git init` di folder ini, bukan di folder induk.
