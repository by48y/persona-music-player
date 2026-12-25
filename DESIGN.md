# DESIGN.md — Arsitektur Visual, UX, Motion & Beat Visualization

Dokumen desain rinci Tahap 1 untuk **Persona Music Player**. Seluruh keputusan visual mengacu pada gambar di `referensi-banyak/gambar/`, token warna terukur di `DESIGN-SYSTEM.md`, serta disiplin `frontend-design`, `ui-ux-pro-max`, `anti-slop-design`, `animate`, `gsap-core`, `motion-design`, `design-dna`, dan `replica`.

---

## 1. Pilar Desain Tahap 1

### Pilar A — UI & UX Asli Persona (Bukan Template Generik Diganti Warna)

| Dimensi UI/UX | Persona 3 Reload (“Arus”) | Persona 4 Revival (“Siaran”) | Persona 5 Royal (“Perampokan”) |
|---|---|---|---|
| **Referensi Clone Utama** | `persona3-reload-layar-judul-kelas-biru.png`, `persona3-ui-1.png`, `persona3-ui-2.jpg`, `persona3-3.jpg` | `persona4-revival-layar-judul-kelas-kuning.png`, `persona4-ui-1.png`, `persona4-ui-2.jpg`, `persona4-2.jpg` | `persona5-layar-judul-stasiun-merah.png`, `persona5-1.jpg`, `persona5-ui-1.jpg`, `persona5-ui-4.jpg`, `persona5-6.jpg` |
| **Struktur Daftar Lagu** | Tumpukan miring `-8.5°` kanan-rata; item aktif merah di atas slab putih + bayangan pink | Pita horizontal kuning masuk ke garis pelangi kanan; item aktif hitam dengan aberasi kromatik & `CH 01` italic | Panel hitam bergerigi miring `-2°`; tag putih `TRACK 01`; item aktif disayat slab merah `#FC0226` + ekor cyan `#3BFBEF` |
| **Kartu Info Lagu** | Kotak putih bergaris hitam 2.5px (clone kotak `¥18,560`) | Kartu panduan siaran gelap beraksen garis kuning-oranye | Kartu kertas Calling Card miring `-2.5°` berbayangan merah padat |
| **Player Fisik** | **MP3 Silinder Gantung Makoto Yuki** (`Orpheus Core M-01`) + tali leher + earphone clip-on silver (`Orpheus Air H-03`) | **TV CRT Kayu Retro** dengan antena, layar kaca melengkung, tombol Play & kenop Saluran/Volume di bodi TV | **Kaset Merah-Hitam Phantom Thieves** dengan label surat tebusan, 2 gulungan berputar, stempel merah & tombol Play menyayat |
| **HUD Petunjuk Bawah** | Garis putih tipis `Putar di MP3 Makoto ───` + keycap lingkaran | Pil gelap transparan `✦` + keycap bulat kuning-hitam | Keycap kotak hitam miring bergaris putih + wordmark raksasa `PLAYLIST` |

### Pilar B — Koreografi Motion Wow (Target 60fps, GPU-Composited)

Seluruh animasi dikunci pada `transform`, `opacity`, dan `clip-path`. Tidak ada animasi pada `width`, `height`, `top`, `left`, `margin`, atau `padding`. Semua `:hover` dibungkus `@media (hover: hover) and (pointer: fine)`.

