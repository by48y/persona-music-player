# PRD.md — Persona Music Player

Dokumen kebutuhan produk (Tahap 1 Desain) untuk website music player Persona buatan penggemar oleh **by48y** (`https://github.com/by48y`), non-resmi Atlus, untuk tujuan belajar dan eksplorasi antarmuka/motion web.

---

## 1. Ringkasan Produk & Prioritas Utama

Website music player interaktif dengan tiga tema seri Persona — **Persona 3 Reload**, **Persona 4 Revival**, dan **Persona 5 Royal** — di mana setiap seri memiliki identitas visual, tata letak, player fisik, bunyi menu, dan koreografi transisi masing-masing (bukan satu layout generik yang diganti warna).

Tiga prioritas utama yang paling ditonjolkan sejak Tahap 1:
1. **Motion yang terasa hidup dan wow (target 60fps)**: layar pilih tema bernapas dan parallax, sorotan membesar sementara pilihan lain meredup, landing page hidup, daftar lagu meluncur berpegas, transisi antar halaman khas tiap seri (kartu berbalik + riak air, static TV + CRT hidup, sayatan diagonal), MP3 player bergoyang dengan gelembung naik, TV ganti saluran dengan ledakan static singkat, gulungan kaset berputar mengikuti playback, serta semua tombol memberi umpan balik langsung.
2. **UI dan UX asli Persona tiap seri**: diturunkan langsung dari gambar referensi di `referensi-banyak/gambar/` dengan warna terukur (`design-dna`) dan evaluasi kemiripan (`replica`), bebas AI slop (`anti-slop-design`).
3. **Beat visualization nyata mengikuti bass audio lokal**: sinyal diambil langsung dari berkas audio lokal yang sedang diputar lewat Web Audio API (`AnalyserNode`, 20–150 Hz), mereda ke 0 saat pause, dan hidup kembali secara autentik saat play.

---

## 2. Inventaris Aset Wajib

### 2.1 Inventaris Logo Asli (dari `referensi-banyak/gambar/`)

Aturan mutlak: dilarang men-generate atau menggambar ulang logo tiruan. Seluruh aset logo pada mockup berasal dari piksel asli folder referensi.

| Seri | Berkas Ditemukan di `referensi-banyak/gambar/` | Hasil Ekstraksi (`design/assets/logos/`) | Status & Kekurangan |
|---|---|---|---|
| **Persona 3 Reload** | `logo-1.png` (SMT P3R), `logo-2.png` (RGBA putih transparan), `logo-3.jpg` (di atas bulan), `logo-4.jpg` (hitam+cyan di putih), `logo-5.jpg` (putih+cyan di hitam), `logo-6.jpg` (hitam+cyan di putih) | `p3r-logo-white.png` (648×461), `p3r-logo-on-dark.png` (778×544), `p3r-logo-on-light.png` (675×474) | **Lengkap & tajam** (resmi, resolusi tinggi, transparan bersih). |
| **Persona 4 Revival** | Tidak ada berkas `logo-*` terpisah. Hanya terlihat sebagai proyeksi pada papan tulis di `persona4-revival-layar-judul-kelas-kuning.png` (640×360; area logo ±174×114 px). Berkas `persona4-4/5/6.jpg` memuat logo P4G (*Golden*), bukan P4R (*Revival*). | `p4r-logo-clean.png` (ekstraksi transparan dari proyeksi), `p4r-logo-projection.png` | **KURANG berkas logo standalone PNG transparan beresolusi tinggi.** Ekstraksi saat ini cukup terbaca untuk proyeksi dan sudut CRT, tetapi disarankan menambahkan PNG resmi P4 Revival bila tersedia sebelum rilis. |
| **Persona 5 Royal** | Tidak ada berkas `logo-*` terpisah. Logo muncul tajam di `persona5-1.jpg` (1920×1080, bertuliskan `P5 PERSONA 5 ROYAL` dengan huruf R emas 3D) dan `persona5-2..5.jpg` (`THE ROYAL`), serta `persona5-layar-judul-stasiun-merah.png` (`P5 PERSONA 5` vanilla). | `p5r-logo-white.png` (611×377, wordmark putih bersih dari `persona5-1.jpg`) | **Sebagian lengkap (wordmark putih tajam). KURANG berkas logo standalone PNG transparan resmi dengan emblem R emas utuh** bila diinginkan versi penuh di Tahap 2. |

