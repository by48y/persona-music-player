# DESIGN-SYSTEM.md — Persona Music Player

Token desain terukur untuk tiga tema. Semua warna utama **diukur** dari gambar referensi memakai skill `design-dna` (`.agents/skills/design-dna/scripts/measure-colors.mjs`, k=8, sampling deterministik). Hasil mentah ada di `design/dna/*.measure.json`. Tidak ada hex yang ditebak dengan mata.

> Aturan tema: setiap tema adalah *sistem UI sendiri* — bentuk tombol, menu, kartu lagu, player, transisi, dan bunyinya berbeda. Bukan satu layout yang diganti warna.

---

## 0. Token global (dipakai semua tema)

| Token | Nilai | Catatan |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | masuk / keluar UI (skill animate) |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | gerak di layar, sapuan transisi |
| `--ease-snap` | `cubic-bezier(0.2, 1.4, 0.4, 1)` | pegas kecil untuk sorotan menu (bounce ≤ 0.3) |
| `--dur-press` | `120ms` | umpan balik tekan |
| `--dur-hover` | `160ms` | hover / sorotan pindah |
| `--dur-panel` | `240ms` | panel, overlay, drawer |
| `--dur-scene` | `650–900ms` | transisi antar halaman (koreografi, bukan UI biasa) |
| `--stagger` | `40ms` | daftar lagu meluncur masuk |
| `--tap-min` | `48px` | target sentuh minimum di HP |
| `--z-hud` / `--z-overlay` / `--z-transition` | `20 / 40 / 90` | lapisan |

Properti yang boleh dianimasikan: `transform`, `opacity`, dan `clip-path` untuk sapuan. Tidak ada `transition: all`. Semua hover digating `@media (hover: hover) and (pointer: fine)`.

**Gerak berkurang** (`prefers-reduced-motion` atau toggle di Pengaturan): transisi scene diganti crossfade 180ms, parallax mati, gelembung/static/garis dibekukan menjadi keadaan diam, beat visualization tetap ada tetapi hanya mengubah opacity/kecerahan, tidak menggeser.

---

## 1. Persona 3 Reload — “Arus”

### Warna (terukur)
| Token | Hex | Sumber & cakupan |
|---|---|---|
| `--p3-abyss` | `#0E1F4E` | layar judul, latar 40% |
| `--p3-navy` | `#09298F` | layar judul 10% |
| `--p3-cobalt` | `#0A33B7` | menu bawah air, latar 31% |
| `--p3-azure` | `#1F7DDE` | menu bawah air 14% |
| `--p3-steel` | `#3F70CC` | jendela kelas 11% |
| `--p3-sky` | `#76B2F0` | langit kelas 13% |
| `--p3-cyan` | `#33DCFC` | teks menu, aksen 12% |
| `--p3-cyan-deep` | `#0DBCF0` | siluet cyan layar judul |
| `--p3-foam` | `#B5EFFB` | teks terang |
| `--p3-white` | `#FBFCFD` | slab sorotan, kotak uang |
| `--p3-ink` | `#0B0B0C` | tipografi raksasa samping |
| `--p3-red` | `#FD0202` | teks item terpilih |
| `--p3-pink` | `#E1829C` | bayangan offset slab terpilih |
| `--p3-armband` | `#A72E5A` | ban lengan siluet |

### Tipografi
- **Display/menu**: `Barlow Condensed` 800 Italic, `letter-spacing: -0.02em`, ditambah `skewX(-8deg)`; item menu ditumpuk miring `rotate(-12deg)` seperti menu P3R. Ukuran item 44–56px desktop, terpilih ×1.25.
- **HUD kecil**: `Barlow` 600 Italic 14–16px (keterangan “Command”, petunjuk tombol).
- Logo: **hanya** `design/assets/logos/p3r-logo-*.png` (asli). Tidak ada lettering logo tiruan.

### Bentuk & komponen
- **Item menu terpilih**: teks merah `--p3-red` di atas slab putih jajar genjang miring, dengan salinan slab `--p3-pink` bergeser 8px kanan-bawah (lihat `persona3-ui-2.jpg`).
- **Item lain**: cyan `--p3-cyan`, opacity menurun bertahap menjauhi sorotan (1 → .75 → .5).
- **Kotak info** (judul lagu/komposer): kotak putih bergaris hitam 2px, teks hitam italic, seperti kotak “¥18,560 money”.
- **Tipografi raksasa samping**: kata hitam/abu vertikal di tepi kiri (judul lagu atau “MUSIC”), dipotong frame.
- **Petunjuk tombol**: kanan bawah, garis tipis putih di bawah label “Command”, ikon lingkaran berisi huruf.
- Sudut: 0px; satu-satunya lengkung ada di badan MP3 player (radius 28px) dan tombol bulat.