| Momen Interaksi | Koreografi & Parameter Teknis | Durasi & Kurva |
|---|---|---|
| **Layar Pilih Tema — Idle & Parallax** | Irisan aktif “bernapas” (`scale(1.00 → 1.012)` 6s sinus); pointer desktop menggeser latar belakang (`±14px`), siluet karakter (`±24px`), dan logo (`±8px`) lewat GSAP `quickTo` terpisah per lapisan kedalaman. | Kontinu 60fps (`quickTo` 0.35s `power3.out`) |
| **Layar Pilih Tema — Ganti Sorotan** | Irisan terpilih melebar via `clip-path` (54% lebar) sementara 2 irisan lain menyempit (23%) & meredup (`opacity` overlay + saturasi via layer gelap); slab `MASUK` / tag seri muncul dengan pegas ringan + SFX khas seri tujuan. | `260ms` `--ease-out` (tekan tombol: `100ms`) |
| **Transisi P3R (Kartu Berbalik + Riak Air)** | Kartu Tarot/Arcana biru membalik 3D (`rotateY: 0 → 180°`, perspektif `1200px`), lalu riak air cyan melingkar (`scale(0.1 → 2.6)`) membuka halaman tujuan dan daftar lagu masuk staggered `40ms`. | `720ms` `--ease-in-out` |
| **Transisi P4R (Static TV + CRT Nyala)** | Ledakan static TV berbingkai penuh (`200ms` canvas noise + desis pendek) lalu garis cahaya putih horizontal mengembang (`scaleX: 0.05 → 1`, lanjut `scaleY: 0.02 → 1`) seperti tabung CRT dihidupkan. | `680ms` `--ease-out` |
| **Transisi P5R (Sayatan Diagonal)** | Tiga panel miring `-20°` (merah `#EC0506`, hitam `#010101`, putih `#FAFBFB`) menyapu layar bergantian dengan jeda `55ms` via `clip-path`, membuka layar baru dengan hentakan rotasi ringan (`±1.5°`). | `700ms` `--ease-in-out` |
| **Landing Page — Daftar Lagu Meluncur Berpegas** | Setiap baris lagu meluncur masuk dengan stagger `40ms` (`translateX` + `opacity`); saat sorotan berpindah, slab aktif menyapu `160ms` (`--ease-snap`) dan judul aktif membesar halus. | `160ms` hover / `240ms` masuk |
| **Player P3R — MP3 Bergoyang & Gelembung** | Badan MP3 berayun pendulum pelan dari titik gantung tali leher (`rotate(-7.5° ↔ -4.5°)`, `transform-origin: top center`), teks OLED berjalan halus (`linear`), gelembung melayang naik konstan dan mempercepat dorongan saat *bass onset*. | Pendulum `4.8s` sinus + onset impulse |
| **Player P4R — TV Ganti Saluran** | Mengklik `CH+ / CH-` atau lagu lain memutar kenop saluran `30°` dengan pegas klik mekanis + memicu *burst* static CRT `180ms` + kedip teks OSD hijau `CH-02`. Saat pause, scanline tetap halus namun layar redup ke mode *STANDBY*. | `180ms` static + `140ms` klik kenop |
| **Player P5R — Kaset Berputar & Stempel** | Kedua gulungan kaset berputar konstan (GSAP tween terikat status `isPlaying`, `timeScale(1)` saat play dan `timeScale(0)` mulus dalam `160ms` saat pause); ketebalan pita kiri/kanan berubah proporsional dengan `currentTime / duration`. Saat lagu baru dimulai, stempel merah Phantom Thieves menghentak masuk (`scale(1.6 → 1)`, `opacity(0 → 0.94)`, `180ms`). | Kontinu saat play; stempel `180ms` |
| **Mode Gerak Berkurang (`Reduced Motion`)** | Seluruh transisi scene menjadi crossfade `160ms`; parallax, pendulum MP3, gelembung melayang, dan jitter tipografi dimatikan; gulungan kaset diganti indikator status jelas; beat visualization tetap aktif hanya lewat modulasi `opacity` (tanpa pergeseran posisi). | `160ms` opacity-only |

### Pilar C — Arsitektur Beat Visualization Bass Nyata (Web Audio API)

