import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { sfxEngine } from '../../audio/SfxEngine';
import {
  ASSETS,
  assetUrl,
  filterTracks,
  formatTime,
  getTrackAudioUrl,
  getTracksByTheme,
} from '../../data/tracks';
import { useAppStore } from '../../store/useAppStore';
import type { MoodFilter, Track } from '../../types';
import './p4r.css';

gsap.registerPlugin(useGSAP);

const P4R_MOODS: ReadonlyArray<{ id: MoodFilter; label: string }> = [
  { id: 'all', label: 'SEMUA' },
  { id: 'pertempuran', label: 'PERTEMPURAN' },
  { id: 'semangat', label: 'SEMANGAT' },
  { id: 'santai', label: 'SANTAI' },
];

const DUST_MOTES: ReadonlyArray<{
  left: string;
  top: string;
  size: number;
  dur: number;
  delay: number;
}> = [
  { left: '12%', top: '34%', size: 4, dur: 9.2, delay: -1.4 },
  { left: '22%', top: '48%', size: 3, dur: 11.4, delay: -4.2 },
  { left: '28%', top: '26%', size: 5, dur: 10.6, delay: -2.8 },
  { left: '36%', top: '40%', size: 3, dur: 8.8, delay: -6.1 },
  { left: '44%', top: '32%', size: 4, dur: 12.1, delay: -3.5 },
  { left: '52%', top: '24%', size: 5, dur: 9.8, delay: -7.2 },
  { left: '58%', top: '44%', size: 3, dur: 10.2, delay: -0.9 },
  { left: '64%', top: '30%', size: 4, dur: 11.8, delay: -5.4 },
  { left: '72%', top: '52%', size: 3, dur: 9.5, delay: -2.1 },
  { left: '18%', top: '62%', size: 4, dur: 12.6, delay: -8.0 },
  { left: '48%', top: '58%', size: 3, dur: 10.9, delay: -4.8 },
  { left: '68%', top: '20%', size: 4, dur: 9.4, delay: -6.7 },
];

// Module-level cache of real durations read from local MP3 metadata
const p4rDurationCache = new Map<string, number>();

function useP4RTrackDurations(tracks: readonly Track[]): Record<string, number> {
  const [durations, setDurations] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    tracks.forEach((t) => {
      const cached = p4rDurationCache.get(t.id);
      if (cached !== undefined) init[t.id] = cached;
    });
    return init;
  });

  useEffect(() => {
    let cancelled = false;
    const loaders: HTMLAudioElement[] = [];

    tracks.forEach((track) => {
      if (p4rDurationCache.has(track.id)) return;
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.src = getTrackAudioUrl(track);
      const onLoaded = () => {
        if (cancelled) return;
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          p4rDurationCache.set(track.id, probe.duration);
          setDurations((prev) =>
            prev[track.id] === probe.duration ? prev : { ...prev, [track.id]: probe.duration }
          );
        }
      };
      probe.addEventListener('loadedmetadata', onLoaded, { once: true });
      loaders.push(probe);
    });

    return () => {
      cancelled = true;
      loaders.forEach((el) => {
        el.src = '';
      });
    };
  }, [tracks]);

  return durations;
}

function FlowerIcon({ size = 15, petalFill = '#FEF63A', centerFill = '#CB022D' }: {
  size?: number;
  petalFill?: string;
  centerFill?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="6" r="4" fill={petalFill} />
      <circle cx="18" cy="10" r="4" fill={petalFill} />
      <circle cx="16" cy="17" r="4" fill={petalFill} />
      <circle cx="8" cy="17" r="4" fill={petalFill} />
      <circle cx="6" cy="10" r="4" fill={petalFill} />
      <circle cx="12" cy="12" r="3" fill={centerFill} />
    </svg>
  );
}

