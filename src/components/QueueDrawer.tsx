import { useState } from 'react';
import { sfxEngine } from '../audio/SfxEngine';
import { getTrackById, THEMES } from '../data/tracks';
import { useAppStore } from '../store/useAppStore';
import './shared-overlays.css';

export function QueueDrawer() {
  const {
    queueOpen,
    setQueueOpen,
    view,
    activeTheme,
    highlightedTheme,
    playingTrack,
    isPlaying,
    queue,
    favorites,
    tracks,
    playTrack,
    addToQueue,
    removeFromQueue,
    reorderQueue,
    clearQueue,
    toggleFavorite,
  } = useAppStore();

  const [tab, setTab] = useState<'queue' | 'favorites'>('queue');

  if (!queueOpen) return null;

  const visualTheme = view === 'select' ? highlightedTheme : activeTheme;
  const close = () => {
    sfxEngine.playBack(visualTheme);
    setQueueOpen(false);
  };

  const favoriteTracks = favorites
    .map((id) => getTrackById(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <div
      className="so-backdrop so-backdrop--drawer"
      role="presentation"
      onClick={close}
    >
      <section
        className="so-panel so-panel--drawer"
        data-theme={visualTheme}
        role="dialog"
        aria-modal="true"
        aria-label="Antrean Putar dan Favorit"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="so-head">
          <h2 className="so-title">Antrean &amp; Favorit</h2>
          <button
            type="button"
            className="so-close"
            onClick={close}
            aria-label="Tutup panel antrean"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="so-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'queue'}
            className={`so-tab ${tab === 'queue' ? 'is-active' : ''}`}
            onClick={() => {
              sfxEngine.playHover(visualTheme);
              setTab('queue');
            }}
          >
            <span>Antrean</span>
            <span className="tabular-nums">({queue.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'favorites'}
            className={`so-tab ${tab === 'favorites' ? 'is-active' : ''}`}
            onClick={() => {
              sfxEngine.playHover(visualTheme);
              setTab('favorites');
            }}
          >
            <span>Favorit</span>
            <span className="tabular-nums">({favorites.length})</span>
          </button>
        </div>

        <div className="so-body">
          {playingTrack && (
            <div>
              <div className="so-section-label">Sedang Dimuat</div>
              <div className="so-row so-row--now" style={{ marginTop: 8 }}>
                <div className="so-row-info">
                  <span className="so-row-title">{playingTrack.title}</span>
                  <span className="so-row-meta">
                    {THEMES[playingTrack.theme].shortName} · {isPlaying ? 'Sedang diputar' : 'Dijeda'}
                  </span>
                </div>
                <button
                  type="button"
                  className="so-sm-btn"
                  onClick={() => {
                    sfxEngine.playSelect(playingTrack.theme);
                    playTrack(playingTrack.id, true);
                    setQueueOpen(false);
                  }}
                >
                  Player
                </button>
              </div>
            </div>
          )}

          {tab === 'queue' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="so-section-label">Berikutnya di Antrean</span>
                {queue.length > 0 && (
                  <button
                    type="button"
                    className="so-sm-btn"
                    onClick={() => {
                      sfxEngine.playBack(visualTheme);
                      clearQueue();
                    }}
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              {queue.length === 0 ? (
                <div className="so-card">
                  <div style={{ fontSize: 14, opacity: 0.86 }}>
                    Antrean masih kosong. Tambahkan lagu di bawah atau dari daftar lagu untuk diputar berurutan.
                  </div>
                  <div className="so-section-label" style={{ marginTop: 6 }}>
                    Tambah Cepat ({THEMES[visualTheme].shortName})
                  </div>
                  {tracks
                    .filter((t) => t.theme === visualTheme)
                    .map((t) => (
                      <div key={t.id} className="so-row">
                        <div className="so-row-info">
                          <span className="so-row-title">{t.title}</span>
                          <span className="so-row-meta">{t.moodLabel}</span>
                        </div>
                        <button
                          type="button"
                          className="so-sm-btn"
                          onClick={() => {
                            sfxEngine.playHover(visualTheme);
                            addToQueue(t.id);
                          }}
                          aria-label={`Tambah ${t.title} ke antrean`}
                        >
                          + Antrean
                        </button>
                      </div>
                    ))}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {queue.map((trackId, index) => {
                    const t = getTrackById(trackId);
                    if (!t) return null;
                    return (
                      <div key={`${trackId}-${index}`} className="so-row">
                        <button
                          type="button"
                          className="so-row-info"
                          onClick={() => {
                            sfxEngine.playSelect(t.theme);
                            removeFromQueue(trackId, index);
                            playTrack(t.id, true);
                            setQueueOpen(false);
                          }}
                        >
                          <span className="so-row-title">
                            {index + 1}. {t.title}
                          </span>
                          <span className="so-row-meta">
                            {THEMES[t.theme].shortName} · {t.vocalist}
                          </span>
                        </button>
                        <div className="so-row-actions">
                          <button
                            type="button"
                            className="so-sm-btn"
                            disabled={index === 0}
                            onClick={() => reorderQueue(index, index - 1)}
                            aria-label="Geser ke atas"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                              <path d="M12 19V5M6 11l6-6 6 6" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            className="so-sm-btn"
                            disabled={index === queue.length - 1}
                            onClick={() => reorderQueue(index, index + 1)}
                            aria-label="Geser ke bawah"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                              <path d="M12 5v14M6 13l6 6 6-6" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            className="so-sm-btn"
                            onClick={() => {
                              sfxEngine.playBack(visualTheme);
                              removeFromQueue(trackId, index);
                            }}
                            aria-label={`Hapus ${t.title} dari antrean`}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                              <path d="M6 6l12 12M18 6L6 18" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : favoriteTracks.length === 0 ? (
            <div className="so-card">
              <div style={{ fontSize: 14, opacity: 0.86 }}>
                Belum ada lagu favorit tersimpan. Tekan ikon Favorit atau tombol <strong>F</strong> untuk menyimpan lagu pilihan Anda secara lokal.
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {favoriteTracks.map((t) => (
                <div key={t.id} className="so-row">
                  <button
                    type="button"
                    className="so-row-info"
                    onClick={() => {
                      sfxEngine.playSelect(t.theme);
                      playTrack(t.id, true);
                      setQueueOpen(false);
                    }}
                  >
                    <span className="so-row-title">{t.title}</span>
                    <span className="so-row-meta">
                      {THEMES[t.theme].shortName} · {t.vocalist}
                    </span>
                  </button>
                  <div className="so-row-actions">
                    <button
                      type="button"
                      className="so-sm-btn"
                      onClick={() => {
                        sfxEngine.playHover(visualTheme);
                        addToQueue(t.id);
                      }}
                      aria-label={`Tambah ${t.title} ke antrean`}
                    >
                      +Q
                    </button>
                    <button
                      type="button"
                      className="so-sm-btn"
                      onClick={() => {
                        sfxEngine.playBack(visualTheme);
                        toggleFavorite(t.id);
                      }}
                      aria-label={`Hapus ${t.title} dari favorit`}
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
