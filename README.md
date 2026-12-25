# Persona Music Player

Pemutar musik web interaktif dengan tiga identitas visual autentik dari seri **Persona 3 Reload**, **Persona 4 Revival**, dan **Persona 5 Royal** — lengkap dengan player fisik khas masing-masing seri, koreografi motion 60fps, efek suara menu prosedural, serta visualisasi beat **bass nyata** menggunakan Web Audio API dari berkas audio lokal offline.

**Live Demo:** [https://by48y.github.io/persona-music-player/](https://by48y.github.io/persona-music-player/)

> **Catatan:** Proyek ini merupakan karya buatan penggemar (*fan-made project*) untuk tujuan belajar desain antarmuka, animasi web, dan pemrosesan audio. Bukan situs resmi Atlus, SEGA, ataupun P-Studio.

---

## Tangkapan Layar

### Layar Pilih Tema (Desktop & Mobile)

| Pilih Tema — Desktop (`1440×900`) | Pilih Tema — Mobile (`390×844`) |
| :---: | :---: |
| ![Layar Pilih Tema Desktop](docs/screenshots/desktop-01-theme-select.png) | ![Layar Pilih Tema Mobile](docs/screenshots/mobile-01-theme-select.png) |

### Persona 3 Reload — *Arus* (Kelas Biru & MP3 Makoto Yuki)

| Landing Page P3R | Player MP3 Makoto Yuki (`Orpheus Core M-01`) |
| :---: | :---: |
| ![Landing Persona 3 Reload](docs/screenshots/desktop-02-landing-p3r.png) | ![Player MP3 Persona 3 Reload](docs/screenshots/desktop-03-player-p3r.png) |

### Persona 4 Revival — *Siaran* (Kelas Proyektor & TV CRT Midnight Channel)

| Landing Page P4R | Player TV CRT Midnight Channel |
| :---: | :---: |
| ![Landing Persona 4 Revival](docs/screenshots/desktop-06-landing-p4r.png) | ![Player TV CRT Persona 4 Revival](docs/screenshots/desktop-07-player-p4r.png) |

### Persona 5 Royal — *Perampokan* (Stasiun Merah & Kaset Phantom Thieves)

| Landing Page P5R | Player Kaset Phantom Thieves |
| :---: | :---: |
| ![Landing Persona 5 Royal](docs/screenshots/desktop-04-landing-p5r.png) | ![Player Kaset Persona 5 Royal](docs/screenshots/desktop-05-player-p5r.png) |

---

## Fitur Utama

- **Tiga Tema Autentik Persona (Bukan Template Ganti Warna)**
  - **Persona 3 Reload**: Layar kelas biru + potret Makoto Yuki, daftar lagu miring `-8.5°`, serta pemutar MP3 silinder gantung lengkap dengan layar OLED marquee, tombol fisik langsung di badan MP3, kabel earphone clip-on, riak air, dan spektrum melingkar.
  - **Persona 4 Revival**: Kelas malam hangat dengan proyektor menembak logo ke papan tulis, panel pop kuning-pelangi + Yu Narukami, serta TV CRT kayu retro dengan tombol Play, kenop ganti saluran (disertai ledakan static singkat), osiloskop kromatik, dan bar spektrum pelangi.
  - **Persona 5 Royal**: Stasiun kereta merah-hitam bergaya Phantom Thieves + Joker, daftar lagu miring bergerigi + Calling Card, serta kaset merah-hitam dengan tipografi surat tebusan, dua gulungan yang berputar sinkron saat play (dan berhenti saat pause), tombol Play menyayat, dan cap stempel merah Phantom Thieves.
- **Motion 60fps Berbasis GSAP & Properti Kompositor**
  - Animasi menggunakan properti ramah GPU (`transform`, `opacity`, `clip-path`) dengan parallax multi-lapis desktop, stagger daftar lagu, pendulum MP3, serta transisi halaman unik per seri: **kartu Tarot berbalik + riak air** (P3R), **static TV + tabung CRT menyala** (P4R), dan **sayatan diagonal merah-hitam-putih** (P5R).
- **Visualisasi Bass Nyata (Web Audio API)**
  - Memakai `AnalyserNode` (`fftSize: 2048`) langsung pada elemen `<audio>` lokal untuk mengekstrak sinyal frekuensi rendah (`20–150 Hz`), deteksi *bass onset*, dan spektrum multi-band secara real-time. Visualisasi otomatis meluruh ke `0` saat jeda (*pause*) dan kembali menyala saat lagu dilanjutkan (*play*).
- **Bunyi Menu Khas Seri (Procedural SFX)**
  - Sintesis audio ringan latensi nol melalui Web Audio API (*glass blip* P3R, klik kenop mekanis P4R, *clack/slash* P5R) dilengkapi tombol bisu SFX.
- **Audio Persisten Lintas Menu & Tema**
  - Lagu tetap berputar mulus ketika pengguna kembali ke daftar lagu, membuka Layar Pilih Tema, atau berpindah ke tema seri lain — tampil lewat *mini-player* adaptif di bagian atas (desktop) atau bawah (mobile).
- **Favorit & Antrean Putar (*Queue*) Persisten**
  - Daftar favorit, antrean putar, volume, status bisu SFX, dan preferensi gerak tersimpan otomatis di `localStorage` (`persona_player_v1`).
- **Pencarian Instan & Saringan Suasana**
  - Saring lagu secara real-time berdasarkan judul, artis, atau suasana (*Semua*, *Semangat*, *Pertempuran*, *Santai*, *Sedih*) dengan tampilan kontrol mengikuti tema aktif.
- **Mode Gerak Berkurang (*Reduced Motion*)**
  - Menghormati pengaturan OS `prefers-reduced-motion` dan menyediakan sakelar manual di modal **Pengaturan** — mengganti transisi menjadi crossfade 160ms sambil menjaga seluruh tombol dan visualisasi tetap berfungsi penuh.
- **100% Audio Lokal Offline**
  - Semua 12 trek diputar langsung dari `public/audio/` tanpa embed YouTube dan tanpa dialog unggah/pilih berkas.

### Pintasan Keyboard

| Tombol | Fungsi |
| :--- | :--- |
| `Space` | Putar / Jeda lagu |
| `◀` / `▶` | Geser sorotan tema (Pilih Tema) / Lagu sebelumnya & berikutnya |
| `▲` / `▼` | Navigasi daftar lagu |
| `1` / `2` / `3` | Pindah cepat ke tema P3R / P4R / P5R |
| `Enter` | Masuk ke tema tersorot / Putar lagu terpilih |
| `Esc` | Kembali ke halaman sebelumnya / Tutup modal |
| `M` | Bisu / Nyalakan bunyi menu (SFX) |
| `F` | Tambah / Hapus lagu aktif dari Favorit |
| `Q` | Buka / Tutup panel Antrean & Favorit |

---

## Cara Menjalankan Secara Lokal

Prasyarat: **Node.js 20+** (disarankan Node 22) dan **npm**.

```bash
# 1. Clone repositori
git clone https://github.com/by48y/persona-music-player.git
cd persona-music-player

# 2. Pasang dependensi
npm install

# 3. Jalankan server pengembangan (Vite HMR)
npm run dev

# 4. Bangun bundel produksi (termasuk pengecekan TypeScript)
npm run build

# 5. Pratinjau hasil build produksi secara lokal
npm run preview
```

---

## Cara Mengganti Berkas Audio Lokal (12 Trek Offline)

Website ini **tidak memakai embed YouTube** dan **tidak memakai pemilih/unggah berkas** di browser — pemutaran berjalan 100% offline langsung dari folder `public/audio/`.

Repositori sudah menyertakan 12 berkas MP3 bawaan berupa *fan-tribute instrumental groove* aman hak cipta agar audio dan visualisasi bass Web Audio API langsung berjalan saat dibuka. Untuk memutar koleksi berkas `.mp3` pribadi Anda secara lokal:

1. Siapkan berkas `.mp3` lokal milik Anda sendiri.
2. Timpa berkas di folder `public/audio/{p3r,p4r,p5r}/` dengan **nama berkas persis seperti tabel di bawah**.
3. **Tidak perlu mengubah satu baris kode pun** — durasi lagu dan spektrum bass akan terbaca otomatis dari berkas baru saat halaman dimuat ulang (`npm run dev` atau `npm run build`).

| # | Seri | Judul Lagu | Path Berkas Lokal (`public/...`) | Suasana |
| :-: | :--- | :--- | :--- | :--- |
| 01 | Persona 3 Reload | Full Moon Full Life | `public/audio/p3r/full-moon-full-life.mp3` | Semangat |
| 02 | Persona 3 Reload | Mass Destruction | `public/audio/p3r/mass-destruction.mp3` | Pertempuran |
| 03 | Persona 3 Reload | Color Your Night | `public/audio/p3r/color-your-night.mp3` | Santai |
| 04 | Persona 3 Reload | Memories of You | `public/audio/p3r/memories-of-you.mp3` | Sedih |
| 05 | Persona 4 Revival | Reach Out To The Truth -Revival- | `public/audio/p4r/reach-out-to-the-truth.mp3` | Pertempuran |
| 06 | Persona 4 Revival | Your Affection | `public/audio/p4r/your-affection.mp3` | Semangat |
| 07 | Persona 4 Revival | Signs of Love | `public/audio/p4r/signs-of-love.mp3` | Santai |
| 08 | Persona 4 Revival | Time To Make History | `public/audio/p4r/time-to-make-history.mp3` | Pertempuran |
| 09 | Persona 5 Royal | Last Surprise | `public/audio/p5r/last-surprise.mp3` | Pertempuran |
| 10 | Persona 5 Royal | Life Will Change | `public/audio/p5r/life-will-change.mp3` | Semangat |
| 11 | Persona 5 Royal | Beneath the Mask | `public/audio/p5r/beneath-the-mask.mp3` | Santai |
| 12 | Persona 5 Royal | Rivers in the Desert | `public/audio/p5r/rivers-in-the-desert.mp3` | Pertempuran |

---

## Teknologi & Skill yang Digunakan

### Teknologi Inti
- **React 19** & **TypeScript** — Arsitektur komponen bertipe ketat dengan store persisten global.
- **Vite** — Bundler cepat dengan konfigurasi `base: './'` untuk kompatibilitas lokal dan GitHub Pages.
- **Tailwind CSS v4** — Fondasi utilitas responsif berdampingan dengan CSS custom properties terisolasi per tema (`data-theme="p3r" | "p4r" | "p5r"`).
- **GSAP (`gsap` + `@gsap/react`)** — Koreografi timeline transisi scene, `quickTo` parallax desktop, pendulum MP3, dan rotasi kaset sinkron playback.
- **Web Audio API** — `AnalyserNode` FFT 2048 untuk visualisasi bass real-time serta sintesis SFX menu prosedural tanpa dependensi eksternal.

### Skill Desain, Motion & Audit
- `frontend-design` · `ui-ux-pro-max` · `anti-slop-design`
- `animate` · `web-animation-skills` · `gsap-skills` · `motion-design`
- `replica` · `design-dna` · `screenshot-to-code` · `caveman`

Dokumentasi tahap desain lengkap tersedia pada [PRD.md](PRD.md), [DESIGN.md](DESIGN.md), dan [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md).

---

## Kredit Referensi & Penafian

### Kredit Musik, Komposer & Vokalis Seri Persona
- **Komposer & Penata Musik:** Shoji Meguro, Atsushi Kitajoh, Ryota Kozuka.
- **Vokalis:** Azumi Takahashi, Lotus Juice, Yumi Kawamura (versi asli Persona 3), Shiori Sasaki, Shihoko Hirata, Lyn Inaizumi.

### Kredit Referensi Visual & Tipografi
- **Referensi UI, Layar Judul & Logo:** Dirangkum dari dokumentasi sumber referensi (`referensi-banyak/gambar/SUMBER-GAMBAR.md`), mencakup tangkapan layar UI & materi promosi Persona 3 Reload, Persona 4 Golden/Revival, dan Persona 5 Royal dari Nintendo JP Store, Medium, Exblog, One More Game, GamesRadar, StaticNeo, Bahamut (GNN Gamer), GameBanana, Ekkow, Gamer555, OffPSX, Automaton Media, PlayStation API, dan GamingBolt. Logo setiap seri diekstrak dari referensi resmi (tanpa logo tiruan hasil generate).
- **Tipografi:** Google Fonts (SIL Open Font License) — `Barlow Condensed`, `Barlow`, `DM Serif Display`, `Tenor Sans`, `Anton`, `Abril Fatface`, `Bowlby One`, dan `Arimo`.

### Penafian (*Disclaimer*)
Proyek ini adalah **proyek buatan penggemar non-komersial untuk tujuan edukasi dan pembelajaran pengembangan web**. **Persona Music Player** tidak berafiliasi dengan, disponsori oleh, atau disetujui secara resmi oleh **ATLUS**, **SEGA**, maupun **P-Studio**. Seluruh merek dagang, nama seri, logo, karakter, dan judul lagu Persona merupakan hak milik masing-masing pemegang hak cipta.

---

## Pembuat

Dibuat oleh **by48y** — [https://github.com/by48y](https://github.com/by48y)
