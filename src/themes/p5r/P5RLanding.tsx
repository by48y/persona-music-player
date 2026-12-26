import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { sfxEngine } from '../../audio/SfxEngine';
import { ASSETS, assetUrl, filterTracks, formatTime } from '../../data/tracks';
import { useAppStore } from '../../store/useAppStore';
import type { MoodFilter } from '../../types';
import './p5r.css';

gsap.registerPlugin(useGSAP);

const P5R_MOODS: ReadonlyArray<{ id: MoodFilter; label: string }> = [
  { id: 'all', label: 'SEMUA' },
  { id: 'pertempuran', label: 'PERTEMPURAN' },
  { id: 'semangat', label: 'SEMANGAT' },
  { id: 'santai', label: 'SANTAI' },
];

export function P5RLanding() {
  const {
    themeTracks,
    selectedTrackId,
    setSelectedTrackId,
    playingTrackId,
    isPlaying,
    playTrack,
    navigateWithTransition,
    searchQuery,
    setSearchQuery,
    moodFilter,
    setMoodFilter,
    resetFilters,
    favorites,
    isFavorite,
    toggleFavorite,
    queue,
    addToQueue,
    setQueueOpen,
    sfxMuted,
    toggleSfxMuted,
    setSettingsOpen,
    setAboutOpen,
    reducedMotion,
  } = useAppStore();

  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const jokerRef = useRef<HTMLImageElement>(null);
  const lastHoverIdRef = useRef<string | null>(null);

  const p5rFavCount = useMemo(
    () => themeTracks.filter((t) => favorites.includes(t.id)).length,
    [themeTracks, favorites]
  );

  const visibleTracks = useMemo(
    () =>
      filterTracks('p5r', searchQuery, moodFilter, {
        favoritesOnly,
        favorites,
      }),
    [searchQuery, moodFilter, favoritesOnly, favorites]
  );

  const focusedTrack = useMemo(() => {
    const exact = visibleTracks.find((t) => t.id === selectedTrackId);
    if (exact) return exact;
    const inTheme = themeTracks.find((t) => t.id === selectedTrackId);
    return visibleTracks[0] ?? inTheme ?? themeTracks[0];
  }, [visibleTracks, themeTracks, selectedTrackId]);

  // Keep selectedTrackId synced to a visible P5R track when filter changes
  useEffect(() => {
    if (visibleTracks.length > 0 && !visibleTracks.some((t) => t.id === selectedTrackId)) {
      setSelectedTrackId(visibleTracks[0].id);
    }
  }, [visibleTracks, selectedTrackId, setSelectedTrackId]);

  // Staggered spring entrance animation (40ms stagger, compositor-only)
  useGSAP(
    () => {
      if (reducedMotion) {
        gsap.fromTo(
          '.p5r-anim-enter',
          { opacity: 0 },
          { opacity: 1, duration: 0.16, ease: 'power2.out', clearProps: 'opacity' }
        );
        return;
      }

      gsap.from('.p5r-row', {
        x: 34,
        opacity: 0,
        duration: 0.28,
        stagger: 0.04,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.p5r-calling-card', {
        x: -24,
        opacity: 0,
        duration: 0.26,
        ease: 'power3.out',
        clearProps: 'opacity',
      });
    },
    { scope: rootRef, dependencies: [reducedMotion] }
  );

  // Subtle pointer parallax on desktop (GSAP quickTo, gated to fine pointer & !reducedMotion)
  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;
    const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    if (!finePointer) return;

    const plateEl = plateRef.current;
    const jokerEl = jokerRef.current;
    if (!plateEl || !jokerEl) return;

    const plateX = gsap.quickTo(plateEl, 'x', { duration: 0.4, ease: 'power3.out' });
    const plateY = gsap.quickTo(plateEl, 'y', { duration: 0.4, ease: 'power3.out' });
    const jokerX = gsap.quickTo(jokerEl, 'x', { duration: 0.35, ease: 'power3.out' });
    const jokerY = gsap.quickTo(jokerEl, 'y', { duration: 0.35, ease: 'power3.out' });

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      plateX(-nx * 14);
      plateY(-ny * 10);
      jokerX(nx * 16);
      jokerY(ny * 8);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      gsap.set([plateEl, jokerEl], { x: 0, y: 0 });
    };
  }, [reducedMotion]);

  const handleBackToSelect = () => {
    sfxEngine.playBack('p5r');
    navigateWithTransition('select', 'p5r');
  };

  const handleSelectTrack = (trackId: string) => {
    sfxEngine.playSelect('p5r');
    playTrack(trackId, true);
  };

  const handleRowHover = (trackId: string) => {
    if (lastHoverIdRef.current !== trackId) {
      lastHoverIdRef.current = trackId;
      sfxEngine.playHover('p5r');
    }
    if (selectedTrackId !== trackId) {
      setSelectedTrackId(trackId);
    }
  };

  const stationUrl = assetUrl(ASSETS.plates.p5Station);
  const logoUrl = assetUrl(ASSETS.logos.p5rWhite);
  const jokerUrl = assetUrl(ASSETS.protag.p5Joker);

  return (
    <div ref={rootRef} className="p5r-root p5r-landing" data-theme="p5r">
      {/* Desktop Tokyo Subway + Starburst + Upright Soejima Joker */}
      <div
        ref={plateRef}
        className="p5r-land-plate"
        style={{ backgroundImage: `url(${stationUrl})` }}
        aria-hidden="true"
      />
      <div className="p5r-land-shade" aria-hidden="true" />
      <div className="p5r-land-joker-glow" aria-hidden="true" />
      <div className="p5r-land-joker-dots" aria-hidden="true" />
      <img
        ref={jokerRef}
        className="p5r-land-joker"
        src={jokerUrl}
        alt="Joker — Persona 5 Royal"
      />
      <div className="p5r-land-star-wrap" aria-hidden="true">
        <div className="p5r-land-star-spin motion-ambient" />
      </div>
      <div className="p5r-land-red-slash" aria-hidden="true" />

      {/* Mobile Hero Header (Phone 2 clone of 08-mobile.png) */}
      <div
        className="p5r-mobile-hero"
        style={{ backgroundImage: `url(${stationUrl})` }}
      >
        <div className="p5r-mobile-hero-top">
          <button
            type="button"
            className="p5r-btn"
            onClick={handleBackToSelect}
            aria-label="Kembali ke Pilih Tema Persona"
          >
            <span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M16 4l-10 8 10 8V4z" />
              </svg>
              Tema
            </span>
          </button>

          <div className="p5r-nav-group">
            <button
              type="button"
              className={`p5r-btn p5r-btn--flat ${favoritesOnly ? 'p5r-btn--active' : ''}`}
              onClick={() => {
                sfxEngine.playHover('p5r');
                setFavoritesOnly((prev) => !prev);
              }}
              aria-pressed={favoritesOnly}
            >
              <span>Favorit ({p5rFavCount})</span>
            </button>
            <button
              type="button"
              className="p5r-btn p5r-btn--flat p5r-btn--icon"
              onClick={() => {
                sfxEngine.playHover('p5r');
                setQueueOpen(true);
              }}
              aria-label={`Buka Antrean (${queue.length})`}
            >
              <span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                  <path d="M4 6h16M4 12h12M4 18h8M17 15l5 3-5 3v-6z" />
                </svg>
              </span>
            </button>
            <button
              type="button"
              className="p5r-btn p5r-btn--flat p5r-btn--icon"
              onClick={() => {
                sfxEngine.playHover('p5r');
                setSettingsOpen(true);
              }}
              aria-label="Pengaturan"
            >
              <span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" />
                </svg>
              </span>
            </button>
          </div>
        </div>

        <img className="p5r-mobile-hero-logo" src={logoUrl} alt="Persona 5 Royal" />
        <img className="p5r-mobile-hero-joker" src={jokerUrl} alt="Joker" />
      </div>

      {/* Desktop Top Navigation Bar */}
      <header className="p5r-topbar">
        <button
          type="button"
          className="p5r-btn"
          onClick={handleBackToSelect}
          aria-label="Kembali ke Pilih Tema Persona (Esc)"
        >
          <span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M16 4l-10 8 10 8V4z" />
            </svg>
            ESC · Ganti Tema Persona
          </span>
        </button>

        <nav className="p5r-nav-group" aria-label="Navigasi Persona 5 Royal">
          <button
            type="button"
            className={`p5r-btn p5r-btn--flat ${!favoritesOnly ? 'p5r-btn--active' : ''}`}
            onClick={() => {
              sfxEngine.playHover('p5r');
              setFavoritesOnly(false);
            }}
            aria-pressed={!favoritesOnly}
          >
            <span>Daftar Lagu ({themeTracks.length})</span>
          </button>

          <button
            type="button"
            className={`p5r-btn p5r-btn--flat ${favoritesOnly ? 'p5r-btn--active' : ''}`}
            onClick={() => {
              sfxEngine.playHover('p5r');
              setFavoritesOnly((prev) => !prev);
            }}
            aria-pressed={favoritesOnly}
          >
            <span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#EC0506" aria-hidden="true">
                <path d="M12 2L4 12l8 10 8-10z" />
              </svg>
              Favorit ({p5rFavCount})
            </span>
          </button>

          <button
            type="button"
            className="p5r-btn p5r-btn--flat"
            onClick={() => {
              sfxEngine.playHover('p5r');
              setQueueOpen(true);
            }}
          >
            <span>Antrean ({queue.length})</span>
          </button>

          <button
            type="button"
            className={`p5r-btn p5r-btn--flat ${sfxMuted ? 'p5r-btn--muted' : ''}`}
            onClick={() => {
              toggleSfxMuted();
            }}
            aria-pressed={!sfxMuted}
            aria-label={sfxMuted ? 'Aktifkan bunyi menu SFX' : 'Bisukan bunyi menu SFX'}
          >
            <span>
              {sfxMuted ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M22 9l-6 6M16 9l6 6" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />
                </svg>
              )}
              {sfxMuted ? 'SFX OFF' : 'SFX'}
            </span>
          </button>

          <button
            type="button"
            className="p5r-btn p5r-btn--flat p5r-btn--icon"
            onClick={() => {
              sfxEngine.playHover('p5r');
              setSettingsOpen(true);
            }}
            aria-label="Buka Pengaturan"
            title="Pengaturan"
          >
            <span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" />
              </svg>
            </span>
          </button>

          <button
            type="button"
            className="p5r-btn p5r-btn--flat p5r-btn--icon"
            onClick={() => {
              sfxEngine.playHover('p5r');
              setAboutOpen(true);
            }}
            aria-label="Tentang dan Kredit"
            title="Tentang"
          >
            <span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 16v-4M12 8h.01" />
              </svg>
            </span>
          </button>
        </nav>
      </header>

      {/* Main Split Content */}
      <div className="p5r-land-body p5r-anim-enter">
        {/* Left Column: P5R Logo + Cyan PILIH LAGU Badge + Calling Card */}
        <section className="p5r-land-left" aria-label="Info Lagu Persona 5 Royal">
          <div className="p5r-brand-block">
            <img className="p5r-logo-hero" src={logoUrl} alt="Persona 5 Royal" />
            <div className="p5r-press-wrap" aria-label="Pilih Lagu">
              <i className="p5r-cyan-poly" aria-hidden="true" />
              <div className="p5r-ransom-badge" aria-hidden="true">
                <i className="p5r-ra">P</i>
                <i className="p5r-rb">I</i>
                <i className="p5r-ra">L</i>
                <i className="p5r-rc">I</i>
                <i className="p5r-rb">H</i>
                <i className="p5r-ra" style={{ marginLeft: 7 }}>
                  L
                </i>
                <i className="p5r-rc">A</i>
                <i className="p5r-rb">G</i>
                <i className="p5r-ra">U</i>
              </div>
            </div>
          </div>

          {focusedTrack && (
            <aside className="p5r-calling-card" aria-label="Detail Calling Card Lagu Terpilih">
              <div className="p5r-calling-card-head">
                <b>
                  CALLING CARD · 0{focusedTrack.trackNumber}/0{themeTracks.length}
                </b>
                <span className="p5r-mood-tag">
                  <span>{focusedTrack.moodLabel}</span>
                </span>
              </div>
              <h2>{focusedTrack.title}</h2>
              <div className="p5r-art">{focusedTrack.artist}</div>
              <p className="p5r-desc">
                {focusedTrack.context} Sumber lokal: {focusedTrack.audioPath}
              </p>

              <div className="p5r-calling-actions">
                <button
                  type="button"
                  className="p5r-cta-play"
                  onClick={() => handleSelectTrack(focusedTrack.id)}
                >
                  <span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M6 4l15 8-15 8V4z" />
                    </svg>
                    {playingTrackId === focusedTrack.id && isPlaying ? 'BUKA KASET' : 'PUTAR KASET'}
                  </span>
                </button>

                <button
                  type="button"
                  className={`p5r-cta-sub ${isFavorite(focusedTrack.id) ? 'p5r-cta-sub--on' : ''}`}
                  onClick={() => {
                    sfxEngine.playHover('p5r');
                    toggleFavorite(focusedTrack.id);
                  }}
                  aria-pressed={isFavorite(focusedTrack.id)}
                >
                  <span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 2L4 12l8 10 8-10z" />
                    </svg>
                    {isFavorite(focusedTrack.id) ? 'FAVORIT' : 'SUKA'}
                  </span>
                </button>

                <button
                  type="button"
                  className="p5r-cta-sub"
                  onClick={() => {
                    sfxEngine.playHover('p5r');
                    addToQueue(focusedTrack.id);
                  }}
                >
                  <span>+ ANTREAN</span>
                </button>
              </div>
            </aside>
          )}
        </section>

        {/* Right Column: Search, Mood Chips & Jagged Track Panel */}
        <main className="p5r-land-right" aria-label="Daftar Lagu Persona 5 Royal">
          <div className="p5r-filter-bar">
            <label className="p5r-search-wrap" aria-label="Cari lagu Persona 5 Royal">
              <div className="p5r-search-inner">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#D9DBD8"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="M21 21l-4.35-4.35" />
                </svg>
                <input
                  type="search"
                  className="p5r-search-input"
                  placeholder="Cari lagu Persona 5..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </label>

            <div className="p5r-chip-group" role="group" aria-label="Filter suasana lagu">
              {P5R_MOODS.map((chip) => {
                const isOn = moodFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    className={`p5r-chip ${isOn ? 'p5r-chip--on' : ''}`}
                    onClick={() => {
                      sfxEngine.playHover('p5r');
                      setMoodFilter(chip.id);
                    }}
                    aria-pressed={isOn}
                  >
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p5r-list-box" role="list">
            {visibleTracks.length === 0 ? (
              <div className="p5r-empty-box">
                <p>
                  {favoritesOnly
                    ? 'Belum ada lagu Persona 5 Royal yang ditandai favorit pada saringan ini.'
                    : 'Tidak ada lagu Persona 5 Royal yang cocok dengan pencarianmu.'}
                </p>
                <button
                  type="button"
                  className="p5r-cta-play"
                  onClick={() => {
                    sfxEngine.playHover('p5r');
                    setFavoritesOnly(false);
                    resetFilters();
                  }}
                >
                  <span>TAMPILKAN SEMUA LAGU</span>
                </button>
              </div>
            ) : (
              visibleTracks.map((track) => {
                const isActive = focusedTrack?.id === track.id;
                const isCurrentlyPlaying = playingTrackId === track.id;
                const fav = isFavorite(track.id);

                return (
                  <div
                    key={track.id}
                    role="listitem"
                    className={`p5r-row ${isActive ? 'p5r-row--active' : ''}`}
                    onMouseEnter={() => handleRowHover(track.id)}
                    onClick={() => handleSelectTrack(track.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectTrack(track.id);
                      }
                    }}
                    tabIndex={0}
                    aria-current={isActive ? 'true' : undefined}
                  >
                    <i className="p5r-row-cyan-tail" aria-hidden="true" />
                    <i className="p5r-row-red-bar" aria-hidden="true" />

                    <span className="p5r-tag-left">{track.trackCode}</span>

                    <div className="p5r-row-main">
                      <div className="p5r-row-title">{track.title}</div>
                      <div className="p5r-row-sub">
                        {isCurrentlyPlaying && isPlaying
                          ? `${track.vocalist} · SEDANG DIPUTAR DI KASET`
                          : isActive
                            ? `${track.vocalist} · ${track.composer} · PUTAR KASET`
                            : `${track.vocalist} · ${track.accentNote}`}
                      </div>
                    </div>

                    <div className="p5r-row-right">
                      <button
                        type="button"
                        className={`p5r-row-mini-btn ${fav ? 'p5r-row-mini-btn--fav' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          sfxEngine.playHover('p5r');
                          toggleFavorite(track.id);
                        }}
                        aria-label={fav ? `Hapus ${track.title} dari favorit` : `Tambah ${track.title} ke favorit`}
                        aria-pressed={fav}
                        title={fav ? 'Favorit' : 'Tandai Favorit'}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                          <path d="M12 2L4 12l8 10 8-10z" />
                        </svg>
                      </button>

                      <button
                        type="button"
                        className="p5r-row-mini-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          sfxEngine.playHover('p5r');
                          addToQueue(track.id);
                        }}
                        aria-label={`Tambah ${track.title} ke antrean`}
                        title="Tambah ke Antrean"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                          <path d="M12 5v14M5 12h14" />
                        </svg>
                      </button>

                      <div className="p5r-row-dur">
                        {isCurrentlyPlaying && isPlaying ? 'ON' : formatTime(track.durationSec)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </main>
      </div>

      {/* Giant Kinetic PLAYLIST Wordmark */}
      <div className="p5r-giant-word" aria-hidden="true">
        <span>P</span>
        <span className="g2">L</span>
        <span>A</span>
        <span className="g4">Y</span>
        <span>L</span>
        <span className="g6">I</span>
        <span>S</span>
        <span className="g2">T</span>
      </div>

      {/* Bottom Keyboard Shortcuts */}
      <footer className="p5r-hint" aria-hidden="true">
        <span>
          <kbd>Enter</kbd>Putar Kaset
        </span>
        <span>
          <kbd>▲ ▼</kbd>Pilih
        </span>
        <span>
          <kbd>F</kbd>Favorit
        </span>
        <span>
          <kbd>Q</kbd>Antrean
        </span>
        <span>
          <kbd>Esc</kbd>Tema
        </span>
      </footer>
    </div>
  );
}
