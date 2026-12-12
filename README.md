# PKYDC PWA

Aplikasi web statis (Dashboard, Performance, Report, About) yang bisa dipasang di layar utama ponsel. Tanpa build step.

## Struktur
- `index.html`, `styles.css`, `app.js`: aplikasi
- `manifest.json`, `icon.svg`, `sw.js`: pengaturan PWA dan cache offline
- `vercel.json`: konfigurasi deploy

## Jalankan lokal
    npx serve .

Service worker hanya aktif di HTTPS atau localhost.

## Deploy ke Vercel lewat GitHub
1. Buat repositori baru di GitHub, lalu unggah isi folder ini.
2. Buka vercel.com, pilih Add New > Project, lalu impor repositori tersebut.
3. Framework Preset: Other. Build Command dan Output Directory dikosongkan.
4. Klik Deploy.

## Mengisi menu
Isi konten setiap menu di objek `views` pada `app.js`. Setiap fungsi mengembalikan HTML string untuk area konten.

## Memperbarui cache offline
Naikkan nama `CACHE` di `sw.js` setiap kali mengubah file aplikasi, supaya pengguna mendapat versi terbaru.
