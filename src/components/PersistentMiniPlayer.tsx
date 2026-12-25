import { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/AudioEngine';
import { sfxEngine } from '../audio/SfxEngine';
import { formatTime, THEMES } from '../data/tracks';
import { useAppStore } from '../store/useAppStore';
import './shared-overlays.css';

export function PersistentMiniPlayer() {
  const {
    view,
    activeTheme,
    highlightedTheme,
    playingTrack,
    isPlaying,
    currentTime,
    duration,
    togglePlay,
    prevTrack,
    nextTrack,
    navigateWithTransition,
    reducedMotion,
  } = useAppStore();

  const barRefs = useRef<Array<HTMLElement | null>>([null, null, null, null]);

  // Direct 60fps real-FFT bar updates via DOM refs (ZERO React re-renders)
  useEffect(() => {
    if (view === 'player' || !playingTrack) return;
    return audioEngine.subscribeBeat((frame) => {
      const vals = [frame.sub, frame.bass, frame.punch, frame.mid];
      for (let i = 0; i < 4; i += 1) {
        const el = barRefs.current[i];
        if (!el) continue;
        const v = vals[i];
        if (reducedMotion) {
          el.style.transform = 'scaleY(0.55)';
          el.style.opacity = String(0.32 + v * 0.68);
        } else {
          el.style.transform = `scaleY(${Math.max(0.12, Math.min(1, 0.12 + v * 0.88))})`;
          el.style.opacity = '1';
        }
      }
    });
  }, [view, playingTrack, reducedMotion]);

  if (view === 'player' || !playingTrack) return null;

  const visualTheme = view === 'select' ? highlightedTheme : activeTheme;
  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;

  const openFullPlayer = () => {
    sfxEngine.playSelect(playingTrack.theme);
    navigateWithTransition('player', playingTrack.theme);
  };

  return (
    <aside
      className="so-mini"
      data-theme={visualTheme}
      data-persistent-mini="true"
      aria-label="Pemutar mini persisten"
    >
      <div className="so-mini-eq" aria-hidden="true">
        {[0, 1, 2, 3].map((idx) => (
          <i
            key={idx}
            ref={(el) => {
              barRefs.current[idx] = el;
            }}
          />
        ))}
      </div>

      <button
        type="button"
        className="so-mini-meta"
        onClick={openFullPlayer}
        title="Buka halaman player penuh"
      >
        <span className="so-mini-title">{playingTrack.title}</span>
        <span className="so-mini-sub tabular-nums">
          <span>{THEMES[playingTrack.theme].shortName}</span>
          <span>·</span>
          <span>
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
          <span>·</span>
          <span>{isPlaying ? 'Diputar' : 'Dijeda'}</span>
        </span>
      </button>

      <div className="so-mini-controls">
        <button
          type="button"
          className="so-mini-btn"
          onClick={() => {
            sfxEngine.playHover(visualTheme);
            prevTrack();
          }}
          aria-label="Lagu sebelumnya"
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
          </svg>
        </button>

        <button
          type="button"
          className="so-mini-btn so-mini-btn--play"
          onClick={() => {
            sfxEngine.playHover(visualTheme);
            togglePlay();
          }}
          aria-label={isPlaying ? 'Jeda lagu' : 'Putar lagu'}
        >
          {isPlaying ? (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        <button
          type="button"
          className="so-mini-btn"
          onClick={() => {
            sfxEngine.playHover(visualTheme);
            nextTrack();
          }}
          aria-label="Lagu berikutnya"
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z" />
          </svg>
        </button>

        <button
          type="button"
          className="so-mini-btn so-mini-btn--open"
          onClick={openFullPlayer}
          aria-label="Buka halaman player"
        >
          Player
        </button>
      </div>

      <div className="so-mini-progress" aria-hidden="true">
        <div
          className="so-mini-progress-fill"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
    </aside>
  );
}