```
<audio src="/audio/{seri}/{lagu}.mp3"> (100% lokal, persisten di root React)
        │
        ▼
AudioContext (singleton, di-resume pada gestur klik pertama)
        │
        ├──► MediaElementAudioSourceNode
        │           │
        │           ├──► GainNode (volume & mute) ──► AudioContext.destination
        │           │
        │           └──► AnalyserNode (fftSize: 2048, smoothingTimeConstant: 0.78)
        │                       │
        ▼                       ▼
  [Global rAF Loop] ──► Ekstraksi Band Frekuensi Nyata (SampleRate ~44.1/48 kHz):
                        • subBass (20–60 Hz)    → denyut cincin / riak terluar
                        • bass    (60–150 Hz)   → puncak utama & deteksi onset
                        • punch   (150–320 Hz)  → ketajaman gelombang / bar tengah
                        • mid/hi  (320–8000 Hz) → detail spektrum & osiloskop
                        │
                        ▼
                Adaptive Peak Normalization + Decay
                • Saat PLAY  : nilai 0..1 langsung dari FFT nyata; onset = bass > avg(43 frame) * 1.35 (cooldown 180ms)
                • Saat PAUSE : nilai meluruh eksponensial (*= 0.86/frame) hingga 0 dalam ±400ms (mereda total)
                • Saat RESUME: sinyal langsung menyala kembali mengikuti dentuman lagu lokal
```

**Terjemahan visual per tema (semua digerakkan sinyal FFT yang sama, tidak pernah animasi palsu):**
1. **Persona 3 Reload**: 3 cincin riak air konsentris (`scale(1 + bass * 0.16)`), 27 batang spektrum radial di sekeliling cincin pertempuran biru, dorongan vertikal gelembung naik saat `onset`, dan 10 bar mini-EQ di layar OLED MP3.
2. **Persona 4 Revival**: Osiloskop waktu-nyata (`getByteTimeDomainData`) dengan offset aberasi kromatik magenta/cyan yang melebar saat `bass` tinggi, cincin konsentris merah-emas Midnight Channel yang berdenyut, serta 20 bar spektrum fosfor pelangi di bagian bawah tabung CRT.
3. **Persona 5 Royal**: Garis zigzag merah `#FC0226` + cyan `#3BFBEF` yang berdenyut menyayat di belakang kaset, 5 bar equalizer ala status Persona (`SUB`, `BASS`, `PUNCH`, `MID`, `HIGH`) dengan angka tabular langsung, serta getaran mikro (`±2px` / `±1.2°`) pada judul surat tebusan saat `onset`.

---

## 2. Daftar Mockup Visual Tahap 1

Seluruh 8 mockup telah dirender pada resolusi desktop (`1600×900`) dan lembar responsif mobile (`1720×980` berisi 3 viewport `390×844`) di `design/mockups/`:

| Berkas Mockup | Layar | Elemen Kunci yang Ditampilkan |
|---|---|---|
| `design/mockups/01-pilih-tema.png` | Pilih Tema (Desktop) | 3 irisan diagonal, P3R aktif lebar + Makoto + slab `MASUK`, P4R & P5R meredup, 3 logo asli, tombol Bisu/Pengaturan/Tentang, pintasan keyboard. |
| `design/mockups/02-landing-p3r.png` | Landing Page P3R | Kelas biru, siluet cyan berban lengan merah, logo asli P3R, kotak info putih bergaris hitam, saringan suasana, daftar lagu miring dengan slab putih-pink-merah. |
| `design/mockups/03-landing-p4r.png` | Landing Page P4R | Kelas malam + proyektor menembak logo asli P4R ke papan tulis, panel pop kuning + langit biru + garis pelangi + Yu Narukami + bunga 5 kelopak, baris saluran hitam beraberasi kromatik. |
| `design/mockups/04-landing-p5r.png` | Landing Page P5R | Stasiun kereta merah-hitam, siluet merah Phantom Thieves, logo asli P5R + lencana cyan `PILIH LAGU`, kartu catatan Calling Card, daftar bergerigi hitam-merah-cyan, wordmark `PLAYLIST`. |
| `design/mockups/05-player-p3r-mp3.png` | Player P3R (MP3 Makoto) | Lautan biru + Dark Hour, pemutar MP3 silinder gantung (`Orpheus M-01`) dengan OLED & tombol fisik di bodi + earphone clip-on silver, riak air & spektrum radial bass, panel kontrol & daftar lagu. |
| `design/mockups/06-player-p4r-tv.png` | Player P4R (TV CRT) | Studio TV kuning + TV CRT kayu retro beralis antena, layar kaca scanline menampilkan cincin Midnight Channel + osiloskop + bar pelangi bass, tombol `PAUSE TV` & kenop Saluran/Volume di bodi TV, TV Guide pelangi. |
| `design/mockups/07-player-p5r-kaset.png` | Player P5R (Kaset) | Latar bintang-garis merah-hitam, kaset merah-hitam bergaya calling card dengan 2 gulungan & cap Phantom Thieves, tombol `PAUSE` merah menyayat, equalizer stat-bar `SUB/BASS/PUNCH/MID/HIGH` & garis bass menyayat. |
| `design/mockups/08-mobile.png` | Responsif Mobile (3× `390×844`) | Pilih Tema pita bertumpuk, Landing Page P5R + mini-player persisten, dan Player P4R TV dengan tombol ibu jari ≥ 54px tanpa overflow horizontal. |

