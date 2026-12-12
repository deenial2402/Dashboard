# Pulse PWA

Aplikasi web statis (Dashboard, Performance, Report, About) yang bisa dipasang di layar utama ponsel. Tanpa build step.

## Struktur
- `index.html`, `styles.css`, `app.js`: aplikasi
- `manifest.json`, `icon.svg`, `sw.js`: pengaturan PWA dan cache offline
- `vercel.json`: konfigurasi deploy

## Jalankan lokal
    npx serve .

Service worker hanya aktif di HTTPS atau localhost.

## Deploy ke Vercel lewat GitHub
1. Buat repositori baru di GitHub, lalu unggah isi folder ini (atau `git init && git add . && git commit -m "init" && git push`).
2. Buka vercel.com, pilih Add New > Project, lalu impor repositori tersebut.
3. Framework Preset: Other. Build Command dan Output Directory dikosongkan.
4. Klik Deploy. Setiap push ke branch utama akan otomatis dideploy ulang.

## Mengganti data
Ubah konstanta `hourly`, `perf`, dan `alerts` di `app.js`, atau ganti dengan `fetch()` ke API/Google Sheets Anda.

## Memperbarui cache offline
Karena sw.js memakai cache-first, naikkan nama `CACHE` di `sw.js` (misalnya `pulse-v2`) setiap kali mengubah file aplikasi, supaya pengguna mendapat versi terbaru.
