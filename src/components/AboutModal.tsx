import { sfxEngine } from '../audio/SfxEngine';
import { useAppStore } from '../store/useAppStore';
import './shared-overlays.css';

export function AboutModal() {
  const { aboutOpen, setAboutOpen, view, activeTheme, highlightedTheme } = useAppStore();

  if (!aboutOpen) return null;

  const visualTheme = view === 'select' ? highlightedTheme : activeTheme;
  const close = () => {
    sfxEngine.playBack(visualTheme);
    setAboutOpen(false);
  };

  return (
    <div className="so-backdrop" role="presentation" onClick={close}>
      <section
        className="so-panel"
        data-theme={visualTheme}
        role="dialog"
        aria-modal="true"
        aria-label="Tentang Persona Music Player dan Kredit"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="so-head">
          <h2 className="so-title">Tentang &amp; Kredit</h2>
          <button
            type="button"
            className="so-close"
            onClick={close}
            aria-label="Tutup modal tentang"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="so-body">
          <div className="so-about-notice">
            <strong>Persona Music Player</strong> adalah proyek buatan penggemar (<em>fan-made project</em>) oleh{' '}
            <a
              className="so-about-link"
              href="https://github.com/by48y"
              target="_blank"
              rel="noreferrer"
            >
              by48y (github.com/by48y)
            </a>{' '}
            untuk tujuan belajar serta eksplorasi antarmuka, motion 60fps, dan visualisasi audio Web Audio API.
            <br />
            <strong>Bukan situs resmi Atlus / SEGA / P-Studio.</strong> Seluruh merek dagang, logo, karakter, dan judul lagu seri Persona adalah hak milik Atlus &amp; SEGA.
          </div>

          <div className="so-card">
            <strong className="so-section-label">Kredit Musik, Komposer &amp; Vokalis</strong>
            <ul className="so-about-list">
              <li>
                <strong>Persona 3 Reload:</strong> Vokalis Azumi Takahashi, Lotus Juice, Yumi Kawamura (versi asli) · Komposer/Aransemen Atsushi Kitajoh &amp; Shoji Meguro.
              </li>
              <li>
                <strong>Persona 4 Revival:</strong> Vokalis Shiori Sasaki, Shihoko Hirata · Komposer/Aransemen Shoji Meguro &amp; Ryota Kozuka.
              </li>
              <li>
                <strong>Persona 5 Royal:</strong> Vokalis Lyn Inaizumi · Komposer Shoji Meguro.
              </li>
            </ul>
          </div>

          <div className="so-card">
            <strong className="so-section-label">Kredit Sumber Gambar Referensi</strong>
            <p className="so-setting-desc" style={{ marginTop: 0 }}>
              Seluruh warna terukur, referensi tata letak UI, logo asli, latar kelas/stasiun, serta potret karakter diturunkan langsung dari arsip referensi terdokumentasi di{' '}
              <span className="so-code">referensi-banyak/gambar/SUMBER-GAMBAR.md</span> (Nintendo JP Store, Medium, Exblog, One More Game, GamesRadar, StaticNeo, Bahamut, GameBanana, Ekkow, Gamer555, OffPSX, Automaton, PlayStation API, GamingBolt) dan potret serasi Shigenori Soejima (<span className="so-code">mc-seirama/</span>). Tidak ada logo tiruan hasil generate.
            </p>
          </div>

          <div className="so-card">
            <strong className="so-section-label">Audio Lokal Offline &amp; Cara Mengganti Berkas</strong>
            <p className="so-setting-desc" style={{ marginTop: 0 }}>
              Pemutaran berjalan 100% offline langsung dari berkas audio lokal di{' '}
              <span className="so-code">public/audio/&#123;p3r,p4r,p5r&#125;/*.mp3</span> (tanpa embed YouTube dan tanpa dialog unggah). Trek bawaan berupa aransemen instrumental fan-tribute aman hak cipta dengan dinamika bass nyata untuk uji visualisasi FFT; Anda dapat mengganti tiap berkas <span className="so-code">.mp3</span> 1:1 memakai nama berkas yang sama untuk koleksi pribadi.
            </p>
          </div>

          <div className="so-card">
            <strong className="so-section-label">Teknologi &amp; Disiplin Desain</strong>
            <p className="so-setting-desc" style={{ marginTop: 0 }}>
              Dibangun dengan React 19, TypeScript, Vite, Tailwind CSS v4, GSAP (<span className="so-code">@gsap/react</span>), dan Web Audio API (<span className="so-code">AnalyserNode</span> FFT 2048 &amp; sintesis SFX prosedural) mengikuti standar <span className="so-code">design-dna</span>, <span className="so-code">anti-slop-design</span>, <span className="so-code">60fps-animation</span>, <span className="so-code">accessible-animation</span>, dan <span className="so-code">replica</span>.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
