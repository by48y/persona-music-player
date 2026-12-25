import { sfxEngine } from '../audio/SfxEngine';
import { useAppStore } from '../store/useAppStore';
import './shared-overlays.css';

export function SettingsModal() {
  const {
    settingsOpen,
    setSettingsOpen,
    view,
    activeTheme,
    highlightedTheme,
    reducedMotion,
    toggleReducedMotion,
    sfxMuted,
    toggleSfxMuted,
    volume,
    setVolume,
    muted,
    toggleMute,
  } = useAppStore();

  if (!settingsOpen) return null;

  const visualTheme = view === 'select' ? highlightedTheme : activeTheme;
  const close = () => {
    sfxEngine.playBack(visualTheme);
    setSettingsOpen(false);
  };

  return (
    <div className="so-backdrop" role="presentation" onClick={close}>
      <section
        className="so-panel"
        data-theme={visualTheme}
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan Persona Music Player"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="so-head">
          <h2 className="so-title">Pengaturan</h2>
          <button
            type="button"
            className="so-close"
            onClick={close}
            aria-label="Tutup pengaturan"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="so-body">
          {/* Reduced Motion */}
          <div className="so-card">
            <div className="so-setting-row">
              <div>
                <strong>Gerak Berkurang (Reduced Motion)</strong>
                <p className="so-setting-desc">
                  Mengganti transisi kartu/static/sayatan menjadi crossfade 160ms, mematikan parallax &amp; ayunan MP3, dan menjaga beat visualization aktif melalui kecerahan halus.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reducedMotion}
                aria-label="Aktifkan mode gerak berkurang"
                className="so-switch"
                data-toggle-reduced-motion="true"
                onClick={toggleReducedMotion}
              >
                <span className="so-switch-knob" />
              </button>
            </div>
          </div>

          {/* Menu SFX */}
          <div className="so-card">
            <div className="so-setting-row">
              <div>
                <strong>Bunyi Menu Khas Persona (SFX)</strong>
                <p className="so-setting-desc">
                  Sintesis Web Audio API tanpa jeda: glass blip P3R, klik kenop mekanis P4R, dan clack/slash tajam P5R.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!sfxMuted}
                aria-label="Aktifkan bunyi menu"
                className="so-switch"
                onClick={toggleSfxMuted}
              >
                <span className="so-switch-knob" />
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="so-sm-btn"
                disabled={sfxMuted}
                onClick={() => sfxEngine.playSelect('p3r')}
              >
                Uji SFX P3R
              </button>
              <button
                type="button"
                className="so-sm-btn"
                disabled={sfxMuted}
                onClick={() => sfxEngine.playSelect('p4r')}
              >
                Uji SFX P4R
              </button>
              <button
                type="button"
                className="so-sm-btn"
                disabled={sfxMuted}
                onClick={() => sfxEngine.playSelect('p5r')}
              >
                Uji SFX P5R
              </button>
            </div>
          </div>

          {/* Master Audio Volume */}
          <div className="so-card">
            <div className="so-setting-row">
              <strong>Volume Musik Utama</strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="tabular-nums" style={{ fontWeight: 700 }}>
                  {muted ? 'BISU' : `${Math.round(volume * 100)}%`}
                </span>
                <button type="button" className="so-sm-btn" onClick={toggleMute}>
                  {muted ? 'Suarakan' : 'Bisukan'}
                </button>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              aria-label="Volume musik utama"
              className="so-slider"
              onChange={(e) => setVolume(Number(e.target.value))}
            />
          </div>

          {/* Keyboard Shortcuts */}
          <div className="so-card">
            <strong className="so-section-label">Pintasan Keyboard</strong>
            <div className="so-kbd-grid">
              <div className="so-kbd-item">
                <kbd>Space</kbd>
                <span>Putar / Jeda</span>
              </div>
              <div className="so-kbd-item">
                <kbd>◀ / ▶</kbd>
                <span>Ganti tema / lagu</span>
              </div>
              <div className="so-kbd-item">
                <kbd>▲ / ▼</kbd>
                <span>Navigasi daftar lagu</span>
              </div>
              <div className="so-kbd-item">
                <kbd>1 / 2 / 3</kbd>
                <span>Pindah P3R / P4R / P5R</span>
              </div>
              <div className="so-kbd-item">
                <kbd>Enter</kbd>
                <span>Masuk / Putar lagu</span>
              </div>
              <div className="so-kbd-item">
                <kbd>Esc</kbd>
                <span>Kembali / Tutup modal</span>
              </div>
              <div className="so-kbd-item">
                <kbd>M</kbd>
                <span>Bisu / Nyalakan SFX</span>
              </div>
              <div className="so-kbd-item">
                <kbd>F</kbd>
                <span>Simpan / Hapus Favorit</span>
              </div>
              <div className="so-kbd-item">
                <kbd>Q</kbd>
                <span>Buka Antrean &amp; Favorit</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