### 2.2 Inventaris Audio Lokal & Pemetaan 12 Lagu Wajib

**Temuan pemindaian folder proyek (`d:\Project\persona-music-player`):**
- Saat ini ditemukan **0 berkas audio** (`.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`, `.opus`, `.webm`) di folder proyek maupun subfolder-nya. Hanya terdapat `lagu-resmi.json` dan `referensi-banyak/`.
- Sesuai aturan penyesuaian: **tidak ada embed YouTube, tombol play tidak pernah membuka YouTube, dan tidak ada dialog upload/pilih berkas dari pengguna**. Pemutaran 100% offline langsung dari berkas audio lokal di `public/audio/`.
- Sebelum Tahap 2 coding/uji audio dimulai, berkas audio lokal perlu disalin ke folder `public/audio/` mengikuti pemetaan pasti di bawah (atau nama berkas aktual yang sudah Anda miliki dapat dipetakan ulang di satu manifest `src/data/tracks.ts`).

| # | Seri | Judul Lagu | Path Audio Lokal (`public/audio/...`) | Penyanyi & Komposer / Aransemen (Terverifikasi) | Suasana | Konteks Singkat dalam Game |
|---|---|---|---|---|---|---|
| 01 | Persona 3 Reload | Full Moon Full Life | `audio/p3r/full-moon-full-life.mp3` | Azumi Takahashi, Lotus Juice · Komp. Atsushi Kitajoh | Semangat | Lagu pembuka resmi Persona 3 Reload. |
| 02 | Persona 3 Reload | Mass Destruction | `audio/p3r/mass-destruction.mp3` | Azumi Takahashi, Lotus Juice · Komp. Shoji Meguro / Arr. Atsushi Kitajoh | Pertempuran | Tema pertempuran utama saat menghadapi Shadow di Tartarus. |
| 03 | Persona 3 Reload | Color Your Night | `audio/p3r/color-your-night.mp3` | Azumi Takahashi, Lotus Juice · Komp. Atsushi Kitajoh | Santai | BGM eksplorasi kota Port Island & asrama pada malam hari. |
| 04 | Persona 3 Reload | Memories of You | `audio/p3r/memories-of-you.mp3` | Azumi Takahashi (Reload) / Yumi Kawamura (asli) · Komp. Shoji Meguro | Sedih | Lagu penutup (*ending theme*) ikonik Persona 3. |
| 05 | Persona 4 Revival | Reach Out To The Truth -Revival- | `audio/p4r/reach-out-to-the-truth.mp3` | Shiori Sasaki · Komp. Shoji Meguro / Arr. Ryota Kozuka | Pertempuran | Aransemen baru tema pertempuran utama Persona 4 Revival. |
| 06 | Persona 4 Revival | Your Affection | `audio/p4r/your-affection.mp3` | Shihoko Hirata · Komp. Shoji Meguro | Semangat | BGM siang hari cerah saat berjalan-jalan di Inaba. |
| 07 | Persona 4 Revival | Signs of Love | `audio/p4r/signs-of-love.mp3` | Shihoko Hirata · Komp. Shoji Meguro | Santai | BGM hangat di dalam kediaman Dojima pada sore/malam hari. |
| 08 | Persona 4 Revival | Time To Make History | `audio/p4r/time-to-make-history.mp3` | Shihoko Hirata · Komp. Shoji Meguro | Pertempuran | Tema pertempuran saat serangan kejutan (*player advantage*) di dunia TV. |
| 09 | Persona 5 Royal | Last Surprise | `audio/p5r/last-surprise.mp3` | Lyn Inaizumi · Komp. Shoji Meguro | Pertempuran | Tema pertempuran normal bergaya acid jazz & funk khas Phantom Thieves. |
| 10 | Persona 5 Royal | Life Will Change | `audio/p5r/life-will-change.mp3` | Lyn Inaizumi · Komp. Shoji Meguro | Semangat | Lagu infiltrasi Palace setelah Calling Card dikirim menjelang pencurian Treasure. |
| 11 | Persona 5 Royal | Beneath the Mask | `audio/p5r/beneath-the-mask.mp3` | Lyn Inaizumi · Komp. Shoji Meguro | Santai | BGM malam hari tenang di Tokyo dan Café Leblanc. |
| 12 | Persona 5 Royal | Rivers in the Desert | `audio/p5r/rivers-in-the-desert.mp3` | Lyn Inaizumi · Komp. Shoji Meguro | Pertempuran | Lagu pertarungan bos klimaks Persona 5 / Royal. |