---

## 3. Arsitektur Teknis Rencana Tahap 2

- **Framework**: React 19 + TypeScript + Vite (SPA cepat, ringan, mudah deploy statis ke Vercel/Netlify/GitHub Pages).
- **Styling**: CSS custom properties dari `DESIGN-SYSTEM.md` + Tailwind CSS v4 (layer utilitas responsif & layout, gaya tema terisolasi via atribut `data-theme="p3r" | "p4r" | "p5r"` agar nol kebocoran warna antar tema).
- **Motion**: GSAP (`gsap` + `@gsap/react`) untuk timeline transisi scene, parallax `quickTo`, pendulum MP3, putaran kaset sinkron playback, dan stempel Phantom Thieves; CSS transitions untuk umpan balik tombol `<200ms`.
- **Audio & SFX**:
  - `AudioEngine` (singleton di atas router) mengelola 1 elemen `<audio>`, Web Audio `AnalyserNode`, state antrean, shuffle, repeat, dan persistensi `localStorage` (`favorites`, `queue`, `volume`, `sfxMuted`, `reducedMotion`).
  - `SfxEngine` mensintesis bunyi menu khas P3/P4/P5 ringan via Web Audio oscillator/noise buffer (nol aset eksternal tambahan, latensi nol).
- **Aset**:
  - Logo asli dari `design/assets/logos/` disalin ke `public/assets/logos/`.
  - Latar kelas/stasiun (`design/assets/plates/`) dan siluet bersih (`design/assets/sil/`) disalin ke `public/assets/`.
  - Audio lokal dibaca dari `public/audio/{p3r,p4r,p5r}/*.mp3`.

---

## 4. Audit Kualitas Desain Tahap 1

### Anti-Slop 7-Axis Check (Mockup Tahap 1)
- **Anti-Slop Purity**: nol blob gradasi ungu AI, nol emoji mentah sebagai ikon fungsional (seluruh ikon berupa SVG bersih), nol statistik palsu, nol template kartu generik.
- **Hierarki 1-to-3**: setiap layar memiliki 1 fokus hero tak terbantahkan (irisan aktif / daftar lagu seri / player fisik) dengan kontrol sekunder terstruktur rapi.
- **Tipografi Disiplin**: pasangan font spesifik tiap seri (`Barlow Condensed` + `Barlow` untuk P3R, `DM Serif Display` + `Tenor Sans` untuk P4R, `Anton`/`Abril Fatface`/`Bowlby One` + `Arimo` untuk P5R) dan `tabular-nums` pada seluruh angka durasi & meteran.
- **Geometri & Bebas Tumpang Tindih**: semua 8 mockup telah diperiksa ulang secara visual setelah render; seluruh tumpang tindih logo/teks/chip pada render pertama sudah diperbaiki hingga bersih.
- **Responsif Mobile**: diverifikasi pada `390×844` di `08-mobile.png` dengan tombol ≥ 48px dan nol potongan horizontal.

### Kesiapan Verifikasi `replica` & `design-dna` di Tahap 2
Pada Tahap 2 setelah implementasi live berjalan, setiap layar akan diukur ulang otomatis memakai:
- `design-dna/scripts/verify.mjs` terhadap 11 berkas `.measure.json` di `design/dna/` (memastikan ΔE warna & proporsi cakupan sesuai referensi).
- `replica/scripts/replica.mjs compare` terhadap referensi & mockup Tahap 1 hingga skor lolos.