### Gerak
- Idle: menu “mengambang” `translateY ±4px` 6s sinus; partikel pecahan kaca pink/cyan melayang.
- Sorotan pindah: slab menyapu masuk dari kiri `clip-path` 160ms `--ease-out`, item membesar 1.0→1.25 dengan `--ease-snap`.
- Transisi masuk: **kartu berbalik** (`rotateY 0→180°`, perspektif 1200px, 650ms) disusul riak air melingkar dari titik klik.
- Bunyi: “blip” kaca bernada tinggi saat sorotan pindah, “splash” pendek saat pilih.

---

## 2. Persona 4 Revival — “Siaran”

### Warna (terukur)
| Token | Hex | Sumber & cakupan |
|---|---|---|
| `--p4-night` | `#160707` | layar judul kelas gelap 50% |
| `--p4-umber` | `#34150C` | kelas 25% |
| `--p4-wood` | `#6A3A14` | kayu kelas |
| `--p4-maroon` | `#3F1F23` | bayangan menu 26% |
| `--p4-amber` | `#D58C31` | cahaya proyektor |
| `--p4-gold` | `#E5B65B` | proyektor terang |
| `--p4-cream` | `#F4DC94` | teks “Press Any Button” |
| `--p4-yellow` | `#FEF63A` | latar status 61% |
| `--p4-lemon` | `#F9ED2F` | teks menu 23% |
| `--p4-orange` | `#F4AF0A` | gradasi menu 14% |
| `--p4-sky` | `#27B0EF` | langit menu 14% |
| `--p4-ink` | `#0A0909` | baris terpilih |
| `--p4-red` | `#CB022D` | garis pelangi |
| `--p4-green` | `#33EE10` | garis pelangi / bar SP |
| `--p4-violet` | `#6D5BE8` | garis pelangi |
| `--p4-studio` | `#3C2912` → `#FDF148` | studio TV (gelap → kuning) |

**Garis pelangi** (urutan dari `persona4-ui-2.jpg`): `#A6A38E #F4AF0A #33EE10 #E8E9E4 #CB022D #F4AF0A #6D5BE8 #E8E9E4 #CB022D`, lebar 10–22px vertikal.

### Tipografi
- **Menu**: `DM Serif Display` 400, miring tangga seperti menu P4R; teks kuning `--p4-lemon` dengan bayangan cokelat 3px, item terpilih putih dengan **aberasi kromatik** (bayangan magenta −3px, cyan +3px).
- **Baris status/daftar**: `Tenor Sans` (pengganti font humanis Optima-like) 28–34px, angka `DM Serif Display` Italic besar warna oranye.
- Logo: **hanya** `design/assets/logos/p4r-logo-clean.png` (ekstraksi transparan langsung dari layar judul `persona4-revival-layar-judul-kelas-kuning.png`) dan `p4r-logo-projection.png`. Resolusi sumber rendah (640×360), tanpa generasi tiruan.

### Bentuk & komponen
- **Baris daftar lagu**: pita kuning muda transparan memanjang ke garis pelangi, baris terpilih hitam `--p4-ink` dengan teks putih dan angka besar italic (lihat “Yu PLV 81”).
- **Kartu/TV**: CRT kayu cokelat, layar sudut membulat 18px, panel kanan dengan dua kenop dan speaker berlubang.
- **Ornamen**: bunga lima kelopak kuning/putih dengan aberasi, kelopak jatuh, bintang kilau.
- **Petunjuk tombol**: pil gelap transparan “✦ label” kanan bawah, ikon tombol bulat.

### Gerak
- Idle: grain proyektor 24fps (opacity flicker 0.04–0.08), debu melayang di sinar proyektor, kelopak jatuh pelan.
- Sorotan pindah: baris hitam meluncur vertikal `--ease-snap` 180ms; teks terpilih bergetar aberasi 2 frame.
- Transisi: **static TV** 220ms + gulungan scanline, lalu layar menyala (`scaleY .01→1` lalu `scaleX`) seperti CRT dihidupkan.
- Bunyi: “klik kenop” bertekstur saat sorotan pindah, desis static pendek saat pilih.

---

## 3. Persona 5 Royal — “Perampokan”

