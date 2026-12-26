import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { sfxEngine } from '../../audio/SfxEngine';
import {
  ASSETS,
  MOOD_OPTIONS,
  assetUrl,
  filterTracks,
  formatTime,
  getTrackAudioUrl,
  getTracksByTheme,
} from '../../data/tracks';
import { useAppStore } from '../../store/useAppStore';
import type { MoodFilter, Track } from '../../types';
import './p3r.css';

gsap.registerPlugin(useGSAP);

/**
 * Reads actual durations from local offline MP3 metadata without fabricating values.
 */
function useRealTrackDurations(tracks: readonly Track[]): Record<string, number> {
  const [durations, setDurations] = useState<Record<string, number>>({});

  useEffect(() => {
    const cleanups: Array<() => void> = [];

    for (const track of tracks) {
      const audio = new Audio();
      audio.preload = 'metadata';
      const onLoaded = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDurations((prev) =>
            prev[track.id] === audio.duration ? prev : { ...prev, [track.id]: audio.duration }
          );
        }
      };
      audio.addEventListener('loadedmetadata', onLoaded);
      audio.src = getTrackAudioUrl(track);
      cleanups.push(() => {
        audio.removeEventListener('loadedmetadata', onLoaded);
        audio.src = '';
      });
    }

    return () => {
      for (const fn of cleanups) fn();
    };
  }, [tracks]);

  return durations;
}

