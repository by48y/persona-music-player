# Velvet Radio — Persona Sound Archive

Pemutar soundtrack Persona buatan penggemar untuk belajar desain web. Bukan situs resmi dan tidak berafiliasi dengan ATLUS atau SEGA.

```sh
python -m http.server 8400
```

Buka `http://localhost:8400`. Pilih dunia, lalu klik lagu. Koneksi ke YouTube diperlukan. Jika browser membatasi autoplay, tekan **Putar** lagi atau gunakan kontrol video. Iframe yang terlihat dipertahankan saat bernavigasi di situs, bukan untuk pemutaran ketika tab disembunyikan.

`npm ci && npm test` menjalankan pemeriksaan Playwright memakai Chrome yang terpasang. Uji deterministik memakai simulasi API, bukan stream. `BROWSER_CHANNEL=msedge` juga didukung.

## Sumber

- Musik: ATLUS GAME MUSIC dan rekaman berlisensi yang dikirim NexTone Inc. ke kanal Topic. Tautan per lagu ada di halaman **Tentang**. Untuk P4, tiga lagu memakai rekaman OST Persona 4/Golden, bukan aransemen Revival.
- Visual: cuplikan dan artwork Persona milik ATLUS/SEGA dari paket referensi. Rincian tersedia di [daftar sumber](referensi-banyak/gambar/SUMBER-GAMBAR.md). Perangkat MP3, CRT, dan kaset adalah ilustrasi CSS.
- Font: Barlow Condensed dan Space Grotesk via Google Fonts (SIL Open Font License).
- Visualisasi berbasis waktu pemutaran dan estimasi tempo, bukan analisis audio dari YouTube.