export function P4RLanding() {
  const {
    selectedTrackId,
    setSelectedTrackId,
    playingTrackId,
    isPlaying,
    duration: activeAudioDuration,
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
    setAboutOpen,
    setSettingsOpen,
    sfxMuted,
    toggleSfxMuted,
    reducedMotion,
    aboutOpen,
    settingsOpen,
    queueOpen,
  } = useAppStore();

  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [queueJustAddedId, setQueueJustAddedId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const p4Tracks = useMemo(() => getTracksByTheme('p4r'), []);
  const durations = useP4RTrackDurations(p4Tracks);

  const p4FavCount = useMemo(
    () => p4Tracks.filter((t) => favorites.includes(t.id)).length,
    [p4Tracks, favorites]
  );

  const visibleTracks = useMemo(
    () =>
      filterTracks('p4r', searchQuery, moodFilter, {
        favoritesOnly,
        favorites,
      }),
    [searchQuery, moodFilter, favoritesOnly, favorites]
  );

  // Ensure focused channel stays within visible P4R tracks
  const focusedTrack: Track = useMemo(() => {
    const inVisible = visibleTracks.find((t) => t.id === selectedTrackId);
    if (inVisible) return inVisible;
    if (visibleTracks.length > 0) return visibleTracks[0];
    return p4Tracks[0];
  }, [visibleTracks, selectedTrackId, p4Tracks]);

  useEffect(() => {
    if (visibleTracks.length > 0 && !visibleTracks.some((t) => t.id === selectedTrackId)) {
      setSelectedTrackId(visibleTracks[0].id);
    }
  }, [visibleTracks, selectedTrackId, setSelectedTrackId]);

  // Clear "+ Antrean" micro-confirmation badge cleanly
  useEffect(() => {
    if (!queueJustAddedId) return;
    const timer = window.setTimeout(() => setQueueJustAddedId(null), 1100);
    return () => window.clearTimeout(timer);
  }, [queueJustAddedId]);

  // GSAP spring stagger entrance (40ms stagger, GPU transform/opacity only)
  useGSAP(
    () => {
      if (reducedMotion) {
        gsap.fromTo(
          '.p4r-track-row',
          { opacity: 0 },
          { opacity: 1, duration: 0.16, ease: 'power1.out', clearProps: 'opacity' }
        );
        return;
      }

      gsap.fromTo(
        '.p4r-track-row',
        { opacity: 0, x: 26 },
        {
          opacity: 1,
          x: 0,
          duration: 0.28,
          stagger: 0.04,
          ease: 'back.out(1.25)',
          clearProps: 'transform,opacity',
        }
      );

      gsap.fromTo(
        '.p4r-guide-card',
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.26,
          delay: 0.16,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    },
    { scope: rootRef, dependencies: [moodFilter, favoritesOnly, reducedMotion] }
  );

  // Enter key launches the focused channel straight into P4RPlayer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (aboutOpen || settingsOpen || queueOpen) return;
      if (event.key !== 'Enter') return;
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return;

      event.preventDefault();
      sfxEngine.playSelect('p4r');
      playTrack(focusedTrack.id, true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aboutOpen, settingsOpen, queueOpen, focusedTrack.id, playTrack]);

  const handleChannelHover = (trackId: string, fromPointer = false) => {
    if (
      fromPointer &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      return;
    }
    if (trackId !== selectedTrackId) {
      setSelectedTrackId(trackId);
      sfxEngine.playHover('p4r');
    }
  };

  const handleLaunchChannel = (trackId: string) => {
    sfxEngine.playSelect('p4r');
    playTrack(trackId, true);
  };

  const handleBackToSelect = () => {
    sfxEngine.playBack('p4r');
    navigateWithTransition('select', 'p4r');
  };

  const formatTrackDuration = (track: Track): string => {
    if (playingTrackId === track.id && activeAudioDuration > 0) {
      return formatTime(activeAudioDuration);
    }
    const loaded = durations[track.id];
    if (loaded && loaded > 0) {
      return formatTime(loaded);
    }
    return '--:--';
  };

  const focusedIsFav = isFavorite(focusedTrack.id);

  return (
    <div
      ref={rootRef}
      className="p4r-landing"
      data-view="p4r-landing"
      aria-label="Persona 4 Revival — Daftar Saluran"
    >
      {/* Top Navigation & Utility Bar */}
      <header className="p4r-topbar">
        <button
          type="button"
          className="p4r-back-btn p4r-btn-press"
          onClick={handleBackToSelect}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M15.5 4.5 7 12l8.5 7.5V4.5Z" />
          </svg>
          <span>ESC · Ganti Tema Persona</span>
        </button>

        <nav className="p4r-top-tabs" aria-label="Navigasi saluran dan utilitas">
          <button
            type="button"
            className={`p4r-top-tab p4r-btn-press${!favoritesOnly ? ' p4r-top-tab--active' : ''}`}
            aria-pressed={!favoritesOnly}
            onClick={() => {
              sfxEngine.playHover('p4r');
              setFavoritesOnly(false);
            }}
          >
            Saluran ({p4Tracks.length})
          </button>

          <button
            type="button"
            className={`p4r-top-tab p4r-btn-press${favoritesOnly ? ' p4r-top-tab--active' : ''}`}
            aria-pressed={favoritesOnly}
            onClick={() => {
              sfxEngine.playHover('p4r');
              setFavoritesOnly((prev) => !prev);
            }}
          >
            <FlowerIcon
              size={15}
              petalFill={favoritesOnly ? '#0A0909' : '#FEF63A'}
              centerFill="#CB022D"
            />
            <span>Favorit ({p4FavCount})</span>
          </button>

          <button
            type="button"
            className="p4r-top-tab p4r-btn-press"
            onClick={() => {
              sfxEngine.playHover('p4r');
              setQueueOpen(true);
            }}
          >
            Antrean ({queue.length})
          </button>

          <button
            type="button"
            className={`p4r-top-tab p4r-btn-press${sfxMuted ? ' p4r-top-tab--muted' : ''}`}
            aria-pressed={!sfxMuted}
            aria-label={sfxMuted ? 'Aktifkan bunyi menu SFX' : 'Bisukan bunyi menu SFX'}
            onClick={() => {
              toggleSfxMuted();
              if (sfxMuted) {
                window.setTimeout(() => sfxEngine.playHover('p4r'), 20);
              }
            }}
          >
            {sfxMuted ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M11 5 6 9H2v6h4l5 4V5Z" fill="currentColor" stroke="none" />
                <path d="m22 9-6 6M16 9l6 6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M3 9v6h4l5 4V5L7 9H3Zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4Z" />
              </svg>
            )}
            <span>{sfxMuted ? 'SFX Bisu' : 'SFX'}</span>
          </button>

          <button
            type="button"
            className="p4r-top-tab p4r-top-tab--icon p4r-btn-press"
            aria-label="Pengaturan"
            title="Pengaturan"
            onClick={() => {
              sfxEngine.playHover('p4r');
              setSettingsOpen(true);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
              <circle cx="12" cy="12" r="3.2" />
              <path
                strokeLinecap="round"
                d="M12 2.5v2.4M12 19.1v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7"
              />
            </svg>
          </button>

          <button
            type="button"
            className="p4r-top-tab p4r-top-tab--icon p4r-btn-press"
            aria-label="Tentang proyek ini"
            title="Tentang & Kredit"
            onClick={() => {
              sfxEngine.playHover('p4r');
              setAboutOpen(true);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path strokeLinecap="round" d="M12 11v5" />
              <circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          </button>
        </nav>
      </header>

      {/* Left Warm Dark Classroom + Projected Real P4R Logo + Untouched Yu Narukami */}
      <div className="p4r-hero-stage">
        <div className="p4r-plate-wrap" aria-hidden="true">
          <div
            className="p4r-plate"
            style={{ backgroundImage: `url(${assetUrl(ASSETS.plates.p4ClassroomProjector)})` }}
          />
          <div className="p4r-plate-fade" />
          <div className="p4r-proj-beam" />
        </div>

        <img
          className="p4r-proj-logo"
          src={assetUrl(ASSETS.logos.p4rClean)}
          alt="Persona 4 Revival"
        />

        {/* Drifting Dust Motes inside Warm Projector Beam */}
        {!reducedMotion && (
          <div className="p4r-dust-layer" aria-hidden="true">
            {DUST_MOTES.map((mote, idx) => (
              <span
                key={idx}
                className="p4r-dust-mote"
                style={{
                  left: mote.left,
                  top: mote.top,
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  animationDuration: `${mote.dur}s`,
                  animationDelay: `${mote.delay}s`,
                }}
              />
            ))}
          </div>
        )}

        {/* Subtle 24fps Film Grain */}
        <div
          className="p4r-grain"
          style={{ backgroundImage: `url(${assetUrl(ASSETS.grain)})` }}
          aria-hidden="true"
        />

        <div
          className={`p4r-press-glow${playingTrackId ? ' p4r-press-glow--lifted' : ''}`}
          aria-hidden="true"
        >
          MIDNIGHT CHANNEL · PILIH SALURAN
        </div>

        {/* Untouched Yu Narukami */}
        <img
          className="p4r-yu"
          src={assetUrl(ASSETS.protag.p4Yu)}
          alt="Yu Narukami — Persona 4 Revival"
        />
      </div>

      {/* Rotating 5-Petal Persona 4 Flowers (transform-only) */}
      <svg
        className="p4r-flower p4r-flower--white"
        viewBox="0 0 120 120"
        aria-hidden="true"
      >
        <g fill="#ffffff" stroke="#33EE10" strokeWidth="2" transform="translate(60,60)">
          <ellipse rx="14" ry="30" transform="rotate(0) translate(0,-24)" />
          <ellipse rx="14" ry="30" transform="rotate(72) translate(0,-24)" />
          <ellipse rx="14" ry="30" transform="rotate(144) translate(0,-24)" />
          <ellipse rx="14" ry="30" transform="rotate(216) translate(0,-24)" />
          <ellipse rx="14" ry="30" transform="rotate(288) translate(0,-24)" />
        </g>
        <circle cx="60" cy="60" r="10" fill="#FEF63A" />
      </svg>

      <svg
        className="p4r-flower p4r-flower--amber"
        viewBox="0 0 120 120"
        aria-hidden="true"
      >
        <g fill="#F4AF0A" transform="translate(60,60)">
          <ellipse rx="15" ry="32" transform="rotate(0) translate(0,-24)" />
          <ellipse rx="15" ry="32" transform="rotate(72) translate(0,-24)" />
          <ellipse rx="15" ry="32" transform="rotate(144) translate(0,-24)" />
          <ellipse rx="15" ry="32" transform="rotate(216) translate(0,-24)" />
          <ellipse rx="15" ry="32" transform="rotate(288) translate(0,-24)" />
        </g>
        <circle cx="60" cy="60" r="11" fill="#0A0909" />
      </svg>

      {/* Right Pop-Yellow Zone (contains clipped yellow panel + main Channel List) */}
      <div className="p4r-yellow-zone">
        <div className="p4r-pop-panel" aria-hidden="true">
          <div className="p4r-sky-wedge" />
          <div className="p4r-squares" />
          <div className="p4r-rainbow-col" />
        </div>

        {/* Main Content inside Yellow Panel */}
        <main className="p4r-panel-inner">
        <h1 className="p4r-heading">Channel List</h1>
        <div className="p4r-sub-h">Persona 4 Revival · Inaba Broadcast</div>

        {/* Search + Mood Chips */}
        <div className="p4r-filter-row" role="search" aria-label="Saring saluran Persona 4 Revival">
          <label className="p4r-search-wrap">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#3F1F23"
              strokeWidth="2.5"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              className="p4r-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari lagu Persona 4..."
              aria-label="Cari lagu Persona 4"
            />
            {searchQuery && (
              <button
                type="button"
                className="p4r-search-clear"
                aria-label="Hapus kata kunci pencarian"
                onClick={() => setSearchQuery('')}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </label>

          <div className="p4r-chips" role="group" aria-label="Filter suasana">
            {P4R_MOODS.map((chip) => {
              const active = moodFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  className={`p4r-chip p4r-btn-press${active ? ' p4r-chip--active' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    sfxEngine.playHover('p4r');
                    setMoodFilter(chip.id);
                  }}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Channel Rows */}
        <div className="p4r-tracks" role="list" aria-label="Daftar saluran lagu Persona 4 Revival">
          {visibleTracks.length === 0 ? (
            <div className="p4r-empty-card" role="status">
              <div>
                <strong>Tidak ada saluran ditemukan</strong>
                <div>Ubah kata pencarian, suasana, atau nonaktifkan saringan Favorit.</div>
              </div>
              <button
                type="button"
                className="p4r-tv-cta p4r-btn-press"
                onClick={() => {
                  sfxEngine.playHover('p4r');
                  resetFilters();
                  setFavoritesOnly(false);
                }}
              >
                Reset Saringan
              </button>
            </div>
          ) : (
            visibleTracks.map((track) => {
              const isSelected = track.id === focusedTrack.id;
              const isNowPlaying = track.id === playingTrackId && isPlaying;
              const fav = isFavorite(track.id);

              return (
                <button
                  key={track.id}
                  type="button"
                  role="listitem"
                  className={`p4r-track-row${isSelected ? ' p4r-track-row--active' : ''}`}
                  aria-current={isSelected ? 'true' : undefined}
                  onMouseEnter={() => handleChannelHover(track.id, true)}
                  onFocus={() => handleChannelHover(track.id, false)}
                  onClick={() => handleLaunchChannel(track.id)}
                >
                  <span className="p4r-track-ch">{track.channelCode}</span>

                  <span className="p4r-track-meta">
                    <span className="p4r-track-title">{track.title}</span>
                    <span className="p4r-track-artist">
                      <span>
                        {track.vocalist} · {track.composer}
                      </span>
                      {fav && (
                        <span className="p4r-track-fav-tag">
                          <FlowerIcon
                            size={12}
                            petalFill={isSelected ? '#FEF63A' : '#CB022D'}
                            centerFill={isSelected ? '#CB022D' : '#FEF63A'}
                          />
                          Favorit
                        </span>
                      )}
                    </span>
                  </span>

                  <span className="p4r-track-right">
                    <span className="p4r-track-dur">{formatTrackDuration(track)}</span>
                    {isNowPlaying && <span className="p4r-track-live-pill">ON AIR</span>}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Warm Broadcast Guide Card */}
        <section className="p4r-guide-card" aria-label="Panduan saluran aktif">
          <div className="p4r-guide-copy">
            <strong className="p4r-guide-meta">
              {focusedTrack.channelCode} · {focusedTrack.moodLabel.toUpperCase()} · {focusedTrack.audioPath}
            </strong>
            <p className="p4r-guide-desc">{focusedTrack.context}</p>
          </div>

          <div className="p4r-guide-card-actions">
            <div className="p4r-guide-mini-row">
              <button
                type="button"
                className={`p4r-guide-mini-btn p4r-btn-press${focusedIsFav ? ' p4r-guide-mini-btn--active' : ''}`}
                aria-pressed={focusedIsFav}
                onClick={() => {
                  sfxEngine.playHover('p4r');
                  toggleFavorite(focusedTrack.id);
                }}
              >
                <FlowerIcon
                  size={13}
                  petalFill={focusedIsFav ? '#0A0909' : '#FEF63A'}
                  centerFill="#CB022D"
                />
                <span>{focusedIsFav ? 'Difavoritkan' : 'Favorit'}</span>
              </button>

              <button
                type="button"
                className="p4r-guide-mini-btn p4r-btn-press"
                onClick={() => {
                  sfxEngine.playHover('p4r');
                  addToQueue(focusedTrack.id);
                  setQueueJustAddedId(focusedTrack.id);
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
                <span>{queueJustAddedId === focusedTrack.id ? 'Ditambahkan' : 'Antrean'}</span>
              </button>
            </div>

            <button
              type="button"
              className="p4r-tv-cta p4r-btn-press"
              onClick={() => handleLaunchChannel(focusedTrack.id)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M6 4.5 19.5 12 6 19.5V4.5Z" />
              </svg>
              <span>NYALAKAN TV</span>
            </button>
          </div>
        </section>
      </main>
      </div>

      {/* Bottom Frosted Pill HUD */}
      <footer className="p4r-hud-bot" aria-hidden="true">
        <div className="p4r-hud-pill">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#FEF63A" aria-hidden="true">
            <path d="M12 2 14.8 9.2 22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Z" />
          </svg>
          <span>Pencet Enter untuk menonton siaran di TV</span>
        </div>
        <div className="p4r-hud-keys">
          <span>
            <kbd>Enter</kbd>Putar TV
          </span>
          <span>
            <kbd>▲▼</kbd>Ganti saluran
          </span>
          <span>
            <kbd>F</kbd>Favorit
          </span>
          <span>
            <kbd>Esc</kbd>Tema
          </span>
        </div>
      </footer>
    </div>
  );
}

export default P4RLanding;