*Catatan kejujuran konten*: Durasi aktual tiap lagu akan dibaca otomatis dari metadata `<audio>` lokal saat dimuat. Lirik penuh tidak dikarang; hanya keterangan singkat faktual yang ditampilkan. Jika berkas audio belum tersedia di path yang diharapkan, player menampilkan peringatan singkat yang rapi tentang path berkas lokal yang belum ditemukan (tanpa error crash dan tanpa link YouTube).

---

## 3. Alur Pengguna & Fitur Fungsional

### Alur Inti (5 Langkah)
1. **Layar Pilih Tema (`01-pilih-tema`)**:
   - Tiga irisan diagonal hidup untuk **Persona 3 Reload**, **Persona 4 Revival**, dan **Persona 5 Royal**.
   - Hover / sentuh / tombol panah memperluas irisan terpilih, menampilkan warna, logo asli, siluet, pratinjau judul lagu, dan meredupkan dua seri lainnya.
   - Bunyi menu khas tiap seri (sintesis Web Audio API ringan: *glass blip* P3, *rotary click* P4, *sharp clack* P5) saat berpindah sorotan dan memilih, dilengkapi tombol bisu SFX yang jelas di sudut kanan atas.
2. **Landing Page Tiap Seri (`02`, `03`, `04`)**:
   - **P3R**: kelas biru dengan jendela awan, siluet cyan berban lengan merah, logo P3R kanan atas, daftar lagu miring bertumpuk ala menu P3R/New Game, kotak info putih bergaris hitam di kiri.
   - **P4R**: kelas malam hangat dengan proyektor menembak logo P4R ke papan tulis, panel pop kuning + langit biru + garis pelangi + Yu Narukami + bunga 5 kelopak, daftar lagu seperti baris status/saluran TV.
   - **P5R**: stasiun kereta hitam-merah dengan siluet merah Phantom Thieves, logo P5R + lencana cyan `PILIH LAGU`, panel daftar lagu hitam miring bergerigi dengan sorotan slab merah-cyan, dan kartu catatan ala Calling Card.
   - Pencarian judul/penyanyi & saringan suasana (*Semua*, *Semangat*, *Pertempuran*, *Santai*, *Sedih*) menyatu dengan gaya UI masing-masing seri.
3. **Halaman Player Khusus Tema (`05`, `06`, `07`)**:
   - **P3R — MP3 Player Makoto Yuki**: pemutar MP3 silinder gantung biru-silver (*Orpheus Core M-01*) lengkap dengan tali leher, layar OLED menyala berisi judul lagu berjalan + mini-EQ, tombol fisik **Play/Pause, Prev, Next, Volume +/-** langsung di badan MP3, kabel + earphone clip-on silver, riak air + gelembung + spektrum melingkar biru yang bereaksi pada bass nyata.
   - **P4R — TV CRT Midnight Channel**: studio TV kuning + TV kayu CRT klasik lengkap dengan antena, layar kaca melengkung berscanline & static tipis, tombol **Play/Pause**, kenop **Saluran (Prev/Next)**, kenop **Volume**, dan tombol **Acak/Ulang/Bisu** langsung di panel depan TV; layar menyala dengan cincin Midnight Channel + osiloskop fosfor + bar pelangi mengikuti bass; ganti lagu memicu ledakan static singkat seperti ganti saluran.
   - **P5R — Kaset Phantom Thieves**: kaset merah-hitam bergaya *calling card* dengan label kertas robek bertipografi surat tebusan, dua gulungan kaset yang berputar sungguhan mengikuti playback (dan berhenti saat pause), cap stempel merah Phantom Thieves yang menghentak saat lagu dimulai, tombol **Play/Pause** berupa panel merah menyayat layar, serta garis merah-cyan berdenyut & equalizer stat-bar P5R mengikuti bass.
4. **Kontrol Audio Lengkap**:
   - Play, pause, lagu berikutnya, lagu sebelumnya, acak (*shuffle*), ulang (*repeat off / all / one*), penggeser progres lagu (*seek*), volume + mute, serta daftar lagu cepat di sisi player.