### Warna (terukur)
| Token | Hex | Sumber & cakupan |
|---|---|---|
| `--p5-black` | `#010101` | menu COMMAND 56% |
| `--p5-coal` | `#121010` | stasiun 64% |
| `--p5-ash` | `#353333` | dinding stasiun |
| `--p5-red` | `#EC0506` | siluet merah |
| `--p5-red-hot` | `#FC0226` | slab terpilih |
| `--p5-blood` | `#6D0004` | latar merah gelap 14% |
| `--p5-wine` | `#4A0205` | latar menu merah 37% |
| `--p5-paper` | `#D9DBD8` | putih kertas 25% |
| `--p5-white` | `#FAFBFB` | teks |
| `--p5-gray` | `#7C7978` | siluet kerumunan |
| `--p5-cyan` | `#3BFBEF` | aksen kecil (bar HP, sorotan) |
| `--p5-magenta` | `#F96BE5` | aksen sangat kecil (bar SP) |

Aturan proporsi: hitam ≥ 50%, putih/abu ≈ 25%, merah ≈ 15–20%, cyan ≤ 2%.

### Tipografi
- **Judul surat tebusan**: tiap huruf diacak dari 3 keluarga — `Anton`, `Abril Fatface`, `Bowlby One` — rotasi −8°…+8°, kotak latar bergantian putih/hitam/merah. Diacak sekali per judul (seed = id lagu), bukan acak tiap render.
- **Daftar/teks**: `Arimo` 700 Italic (pengganti Slump/Arial Bold yang dicatat di `REFERENSI-REVISI.md`).
- Logo: **hanya** `p5r-logo-white.png` (diekstrak dari layar judul Royal, putih). Bayangan ekstrusi hitam diberi dengan `drop-shadow` CSS, bukan menggambar ulang logo.

### Bentuk & komponen
- **Slab terpilih**: poligon bergerigi merah `--p5-red-hot` + lapisan cyan tipis menyembul di ujung kanan (lihat baris “Ren” di `persona5-ui-1.jpg`).
- **Label sisi**: label miring putih berpinggir hitam bergaya “LEADER / PARTY” untuk nomor lagu.
- **Latar**: pola bintang dan garis hitam-putih, potongan kertas sobek, halftone titik.
- **Tulisan “COMMAND”** raksasa miring di kanan bawah diganti “PLAYLIST” dengan teknik huruf campur yang sama.
- **Petunjuk tombol**: kotak hitam bergaris putih, huruf campur.

### Gerak
- Idle: pola bintang berputar 0.5°/s, siluet bergeser parallax.
- Sorotan pindah: slab muncul **instan** (60ms) lalu bergetar rotasi ±2° satu kali; huruf judul melompat.
- Transisi: **sayatan diagonal** — tiga panel −20° (merah, hitam, putih) menyapu `clip-path` 700ms total dengan jeda 60ms.
- Bunyi: “clack” tajam saat sorotan pindah, “slash” saat pilih.

---

## 4. Komponen bersama (bentuk berbeda per tema)

| Komponen | P3R | P4R | P5R |
|---|---|---|---|
| Item daftar lagu | teks miring bertumpuk, slab putih | baris pita + angka italic | baris hitam, slab merah bergerigi |
| Tombol play | bulat di badan MP3 | tombol daya/kenop di TV | panel merah menyayat “PLAY” |
| Progres | garis air miring dengan gelembung kepala | bar sinyal kuning di layar TV | pita kaset + garis merah bergerigi |
| Volume | rocker di sisi MP3 | kenop volume TV (putar) | slider pisau miring |
| Favorit | ikon bintang cyan | ikon bunga kuning | ikon kartu (calling card) |
| Bisu | gelembung dicoret | TV “no signal” | huruf campur “MUTE” |
| Overlay | panel kaca biru miring | panel status kuning + pelangi | panel kertas robek |
| Transisi | kartu berbalik + riak | static + CRT on | sayatan diagonal |

## 5. Beat visualization — kontrak data

- `AnalyserNode` (`fftSize 2048`, `smoothingTimeConstant 0.78`) disambung ke `<audio>` lokal lewat `MediaElementSourceNode`.
- `bass` = rata-rata magnitudo bin 20–150 Hz, dinormalisasi terhadap puncak bergulir (decay 0.995/frame) → 0..1.
- `onset` = `bass > rataRata(43 frame) × 1.35` dan jeda ≥ 180ms.
- Saat pause: nilai turun eksponensial ke 0 dalam ±400ms; saat play hidup lagi dari sinyal nyata. Tidak ada animasi palsu tanpa sinyal.
- Satu loop `requestAnimationFrame` global; tiap tema berlangganan dan menulis `transform` langsung ke elemen (bukan variabel CSS di parent).
