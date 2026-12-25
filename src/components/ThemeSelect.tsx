import { useCallback, useRef, type MouseEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ASSETS, assetUrl, getTracksByTheme, THEMES } from '../data/tracks';
import { sfxEngine } from '../audio/SfxEngine';
import { useAppStore } from '../store/useAppStore';
import type { ThemeId } from '../types';
import './theme-select.css';

gsap.registerPlugin(useGSAP);

const SEAM_POLYGONS: Record<ThemeId, { left: string; right: string }> = {
  p3r: {
    left: '860,0 870,0 770,900 760,900',
    right: '1240,0 1248,0 1148,900 1140,900',
  },
  p4r: {
    left: '424,0 434,0 334,900 324,900',
    right: '1240,0 1248,0 1148,900 1140,900',
  },
  p5r: {
    left: '424,0 434,0 334,900 324,900',
    right: '804,0 812,0 712,900 704,900',
  },
};

export function ThemeSelect() {
  const {
    highlightedTheme,
    setHighlightedTheme,
    navigateWithTransition,
    sfxMuted,
    toggleSfxMuted,
    reducedMotion,
    setSettingsOpen,
    setAboutOpen,
    setQueueOpen,
    queue,
    favorites,
    playingTrack,
  } = useAppStore();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const bgRefs = useRef<Record<ThemeId, HTMLDivElement | null>>({
    p3r: null,
    p4r: null,
    p5r: null,
  });
  const protagRefs = useRef<Record<ThemeId, HTMLDivElement | null>>({
    p3r: null,
    p4r: null,
    p5r: null,
  });
  const logoRefs = useRef<Record<ThemeId, HTMLDivElement | null>>({
    p3r: null,
    p4r: null,
    p5r: null,
  });

  // Multi-layer GPU parallax via GSAP quickTo (desktop fine-pointer only, disabled in reducedMotion)
  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      const bgEls = Object.values(bgRefs.current).filter(Boolean) as HTMLDivElement[];
      const protagEls = Object.values(protagRefs.current).filter(Boolean) as HTMLDivElement[];
      const logoEls = Object.values(logoRefs.current).filter(Boolean) as HTMLDivElement[];

      if (reducedMotion) {
        gsap.set([...bgEls, ...protagEls, ...logoEls], { x: 0, y: 0 });
        return;
      }

      const mm = gsap.matchMedia();
      mm.add('(hover: hover) and (pointer: fine) and (min-width: 900px)', () => {
        const bgX = bgEls.map((el) => gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' }));
        const bgY = bgEls.map((el) => gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' }));
        const prX = protagEls.map((el) => gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' }));
        const prY = protagEls.map((el) => gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' }));
        const lgX = logoEls.map((el) => gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' }));
        const lgY = logoEls.map((el) => gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' }));

        const onMove = (e: PointerEvent) => {
          const nx = (e.clientX / window.innerWidth - 0.5) * 2;
          const ny = (e.clientY / window.innerHeight - 0.5) * 2;
          bgX.forEach((fn) => fn(-nx * 12));
          bgY.forEach((fn) => fn(-ny * 8));
          prX.forEach((fn) => fn(nx * 16));
          prY.forEach((fn) => fn(ny * 5));
          lgX.forEach((fn) => fn(nx * 7));
          lgY.forEach((fn) => fn(ny * 4));
        };

        const onLeave = () => {
          bgX.forEach((fn) => fn(0));
          bgY.forEach((fn) => fn(0));
          prX.forEach((fn) => fn(0));
          prY.forEach((fn) => fn(0));
          lgX.forEach((fn) => fn(0));
          lgY.forEach((fn) => fn(0));
        };

        root.addEventListener('pointermove', onMove, { passive: true });
        root.addEventListener('pointerleave', onLeave, { passive: true });

        return () => {
          root.removeEventListener('pointermove', onMove);
          root.removeEventListener('pointerleave', onLeave);
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [reducedMotion] }
  );

  const handleHoverTheme = useCallback(
    (theme: ThemeId) => {
      if (highlightedTheme !== theme) {
        setHighlightedTheme(theme);
        sfxEngine.playHover(theme);
      }
    },
    [highlightedTheme, setHighlightedTheme]
  );

  const handleEnterTheme = useCallback(
    (theme: ThemeId, e?: MouseEvent) => {
      e?.stopPropagation();
      setHighlightedTheme(theme);
      sfxEngine.playSelect(theme);
      navigateWithTransition('landing', theme);
    },
    [navigateWithTransition, setHighlightedTheme]
  );

  const handleMobileBandTap = useCallback(
    (theme: ThemeId) => {
      if (highlightedTheme !== theme) {
        setHighlightedTheme(theme);
        sfxEngine.playHover(theme);
      } else {
        sfxEngine.playSelect(theme);
        navigateWithTransition('landing', theme);
      }
    },
    [highlightedTheme, navigateWithTransition, setHighlightedTheme]
  );

  const p3Tracks = getTracksByTheme('p3r');
  const p4Tracks = getTracksByTheme('p4r');
  const p5Tracks = getTracksByTheme('p5r');
  const seams = SEAM_POLYGONS[highlightedTheme];
  const savedCount = queue.length + favorites.length;

  return (
    <main
      ref={rootRef}
      className={`ts-root${playingTrack ? ' has-mini' : ''}`}
      data-highlight={highlightedTheme}
      aria-label="Pilih tema Persona"
    >
      {/* ==================== DESKTOP 3-SLICE STAGE ==================== */}
      <div className="ts-slices">
        {/* --- SLICE 1: PERSONA 3 RELOAD --- */}
        <section
          className={`ts-slice ts-slice--p3r ${highlightedTheme === 'p3r' ? 'is-active' : 'is-dim'}`}
          aria-label="Tema Persona 3 Reload"
          data-theme-slice="p3r"
          onPointerEnter={() => handleHoverTheme('p3r')}
          onClick={() => handleEnterTheme('p3r')}
        >
          <div
            className="ts-bg-layer"
            ref={(el) => {
              bgRefs.current.p3r = el;
            }}
          >
            <div className="ts-bg-breathe ts-p3-bg" />
            <div className="ts-p3-rays" />
            <div className="ts-p3-glow" />
          </div>

          <div
            className="ts-protag-wrap"
            ref={(el) => {
              protagRefs.current.p3r = el;
            }}
          >
            <img
              className="ts-protag ts-protag--p3r"
              src={assetUrl(ASSETS.protag.p3Makoto)}
              alt="Makoto Yuki — Persona 3 Reload"
            />
          </div>

          <div className="ts-p3-cutin" aria-hidden="true">
            <div className="ts-p3-cutin-rail" />
            <div className="ts-p3-cutin-deck">
              <div className="ts-p3-cutin-stripe" />
            </div>
            <div className="ts-p3-caption">
              <span className="ts-p3-pill">S.E.E.S.</span>
              <span className="ts-p3-who">
                MAKOTO YUKI<small>· P3 RELOAD</small>
              </span>
            </div>
          </div>

          <div className="ts-p3-vert" aria-hidden="true">
            <b>RELOAD</b>
          </div>

          <i className="ts-bubble" style={{ left: '10.3%', top: '27.5%', width: 26, height: 26 }} />
          <i className="ts-bubble" style={{ left: '19.4%', top: '19.4%', width: 14, height: 14 }} />
          <i className="ts-bubble" style={{ left: '8.9%', top: '37.5%', width: 11, height: 11 }} />
          <i
            className="ts-bubble"
            style={{ left: '44.2%', top: '80.4%', width: 34, height: 34, opacity: 0.75 }}
          />
          <i className="ts-bubble" style={{ left: '33%', top: '82.4%', width: 16, height: 16 }} />
          <i className="ts-shard" style={{ left: '24.2%', top: '27.2%', width: 30, height: 22 }} />
          <i
            className="ts-shard ts-shard--cyan"
            style={{ left: '48.1%', top: '41.3%', width: 20, height: 28 }}
          />
          <i className="ts-shard" style={{ left: '46.3%', top: '23.3%', width: 15, height: 13 }} />

          <div
            className="ts-logo-layer"
            ref={(el) => {
              logoRefs.current.p3r = el;
            }}
          >
            <div className="ts-p3-ui">
              <img
                className="ts-p3-logo"
                src={assetUrl(ASSETS.logos.p3rOnDark)}
                alt="Persona 3 Reload"
              />
              <div className="ts-p3-meta">
                <span className="ts-key ts-p3-key" aria-hidden="true">
                  1
                </span>
                <span className="ts-p3-name">Persona 3 Reload · 4 lagu · MP3 Makoto</span>
              </div>

              <button
                type="button"
                className="ts-p3-enter ts-active-cta"
                data-enter-theme="p3r"
                onClick={(e) => handleEnterTheme('p3r', e)}
              >
                <span className="ts-p3-enter-slab ts-p3-enter-slab--pink" aria-hidden="true" />
                <span className="ts-p3-enter-slab" aria-hidden="true" />
                <b>MASUK</b>
              </button>

              <div className="ts-p3-tracks ts-active-cta" aria-hidden="true">
                {p3Tracks.slice(0, 3).map((t, i) => (
                  <span key={t.id} style={{ opacity: i === 0 ? 0.95 : i === 1 ? 0.65 : 0.4 }}>
                    {t.title}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* --- SLICE 2: PERSONA 4 REVIVAL --- */}
        <section
          className={`ts-slice ts-slice--p4r ${highlightedTheme === 'p4r' ? 'is-active' : 'is-dim'}`}
          aria-label="Tema Persona 4 Revival"
          data-theme-slice="p4r"
          onPointerEnter={() => handleHoverTheme('p4r')}
          onClick={() => handleEnterTheme('p4r')}
        >
          <div
            className="ts-bg-layer"
            ref={(el) => {
              bgRefs.current.p4r = el;
            }}
          >
            <div className="ts-bg-breathe ts-p4-bg" />
            <div className="ts-p4-rainbow" />
            <div className="ts-p4-rainbow ts-p4-rainbow--b" />
          </div>

          <div
            className="ts-protag-wrap"
            ref={(el) => {
              protagRefs.current.p4r = el;
            }}
          >
            <img
              className="ts-protag ts-protag--p4r"
              src={assetUrl(ASSETS.protag.p4Yu)}
              alt="Yu Narukami — Persona 4 Revival"
            />
          </div>

          <div className="ts-p4-plate" data-p4-nameplate="true">
            <span className="ts-p4-plate-who">YU NARUKAMI</span>
            <span className="ts-p4-plate-team">INVESTIGATION TEAM</span>
          </div>

          <div
            className="ts-logo-layer"
            ref={(el) => {
              logoRefs.current.p4r = el;
            }}
          >
            <div className="ts-p4-ui">
              <span className="ts-key ts-p4-key" aria-hidden="true">
                2
              </span>
              <img
                className="ts-p4-logo"
                src={assetUrl(ASSETS.logos.p4rClean)}
                alt="Persona 4 Revival"
              />
              <div className="ts-p4-tag">TV Midnight Channel · 4 lagu</div>

              <button
                type="button"
                className="ts-p4-enter ts-active-cta"
                data-enter-theme="p4r"
                onClick={(e) => handleEnterTheme('p4r', e)}
              >
                MASUK
              </button>

              <div className="ts-p4-tracks ts-active-cta" aria-hidden="true">
                {p4Tracks.slice(0, 3).map((t) => (
                  <span key={t.id}>
                    {t.channelCode} · {t.title}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* --- SLICE 3: PERSONA 5 ROYAL --- */}
        <section
          className={`ts-slice ts-slice--p5r ${highlightedTheme === 'p5r' ? 'is-active' : 'is-dim'}`}
          aria-label="Tema Persona 5 Royal"
          data-theme-slice="p5r"
          onPointerEnter={() => handleHoverTheme('p5r')}
          onClick={() => handleEnterTheme('p5r')}
        >
          <div
            className="ts-bg-layer"
            ref={(el) => {
              bgRefs.current.p5r = el;
            }}
          >
            <div className="ts-bg-breathe ts-p5-bg" />
            <div className="ts-p5-halftone" />
            <div className="ts-p5-glow" />
          </div>

          <div
            className="ts-protag-wrap"
            ref={(el) => {
              protagRefs.current.p5r = el;
            }}
          >
            <img
              className="ts-protag ts-protag--p5r"
              src={assetUrl(ASSETS.protag.p5Joker)}
              alt="Joker — Persona 5 Royal"
            />
          </div>

          <div className="ts-p5-wedge" aria-hidden="true">
            <div className="ts-p5-slash-white" />
            <div className="ts-p5-slash-red" />
            <div className="ts-p5-slash-ink" />
            <div className="ts-p5-badge">
              <span className="ts-p5-badge-who">JOKER</span>
              <span className="ts-p5-badge-team">PHANTOM THIEVES</span>
            </div>
          </div>

          <div
            className="ts-logo-layer"
            ref={(el) => {
              logoRefs.current.p5r = el;
            }}
          >
            <div className="ts-p5-ui">
              <span className="ts-key ts-p5-key" aria-hidden="true">
                3
              </span>
              <img
                className="ts-p5-logo"
                src={assetUrl(ASSETS.logos.p5rWhite)}
                alt="Persona 5 Royal"
              />
              <div className="ts-p5-tag">Kaset Phantom · 4 lagu</div>

              <button
                type="button"
                className="ts-p5-enter ts-active-cta"
                data-enter-theme="p5r"
                onClick={(e) => handleEnterTheme('p5r', e)}
              >
                MASUK
              </button>

              <div className="ts-p5-tracks ts-active-cta" aria-hidden="true">
                {p5Tracks.slice(0, 3).map((t) => (
                  <span key={t.id}>{t.title}</span>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Diagonal crisp white seam dividers */}
      <svg className="ts-seams" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="ts-seam-line" points={seams.left} fill="#FFFFFF" />
        <polygon className="ts-seam-line" points={seams.right} fill="#FFFFFF" opacity="0.62" />
      </svg>

      {/* Desktop Top HUD */}
      <header className="ts-hud-top">
        <h1 className="ts-title">Pilih tema Persona</h1>
        <div className="ts-hud-actions">
          <button
            type="button"
            className={`ts-icon-btn ${sfxMuted ? 'is-active' : ''}`}
            onClick={toggleSfxMuted}
            aria-label={sfxMuted ? 'Aktifkan bunyi menu' : 'Bisukan bunyi menu'}
            title={sfxMuted ? 'SFX Bisu (M)' : 'SFX Aktif (M)'}
          >
            {sfxMuted ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
                <path d="M17 9l5 6M22 9l-5 6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
                <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
              </svg>
            )}
          </button>

          <button
            type="button"
            className="ts-icon-btn"
            onClick={() => {
              sfxEngine.playHover(highlightedTheme);
              setQueueOpen(true);
            }}
            aria-label="Antrean dan Favorit"
            title="Antrean & Favorit (Q)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 6h16M4 12h12M4 18h8" />
              <path d="M17 14l4 3-4 3v-6z" fill="currentColor" />
            </svg>
            {savedCount > 0 && <span className="ts-badge-count tabular-nums">{savedCount}</span>}
          </button>

          <button
            type="button"
            className={`ts-icon-btn ${reducedMotion ? 'is-active' : ''}`}
            onClick={() => {
              sfxEngine.playHover(highlightedTheme);
              setSettingsOpen(true);
            }}
            aria-label="Pengaturan & Gerak Berkurang"
            title="Pengaturan & Gerak Berkurang"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
            </svg>
          </button>

          <button
            type="button"
            className="ts-icon-btn"
            onClick={() => {
              sfxEngine.playHover(highlightedTheme);
              setAboutOpen(true);
            }}
            aria-label="Tentang proyek & kredit"
            title="Tentang & Kredit"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v6M12 7.5v.5" />
            </svg>
          </button>
        </div>
      </header>

      {/* Desktop Bottom Keyboard Hint Bar */}
      <footer className="ts-hint" aria-label="Pintasan keyboard">
        <span>
          <kbd>◀</kbd>
          <kbd>▶</kbd>Ganti sorotan
        </span>
        <span>
          <kbd>1</kbd>
          <kbd>2</kbd>
          <kbd>3</kbd>Pilih cepat
        </span>
        <span>
          <kbd>Enter</kbd>Masuk {THEMES[highlightedTheme].shortName}
        </span>
        <span>
          <kbd>M</kbd>Bisu SFX
        </span>
      </footer>

      {/* ==================== MOBILE STACKED DIAGONAL BANDS (< 900px) ==================== */}
      <div className="ts-mobile">
        <header className="ts-m-top">
          <b>Pilih tema</b>
          <div className="ts-m-icons">
            <button
              type="button"
              className={`ts-m-ico ${sfxMuted ? 'is-active' : ''}`}
              onClick={toggleSfxMuted}
              aria-label={sfxMuted ? 'Aktifkan bunyi menu' : 'Bisukan bunyi menu'}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
                {sfxMuted ? (
                  <path d="M17 9l5 6M22 9l-5 6" />
                ) : (
                  <path d="M16.5 8.5a5 5 0 0 1 0 7" />
                )}
              </svg>
            </button>
            <button
              type="button"
              className="ts-m-ico"
              onClick={() => setQueueOpen(true)}
              aria-label="Antrean dan Favorit"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h12M4 18h8" />
                <path d="M17 14l4 3-4 3v-6z" fill="currentColor" />
              </svg>
            </button>
            <button
              type="button"
              className={`ts-m-ico ${reducedMotion ? 'is-active' : ''}`}
              onClick={() => setSettingsOpen(true)}
              aria-label="Pengaturan"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
            </button>
            <button
              type="button"
              className="ts-m-ico"
              onClick={() => setAboutOpen(true)}
              aria-label="Tentang"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 11v6M12 7.5v.5" />
              </svg>
            </button>
          </div>
        </header>

        <div className="ts-m-stack">
          {/* Band 1: P3R */}
          <div
            role="button"
            tabIndex={0}
            className={`ts-m-band ts-m-band--p3r ${highlightedTheme === 'p3r' ? 'is-active' : 'is-dim'}`}
            onClick={() => handleMobileBandTap('p3r')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleEnterTheme('p3r');
              }
            }}
            aria-label="Persona 3 Reload"
          >
            <img
              className="ts-m-protag ts-m-protag--p3r"
              src={assetUrl(ASSETS.protag.p3Makoto)}
              alt="Makoto Yuki"
            />
            <div className="ts-m-info">
              <img
                className="ts-m-logo"
                src={assetUrl(ASSETS.logos.p3rOnDark)}
                alt="Persona 3 Reload"
              />
              {highlightedTheme === 'p3r' && (
                <>
                  <button
                    type="button"
                    className="ts-m-enter ts-m-enter--p3r"
                    onClick={(e) => handleEnterTheme('p3r', e)}
                  >
                    MASUK
                  </button>
                  <div className="ts-m-sub ts-m-sub--p3r">
                    FULL MOON FULL LIFE
                    <br />4 lagu · MP3 Makoto
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Band 2: P4R */}
          <div
            role="button"
            tabIndex={0}
            className={`ts-m-band ts-m-band--p4r ${highlightedTheme === 'p4r' ? 'is-active' : 'is-dim'}`}
            onClick={() => handleMobileBandTap('p4r')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleEnterTheme('p4r');
              }
            }}
            aria-label="Persona 4 Revival"
          >
            <img
              className="ts-m-protag ts-m-protag--p4r"
              src={assetUrl(ASSETS.protag.p4Yu)}
              alt="Yu Narukami"
            />
            <div className="ts-m-info">
              <img
                className="ts-m-logo"
                src={assetUrl(ASSETS.logos.p4rClean)}
                alt="Persona 4 Revival"
              />
              {highlightedTheme === 'p4r' ? (
                <>
                  <button
                    type="button"
                    className="ts-m-enter ts-m-enter--p4r"
                    onClick={(e) => handleEnterTheme('p4r', e)}
                  >
                    MASUK
                  </button>
                  <div className="ts-m-sub ts-m-sub--p4r">YU NARUKAMI · TV CRT</div>
                </>
              ) : (
                <div className="ts-m-sub ts-m-sub--p4r">YU NARUKAMI · INVESTIGATION TEAM</div>
              )}
            </div>
          </div>

          {/* Band 3: P5R */}
          <div
            role="button"
            tabIndex={0}
            className={`ts-m-band ts-m-band--p5r ${highlightedTheme === 'p5r' ? 'is-active' : 'is-dim'}`}
            onClick={() => handleMobileBandTap('p5r')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleEnterTheme('p5r');
              }
            }}
            aria-label="Persona 5 Royal"
          >
            <img
              className="ts-m-protag ts-m-protag--p5r"
              src={assetUrl(ASSETS.protag.p5Joker)}
              alt="Joker"
            />
            <div className="ts-m-info">
              <img
                className="ts-m-logo"
                src={assetUrl(ASSETS.logos.p5rWhite)}
                alt="Persona 5 Royal"
              />
              {highlightedTheme === 'p5r' ? (
                <>
                  <button
                    type="button"
                    className="ts-m-enter ts-m-enter--p5r"
                    onClick={(e) => handleEnterTheme('p5r', e)}
                  >
                    MASUK
                  </button>
                  <div className="ts-m-sub ts-m-sub--p5r">JOKER · KASET PHANTOM</div>
                </>
              ) : (
                <div className="ts-m-sub ts-m-sub--p5r">JOKER · PHANTOM THIEVES</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