5. **Navigasi Kembali & Audio Persisten**:
   - Pengguna dapat kembali ke daftar lagu atau menu pilih tema kapan saja; seluruh warna, layout, bunyi menu, dan koreografi transisi langsung berganti mengikuti tema baru.
   - **Audio tidak terputus** saat berpindah tema atau meninjau menu (ditampilkan lewat mini-bar persisten bila keluar dari halaman player), kecuali pengguna menghentikannya sendiri.

### Fitur Tambahan Wajib
- **Favorit & Antrean Putar (*Queue*)**: tersimpan otomatis di `localStorage`, dapat diakses dan dikelola dengan tampilan khas tema aktif.
- **Pencarian & Saringan Suasana**: instan tanpa lag, gaya kontrol berbeda untuk tiap seri.
- **Layar Loading & Transisi Antar Halaman**: kartu berbalik + riak air (P3R), static TV + tabung CRT menyala (P4R), sayatan diagonal merah-hitam-putih (P5R) — tidak pernah berkedip putih kosong.
- **Pintasan Keyboard**: `Space` (Play/Pause), `◀ / ▶` (Ganti lagu atau geser sorotan tema), `▲ / ▼` (Navigasi daftar lagu), `1 / 2 / 3` (Ganti tema cepat), `Esc` (Kembali), `M` (Bisu SFX), `F` (Favorit), `Q` (Antrean).
- **Pengaturan Gerak Berkurang (*Reduced Motion*)**: menghormati `prefers-reduced-motion` OS sekaligus menyediakan sakelar manual di Pengaturan; semua fungsi tetap bekerja penuh tanpa animasi gerak jauh.
- **Halaman / Modal Tentang & Kredit**: pernyataan jelas proyek buatan penggemar untuk belajar (bukan situs resmi Atlus/SEGA), daftar kredit sumber gambar (`referensi-banyak/gambar/SUMBER-GAMBAR.md`), kredit musik/komposer/vokalis, teknologi & skill yang digunakan, serta profil pembuat (`by48y`).

---

## 4. Persyaratan Non-Fungsional & Kualitas

- **Performa**: target konstan 60fps; animasi hanya memakai properti kompositor (`transform`, `opacity`, `clip-path`). Tidak ada layout thrashing.
- **Responsif Penuh (`08-mobile`)**: teruji di Mobile (`390×844`), Tablet (`768×1024`), dan Desktop (`1440×900` & `1600×900`). Target sentuh di HP minimal `48×48px`, nol horizontal overflow, nol tumpang tindih atau kebocoran warna tema lain.
- **Aksesibilitas**: kontras teks ≥ WCAG AA, ring `:focus-visible` tegas di semua kontrol, label `aria-label` untuk tombol ikon, dukungan penuh navigasi keyboard.
- **Anti-Slop & Kemiripan Referensi**: audit 7-sumbu `anti-slop-design` (skor ≥ 4/5 di semua sumbu) dan evaluasi `replica` level `faithful` terhadap gambar referensi `referensi-banyak/gambar/` pada Tahap 2.

---

## 5. Rencana Tahapan Eksekusi

| Tahap | Ruang Lingkup | Gerbang Persetujuan |
|---|---|---|
| **Tahap 1 — Desain (Saat Ini)** | Inventaris aset, `PRD.md`, `DESIGN.md`, `DESIGN-SYSTEM.md`, 8 mockup visual (`01`–`08`), review desain. | **Berhenti total & tunggu persetujuan user sebelum menulis kode, commit/push, atau deploy.** |
| **Tahap 2 — Implementasi Inti** | Scaffolding React + TypeScript + Vite + GSAP + Web Audio API engine, 3 tema penuh, 3 player fisik, beat visualizer bass nyata, SFX, transisi, favorit/antrean, modal Tentang. | Uji mandiri + verifikasi `design-dna` & `replica` + push tahap ke GitHub `by48y` setelah disetujui. |
| **Tahap 3 — Audit Visual & QA** | Uji browser interaktif penuh (desktop & mobile), audit bug, perbandingan langsung dengan referensi, penulisan `README.md`. | Semua alur lulus tanpa bug + push ke GitHub `by48y`. |
| **Tahap 4 — Deploy Publik** | Build produksi & deploy publik + verifikasi tautan aktif. | Kirim tautan publik & laporan akhir ke user. |