export function P3RLanding() {
  const {
    navigateWithTransition,
    selectedTrackId,
    setSelectedTrackId,
    playingTrackId,
    isPlaying,
    duration,
    playTrack,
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
    sfxMuted,
    toggleSfxMuted,
    reducedMotion,
    aboutOpen,
    settingsOpen,
    queueOpen,
    setAboutOpen,
    setSettingsOpen,
    setQueueOpen,
  } = useAppStore();

  const containerRef = useRef<HTMLElement | null>(null);
  const plateRef = useRef<HTMLDivElement | null>(null);
  const makotoRef = useRef<HTMLImageElement | null>(null);
  const lastHoveredIdRef = useRef<string | null>(null);

  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const p3rTracks = useMemo(() => getTracksByTheme('p3r'), []);
  const durations = useRealTrackDurations(p3rTracks);

  const p3rFavCount = useMemo(
    () => p3rTracks.filter((t) => favorites.includes(t.id)).length,
    [p3rTracks, favorites]
  );

  const visibleTracks = useMemo(
    () =>
      filterTracks('p3r', searchQuery, moodFilter, {
        favoritesOnly,
        favorites,
      }),
    [searchQuery, moodFilter, favoritesOnly, favorites]
  );

  // Ensure focused track always points to a valid P3R track
  const focusedTrack: Track = useMemo(() => {
    const inVisible = visibleTracks.find((t) => t.id === selectedTrackId);
    if (inVisible) return inVisible;
    if (visibleTracks.length > 0) return visibleTracks[0];
    return p3rTracks.find((t) => t.id === selectedTrackId) ?? p3rTracks[0];
  }, [visibleTracks, selectedTrackId, p3rTracks]);

  const focusedIndex = visibleTracks.findIndex((t) => t.id === focusedTrack.id);

  // GSAP entrance stagger (40ms) + smooth desktop mouse parallax
  useGSAP(
    () => {
      if (reducedMotion) {
        gsap.from('.p3r-track-row, .p3r-note-card', {
          opacity: 0,
          duration: 0.16,
          ease: 'power2.out',
          clearProps: 'opacity',
        });
        return;
      }

      gsap.from('.p3r-note-card', {
        x: -28,
        opacity: 0,
        duration: 0.34,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.p3r-makoto', {
        y: 26,
        opacity: 0,
        duration: 0.42,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.p3r-track-row', {
        x: 68,
        opacity: 0,
        duration: 0.32,
        stagger: 0.04,
        ease: 'back.out(1.2)',
        clearProps: 'transform,opacity',
      });

      // Desktop-only multi-layer parallax via GSAP quickTo
      if (typeof window === 'undefined') return;
      const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (!canHover || !plateRef.current || !makotoRef.current) return;

      const plateX = gsap.quickTo(plateRef.current, 'x', { duration: 0.45, ease: 'power3.out' });
      const plateY = gsap.quickTo(plateRef.current, 'y', { duration: 0.45, ease: 'power3.out' });
      const makX = gsap.quickTo(makotoRef.current, 'x', { duration: 0.4, ease: 'power3.out' });
      const makY = gsap.quickTo(makotoRef.current, 'y', { duration: 0.4, ease: 'power3.out' });

      const onMove = (e: PointerEvent) => {
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        plateX(-nx * 14);
        plateY(-ny * 10);
        makX(nx * 18);
        makY(ny * 8);
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      return () => {
        window.removeEventListener('pointermove', onMove);
      };
    },
    { scope: containerRef, dependencies: [reducedMotion] }
  );

  // Enter key launches focused track on Landing (only when no modal or interactive button has focus)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (aboutOpen || settingsOpen || queueOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.closest('button, a, [role="slider"]'))
      ) {
        return;
      }
      if (e.key === 'Enter' && focusedTrack) {
        e.preventDefault();
        sfxEngine.playSelect('p3r');
        playTrack(focusedTrack.id, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedTrack, playTrack, aboutOpen, settingsOpen, queueOpen]);

  const handleTrackHover = (track: Track) => {
    if (lastHoveredIdRef.current !== track.id) {
      lastHoveredIdRef.current = track.id;
      setSelectedTrackId(track.id);
      sfxEngine.playHover('p3r');
    }
  };

  const handleTrackActivate = (track: Track) => {
    sfxEngine.playSelect('p3r');
    playTrack(track.id, true);
  };

  const handleMoodClick = (id: MoodFilter) => {
    sfxEngine.playSelect('p3r');
    setMoodFilter(id);
  };

  const getDisplayDuration = (track: Track): string => {
    if (playingTrackId === track.id && duration > 0) return formatTime(duration);
    const metaDur = durations[track.id];
    if (metaDur && metaDur > 0) return formatTime(metaDur);
    return formatTime(track.durationSec);
  };

  const hasMiniPlayer = Boolean(playingTrackId);

  return (
    <section
      ref={containerRef}
      className="p3r-root p3r-landing"
      data-theme="p3r"
      aria-label="Daftar Lagu Persona 3 Reload"
    >
      {/* Classroom Plate + Reload Blue Grade */}
      <div
        ref={plateRef}
        className="p3r-plate"
        style={{ backgroundImage: `url(${assetUrl(ASSETS.plates.p3Classroom)})` }}
        aria-hidden="true"
      />
      <div className="p3r-grade" aria-hidden="true" />

      {/* Upright Soejima Makoto Yuki (Desktop) */}
      <div className="p3r-makoto-aura" aria-hidden="true" />
      <img
        ref={makotoRef}
        className="p3r-makoto"
        src={assetUrl(ASSETS.protag.p3Makoto)}
        alt="Makoto Yuki — Persona 3 Reload"
      />

      {/* Far-Left Vertical Giant RELOAD Strip */}
      <div className="p3r-vert" aria-hidden="true">
        <b className="p3r-vert-text">RELOAD</b>
      </div>

      {/* Floating Glass Shards & Bubbles */}
      <i className="p3r-bubble p3r-float" style={{ left: '114px', top: '520px', width: '24px', height: '24px' }} aria-hidden="true" />
      <i className="p3r-bubble p3r-float-alt" style={{ left: '624px', top: '492px', width: '18px', height: '18px' }} aria-hidden="true" />
      <i className="p3r-bubble p3r-float" style={{ left: '652px', top: '712px', width: '14px', height: '14px' }} aria-hidden="true" />
      <i className="p3r-shard p3r-float-alt" style={{ left: '49%', top: '44%', width: '28px', height: '20px' }} aria-hidden="true" />
      <i className="p3r-shard is-cyan p3r-float" style={{ right: '6%', top: '38%', width: '22px', height: '26px' }} aria-hidden="true" />
      <i className="p3r-shard p3r-float-alt" style={{ left: '56%', bottom: '15%', width: '18px', height: '16px' }} aria-hidden="true" />

      {/* Top Navigation HUD */}
      <header className="p3r-topbar">
        <button
          type="button"
          className="p3r-skew-btn"
          onClick={() => {
            sfxEngine.playBack('p3r');
            navigateWithTransition('select', 'p3r');
          }}
        >
          <span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M15.5 5l-7 7 7 7V5z" />
            </svg>
            ESC · Ganti Tema Persona
          </span>
        </button>

        <div className="p3r-top-right">
          <div className="p3r-hud-btns">
            <button
              type="button"
              className={`p3r-skew-btn ${!favoritesOnly ? 'is-active' : ''}`}
              aria-pressed={!favoritesOnly}
              onClick={() => {
                sfxEngine.playSelect('p3r');
                setFavoritesOnly(false);
              }}
            >
              <span>Daftar Lagu ({p3rTracks.length})</span>
            </button>

            <button
              type="button"
              className={`p3r-skew-btn ${favoritesOnly ? 'is-active' : ''}`}
              aria-pressed={favoritesOnly}
              onClick={() => {
                sfxEngine.playSelect('p3r');
                setFavoritesOnly((prev) => !prev);
              }}
            >
              <span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2l-5-4.9 6.9-1z" />
                </svg>
                Favorit ({p3rFavCount})
              </span>
            </button>

            <button
              type="button"
              className="p3r-skew-btn"
              onClick={() => {
                sfxEngine.playSelect('p3r');
                setQueueOpen(true);
              }}
            >
              <span>Antrean ({queue.length})</span>
            </button>

            <button
              type="button"
              className={`p3r-skew-btn ${sfxMuted ? 'is-muted' : ''}`}
              aria-label={sfxMuted ? 'Aktifkan SFX' : 'Bisukan SFX'}
              aria-pressed={!sfxMuted}
              onClick={() => {
                toggleSfxMuted();
              }}
            >
              <span>
                {sfxMuted ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M22 9l-6 6M16 9l6 6" />
                  </svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />
                  </svg>
                )}
                {sfxMuted ? 'SFX Off' : 'SFX'}
              </span>
            </button>

            <button
              type="button"
              className="p3r-skew-btn is-icon"
              aria-label="Pengaturan"
              onClick={() => {
                sfxEngine.playSelect('p3r');
                setSettingsOpen(true);
              }}
            >
              <span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </span>
            </button>

            <button
              type="button"
              className="p3r-skew-btn is-icon"
              aria-label="Tentang dan Kredit"
              onClick={() => {
                sfxEngine.playSelect('p3r');
                setAboutOpen(true);
              }}
            >
              <span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4M12 8h.01" />
                </svg>
              </span>
            </button>
          </div>

          <img
            className="p3r-logo"
            src={assetUrl(ASSETS.logos.p3rOnDark)}
            alt="Persona 3 Reload"
          />
        </div>
      </header>

      {/* Mobile Hero Banner (390px / tablet) */}
      <div className="p3r-mobile-hero">
        <div className="p3r-mobile-hero-left">
          <img
            className="p3r-mobile-logo"
            src={assetUrl(ASSETS.logos.p3rOnDark)}
            alt="Persona 3 Reload"
          />
          <span className="p3r-mobile-hero-sub">MP3 Makoto · {p3rTracks.length} Lagu</span>
        </div>
        <img
          className="p3r-mobile-makoto"
          src={assetUrl(ASSETS.protag.p3Makoto)}
          alt="Makoto Yuki"
        />
      </div>

      {/* White Wallet-Style Focused Track Card */}
      <aside className="p3r-note-card" aria-live="polite">
        <div className="p3r-note-kicker">
          <span>
            {focusedTrack.trackCode} / 0{p3rTracks.length} · PERSONA 3 RELOAD
          </span>
          <span className="p3r-note-tag">
            <span>{focusedTrack.moodLabel}</span>
          </span>
        </div>
        <h2 className="p3r-note-title">{focusedTrack.title}</h2>
        <div className="p3r-note-artist">{focusedTrack.artist}</div>
        <p className="p3r-note-desc">{focusedTrack.context}</p>
        <div className="p3r-note-foot">
          <span className="p3r-note-src" title={focusedTrack.audioPath}>
            Sumber lokal: {focusedTrack.audioPath}
          </span>
          <div className="p3r-note-actions">
            <button
              type="button"
              className={`p3r-note-action ${isFavorite(focusedTrack.id) ? 'is-fav' : ''}`}
              aria-label={isFavorite(focusedTrack.id) ? 'Hapus dari Favorit' : 'Tambah ke Favorit'}
              aria-pressed={isFavorite(focusedTrack.id)}
              onClick={() => {
                sfxEngine.playSelect('p3r');
                toggleFavorite(focusedTrack.id);
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2l-5-4.9 6.9-1z" />
              </svg>
              Favorit
            </button>
            <button
              type="button"
              className="p3r-note-action"
              aria-label="Tambah ke Antrean"
              onClick={() => {
                sfxEngine.playSelect('p3r');
                addToQueue(focusedTrack.id);
              }}
            >
              + Antrean
            </button>
          </div>
        </div>
      </aside>

      {/* Search + Mood Filter Bar */}
      <section className="p3r-controls" aria-label="Pencarian dan saringan suasana">
        <label className="p3r-search">
          <span className="p3r-search-inner">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari lagu P3 Reload..."
              aria-label="Cari lagu Persona 3 Reload"
            />
            {searchQuery && (
              <button
                type="button"
                className="p3r-search-clear"
                aria-label="Hapus pencarian"
                onClick={() => setSearchQuery('')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </span>
        </label>

        <div className="p3r-moods" role="group" aria-label="Filter suasana lagu">
          {MOOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`p3r-mood ${moodFilter === opt.id ? 'is-on' : ''}`}
              aria-pressed={moodFilter === opt.id}
              onMouseEnter={() => sfxEngine.playHover('p3r')}
              onClick={() => handleMoodClick(opt.id)}
            >
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Slanted Stacked Track Menu */}
      <nav className="p3r-menu-wrap" aria-label="Daftar lagu Persona 3 Reload">
        {visibleTracks.length === 0 ? (
          <div className="p3r-empty-box">
            <div>
              <div className="p3r-empty-title">
                {favoritesOnly ? 'Belum ada lagu favorit P3R' : 'Tidak ada lagu yang cocok'}
              </div>
              <p className="p3r-empty-sub">
                {favoritesOnly
                  ? 'Tandai bintang Favorit pada lagu P3 Reload yang kamu sukai.'
                  : 'Coba kata kunci lain atau pilih suasana Semua.'}
              </p>
              <button
                type="button"
                className="p3r-skew-btn is-active"
                onClick={() => {
                  sfxEngine.playSelect('p3r');
                  setFavoritesOnly(false);
                  resetFilters();
                }}
              >
                <span>Tampilkan Semua Lagu</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p3r-track-list">
            {visibleTracks.map((track, idx) => {
              const isSelected = track.id === focusedTrack.id;
              const isNowPlaying = playingTrackId === track.id && isPlaying;
              const dist = Math.min(3, Math.abs(idx - Math.max(0, focusedIndex)));
              const distClass = isSelected ? 'is-active' : `is-dist-${Math.max(1, dist)}`;

              return (
                <button
                  key={track.id}
                  type="button"
                  className={`p3r-track-row ${distClass}`}
                  aria-current={isSelected ? 'true' : undefined}
                  onMouseEnter={() => handleTrackHover(track)}
                  onFocus={() => handleTrackHover(track)}
                  onClick={() => handleTrackActivate(track)}
                >
                  <i className="p3r-slab-pink" aria-hidden="true" />
                  <i className="p3r-slab-white" aria-hidden="true" />
                  <span className="p3r-play-chip">
                    {isNowPlaying ? (
                      <>
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <rect x="5" y="4" width="5" height="16" />
                          <rect x="14" y="4" width="5" height="16" />
                        </svg>
                        BUKA MP3
                      </>
                    ) : (
                      <>
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M6 4l14 8-14 8V4z" />
                        </svg>
                        PUTAR MP3
                      </>
                    )}
                  </span>
                  <span className="p3r-idx">0{track.trackNumber}</span>
                  <span className="p3r-ttl">{track.title}</span>
                  <span className="p3r-dur">{getDisplayDuration(track)}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* Bottom Command HUD */}
      <footer className={`p3r-cmd-hud ${hasMiniPlayer ? 'has-mini' : ''}`} aria-hidden="true">
        <div className="p3r-cmd-line">
          <span>Putar di MP3 Makoto</span>
          <i />
        </div>
        <div className="p3r-cmd-keys">
          <span>
            <kbd>Enter</kbd>Putar
          </span>
          <span>
            <kbd>▲ ▼</kbd>Pilih lagu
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
        </div>
      </footer>
    </section>
  );
}

export default P3RLanding;
