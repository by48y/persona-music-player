import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { audioEngine } from '../../audio/AudioEngine';
import { sfxEngine } from '../../audio/SfxEngine';
import {
  ASSETS,
  assetUrl,
  formatTime,
  getTrackAudioUrl,
  getTracksByTheme,
} from '../../data/tracks';
import { useAppStore } from '../../store/useAppStore';
import type { BeatFrame, Track } from '../../types';
import './p3r.css';

gsap.registerPlugin(useGSAP);

// 27 radial battle-ring frequency bar angles (matching approved 05-player-p3r-mp3 mockup)
const RADIAL_BAR_ANGLES: readonly number[] = [
  0, 11, 22, 33, 44, 55, 67, 79, 90, 102, 114, 126, 138, 150,
  210, 222, 234, 246, 258, 270, 281, 293, 305, 316, 327, 338, 349,
];

const OLED_BAR_INDICES = [1, 3, 5, 7, 10, 13, 16, 19, 23, 27] as const;

const ARENA_BUBBLES = [
  { id: 'b1', left: 551, top: 240, size: 28, speed: 0.42 },
  { id: 'b2', left: 617, top: 612, size: 18, speed: 0.55 },
  { id: 'b3', left: 102, top: 270, size: 22, speed: 0.36 },
  { id: 'b4', left: 273, top: 736, size: 32, speed: 0.3 },
  { id: 'b5', left: 519, top: 674, size: 14, speed: 0.62 },
] as const;

function useP3RDurations(tracks: readonly Track[]): Record<string, number> {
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

export function P3RPlayer() {
  const {
    navigateWithTransition,
    activeTrack,
    playingTrackId,
    isPlaying,
    audioError,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    playTrack,
    togglePlay,
    seek,
    setVolume,
    toggleMute,
    nextTrack,
    prevTrack,
    toggleShuffle,
    cycleRepeat,
    isFavorite,
    toggleFavorite,
    queue,
    setQueueOpen,
    sfxMuted,
    toggleSfxMuted,
    reducedMotion,
    setAboutOpen,
    setSettingsOpen,
  } = useAppStore();

  const containerRef = useRef<HTMLElement | null>(null);
  const mp3UnitRef = useRef<HTMLDivElement | null>(null);
  const progTrackRef = useRef<HTMLDivElement | null>(null);
  const volTrackRef = useRef<HTMLDivElement | null>(null);

  // Direct DOM refs for 60fps Web Audio Beat Visualization (ZERO React re-renders!)
  const ringOuterRef = useRef<SVGCircleElement | null>(null);
  const ringMidRef = useRef<SVGCircleElement | null>(null);
  const ringInnerRef = useRef<SVGCircleElement | null>(null);
  const radialBarRefs = useRef<Array<SVGRectElement | null>>([]);
  const oledBarRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const bubbleRefs = useRef<Array<HTMLElement | null>>([]);
  const bubbleOffsetsRef = useRef<number[]>(ARENA_BUBBLES.map(() => 0));
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const p3rTracks = useMemo(() => getTracksByTheme('p3r'), []);
  const durations = useP3RDurations(p3rTracks);

  const progressRatio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const effectiveVolume = muted ? 0 : volume;
  const remaining = Math.max(0, duration - currentTime);
  const fav = isFavorite(activeTrack.id);

  // GSAP Pendulum sway of hanging Orpheus M-01 MP3 Player (paused in reducedMotion)
  useGSAP(
    () => {
      if (!mp3UnitRef.current) return;
      if (reducedMotion) {
        gsap.set(mp3UnitRef.current, { rotation: -6, transformOrigin: '50% 0%' });
        return;
      }

      gsap.fromTo(
        mp3UnitRef.current,
        { rotation: -7.5, transformOrigin: '50% 0%' },
        {
          rotation: -4.5,
          duration: 2.4,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        }
      );
    },
    { scope: containerRef, dependencies: [reducedMotion], revertOnUpdate: true }
  );

  // 60fps real Web Audio FFT beat subscription -> direct GPU transform & opacity writes
  useEffect(() => {
    const applyBeatFrame = (frame: BeatFrame) => {
      const reduced = reducedMotionRef.current;
      const { sub, bass, punch, onset, bars } = frame;

      // 1. 3 Concentric Water Ripples
      if (ringOuterRef.current) {
        ringOuterRef.current.style.transform = reduced
          ? 'scale(1)'
          : `scale(${(1 + sub * 0.13).toFixed(4)})`;
        ringOuterRef.current.style.strokeOpacity = (0.24 + sub * 0.56).toFixed(3);
      }
      if (ringMidRef.current) {
        ringMidRef.current.style.transform = reduced
          ? 'scale(1)'
          : `scale(${(1 + bass * 0.16).toFixed(4)})`;
        ringMidRef.current.style.strokeOpacity = (0.4 + bass * 0.54).toFixed(3);
      }
      if (ringInnerRef.current) {
        ringInnerRef.current.style.transform = reduced
          ? 'scale(1)'
          : `scale(${(1 + punch * 0.12).toFixed(4)})`;
        ringInnerRef.current.style.strokeOpacity = (0.62 + punch * 0.36).toFixed(3);
      }

      // 2. 27 Radial Battle-Ring Frequency Bars
      const barCount = RADIAL_BAR_ANGLES.length;
      for (let i = 0; i < barCount; i++) {
        const el = radialBarRefs.current[i];
        if (!el) continue;
        // Symmetrically map lower frequency bins so bass/mid energies animate full circle vividly
        const binIdx = Math.min(bars.length - 1, Math.floor(((i % 14) / 14) * 20));
        const raw = bars[binIdx] ?? 0;
        const boosted = Math.min(1, raw * 0.78 + bass * 0.35);
        if (reduced) {
          el.style.transform = 'scaleY(0.5)';
          el.style.opacity = (0.2 + boosted * 0.78).toFixed(3);
        } else {
          el.style.transform = `scaleY(${(0.14 + boosted * 1.38).toFixed(3)})`;
          el.style.opacity = (0.28 + boosted * 0.72).toFixed(3);
        }
      }

      // 3. 10-Bar Live Mini-EQ inside MP3 OLED Screen
      for (let i = 0; i < OLED_BAR_INDICES.length; i++) {
        const el = oledBarRefs.current[i];
        if (!el) continue;
        const bin = OLED_BAR_INDICES[i];
        const raw = bars[bin] ?? 0;
        const val = Math.min(1, raw * 0.85 + bass * 0.28);
        if (reduced) {
          el.style.transform = 'scaleY(0.55)';
          el.style.opacity = (0.22 + val * 0.78).toFixed(3);
        } else {
          el.style.transform = `scaleY(${(0.08 + val * 0.92).toFixed(3)})`;
          el.style.opacity = (0.45 + val * 0.55).toFixed(3);
        }
      }

      // 4. Rising Air Bubbles boosted on bass onset
      for (let i = 0; i < ARENA_BUBBLES.length; i++) {
        const el = bubbleRefs.current[i];
        if (!el) continue;
        if (reduced) {
          el.style.transform = 'translate3d(0, 0, 0) scale(1)';
          continue;
        }
        const cfg = ARENA_BUBBLES[i];
        const boost = frame.isPlaying ? cfg.speed + bass * 1.4 + (onset ? 4.5 : 0) : cfg.speed * 0.25;
        let y = bubbleOffsetsRef.current[i] - boost;
        if (y < -150) y = 40;
        bubbleOffsetsRef.current[i] = y;
        const scale = 1 + (onset ? 0.18 : bass * 0.1);
        el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      }
    };

    const unsub = audioEngine.subscribeBeat(applyBeatFrame);
    applyBeatFrame(audioEngine.getLatestBeat());
    return unsub;
  }, []);

  // Scrubber pointer seek
  const seekFromClientX = useCallback(
    (clientX: number) => {
      if (!progTrackRef.current || duration <= 0) return;
      const rect = progTrackRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      seek(ratio * duration);
    },
    [duration, seek]
  );

  const handleProgPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    seekFromClientX(e.clientX);
  };

  const handleProgPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    seekFromClientX(e.clientX);
  };

  // Volume slider pointer drag
  const volumeFromClientX = useCallback(
    (clientX: number) => {
      if (!volTrackRef.current) return;
      const rect = volTrackRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      setVolume(ratio);
    },
    [setVolume]
  );

  const handleVolPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    volumeFromClientX(e.clientX);
  };

  const handleVolPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    volumeFromClientX(e.clientX);
  };

  const repeatLabel =
    repeat === 'one' ? 'Ulang 1' : repeat === 'all' ? 'Ulang Semua' : 'Ulang';

  const getRowDuration = (track: Track): string => {
    if (playingTrackId === track.id && duration > 0) return formatTime(duration);
    const meta = durations[track.id];
    if (meta && meta > 0) return formatTime(meta);
    return `${track.bpmHint} BPM`;
  };

  return (
    <section
      ref={containerRef}
      className="p3r-root p3r-player"
      data-theme="p3r"
      aria-label="Pemutar MP3 Makoto Yuki — Persona 3 Reload"
    >
      {/* Underwater Sea of Souls Atmosphere */}
      <div className="p3r-ocean" aria-hidden="true" />
      <div className="p3r-surface" aria-hidden="true" />
      <div className="p3r-rays" aria-hidden="true" />

      {/* Upright Soejima Makoto Yuki (Desktop Left Edge) */}
      <div className="p3r-player-glow" aria-hidden="true" />
      <img
        className="p3r-player-makoto"
        src={assetUrl(ASSETS.protag.p3Makoto)}
        alt="Makoto Yuki"
      />

      {/* Far-Left Vertical PLAYER Strip */}
      <div className="p3r-vert" aria-hidden="true">
        <b className="p3r-vert-text">PLAYER</b>
      </div>

      {/* Top Navigation */}
      <header className="p3r-player-topbar">
        <div className="p3r-player-nav">
          <button
            type="button"
            className="p3r-skew-btn"
            onClick={() => {
              sfxEngine.playBack('p3r');
              navigateWithTransition('landing', 'p3r');
            }}
          >
            <span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M15.5 5l-7 7 7 7V5z" />
              </svg>
              ESC · Daftar Lagu P3R
            </span>
          </button>

          <button
            type="button"
            className="p3r-skew-btn"
            onClick={() => {
              sfxEngine.playSelect('p3r');
              navigateWithTransition('select', 'p3r');
            }}
          >
            <span>Ganti Tema (Musik Tetap Jalan)</span>
          </button>

          <button
            type="button"
            className={`p3r-skew-btn ${sfxMuted ? 'is-muted' : ''}`}
            aria-label={sfxMuted ? 'Aktifkan SFX' : 'Bisukan SFX'}
            aria-pressed={!sfxMuted}
            onClick={() => toggleSfxMuted()}
          >
            <span>{sfxMuted ? 'SFX Off' : 'SFX'}</span>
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
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" />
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
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-4M12 8h.01" />
              </svg>
            </span>
          </button>
        </div>

        <img
          className="p3r-player-logo"
          src={assetUrl(ASSETS.logos.p3rOnDark)}
          alt="Persona 3 Reload"
        />
      </header>

      {/* Coordinated Hanging MP3 + Circular Water Ripple Bass Visualizer Arena */}
      <div className="p3r-mp3-arena">
        <div className="p3r-mp3-arena-inner">
          {/* Water Ripples + 27 Radial Bass Bars + Silver Clip-On Earphone */}
          <svg className="p3r-viz-stage" viewBox="0 0 790 790" fill="none" aria-hidden="true">
          {/* Dark Hour faint clock ring */}
          <circle
            cx="370"
            cy="400"
            r="326"
            stroke="#33DCFC"
            strokeOpacity="0.16"
            strokeWidth="2"
            strokeDasharray="6 10"
          />
          <text
            x="348"
            y="96"
            fill="#B5EFFB"
            fillOpacity="0.35"
            fontFamily="Barlow Condensed"
            fontStyle="italic"
            fontWeight="800"
            fontSize="22"
          >
            XII
          </text>

          {/* 3 Concentric Real-Time Bass Water Ripples */}
          <circle
            ref={ringOuterRef}
            className="p3r-ripple-ring"
            cx="370"
            cy="400"
            r="286"
            stroke="#33DCFC"
            strokeOpacity="0.28"
            strokeWidth="2.5"
          />
          <circle
            ref={ringMidRef}
            className="p3r-ripple-ring"
            cx="370"
            cy="400"
            r="242"
            stroke="#B5EFFB"
            strokeOpacity="0.46"
            strokeWidth="3.5"
          />
          <circle
            ref={ringInnerRef}
            className="p3r-ripple-ring"
            cx="370"
            cy="400"
            r="196"
            stroke="#33DCFC"
            strokeOpacity="0.72"
            strokeWidth="4.5"
          />

          {/* P3R Battle-Arc Cobalt Ring */}
          <path
            d="M 160 220 A 268 268 0 0 0 215 620"
            stroke="#0A33B7"
            strokeWidth="26"
            strokeLinecap="butt"
            opacity="0.88"
          />
          <path
            d="M 160 220 A 268 268 0 0 0 215 620"
            stroke="#33DCFC"
            strokeWidth="3"
            opacity="0.8"
          />

          {/* 27 Radial Web Audio Frequency Bars */}
          <g>
            {RADIAL_BAR_ANGLES.map((deg, idx) => (
              <g key={deg} transform={`rotate(${deg} 370 400)`}>
                <rect
                  ref={(el) => {
                    radialBarRefs.current[idx] = el;
                  }}
                  className="p3r-radial-bar"
                  x="367"
                  y="112"
                  width="6"
                  height="42"
                  rx="3"
                  fill="#33DCFC"
                  opacity="0.3"
                />
              </g>
            ))}
          </g>

          {/* Earphone Cord curving from MP3 crystal dome to Silver Clip-On Earphone */}
          <path
            d="M 456 608 C 468 712, 314 700, 316 544 C 318 418, 226 372, 220 286"
            stroke="#081124"
            strokeWidth="5.5"
            fill="none"
          />
          <path
            d="M 456 608 C 468 712, 314 700, 316 544 C 318 418, 226 372, 220 286"
            stroke="#456194"
            strokeWidth="1.5"
            fill="none"
          />

          {/* Silver Clip-On Headphone (Orpheus Air H-03) */}
          <g transform="translate(172,200) rotate(-14)">
            <path
              d="M 16 14 C -4 4, -8 58, 12 72"
              stroke="#18233A"
              strokeWidth="8"
              strokeLinecap="round"
              fill="none"
            />
            <ellipse cx="44" cy="48" rx="40" ry="44" fill="#18233A" />
            <ellipse
              cx="48"
              cy="48"
              rx="35"
              ry="38"
              fill="url(#p3rEarGrad)"
              stroke="#FBFCFD"
              strokeWidth="2"
            />
            <ellipse cx="48" cy="48" rx="22" ry="24" fill="none" stroke="#62789E" strokeWidth="2" />
            <circle cx="48" cy="48" r="10" fill="#B5EFFB" opacity="0.6" />
          </g>

          <defs>
            <linearGradient id="p3rEarGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EEF6FF" />
              <stop offset="48%" stopColor="#9CB4D6" />
              <stop offset="100%" stopColor="#374C73" />
            </linearGradient>
          </defs>
        </svg>

        {/* Rising Air Bubbles (boosted on real bass onset) */}
        {ARENA_BUBBLES.map((b, i) => (
          <i
            key={b.id}
            ref={(el) => {
              bubbleRefs.current[i] = el;
            }}
            className="p3r-bubble"
            style={{
              left: `${b.left}px`,
              top: `${b.top}px`,
              width: `${b.size}px`,
              height: `${b.size}px`,
            }}
            aria-hidden="true"
          />
        ))}
        <i className="p3r-shard p3r-float-alt" style={{ left: '185px', top: '164px', width: '30px', height: '22px' }} aria-hidden="true" />
        <i className="p3r-shard is-cyan p3r-float" style={{ left: '619px', top: '374px', width: '24px', height: '32px' }} aria-hidden="true" />

        {/* Hanging Cylindrical Makoto MP3 Player (Orpheus Core M-01) */}
        <section className="p3r-mp3-rig" aria-label="Pemutar MP3 Orpheus M-01 Makoto Yuki">
          <svg className="p3r-lanyard" viewBox="0 0 64 210" fill="none" aria-hidden="true">
            <path d="M 16 0 L 28 190 M 48 0 L 36 190" stroke="#081330" strokeWidth="11" />
            <path
              d="M 16 0 L 28 190 M 48 0 L 36 190"
              stroke="#3F70CC"
              strokeWidth="2"
              strokeDasharray="5 5"
            />
            <rect x="24" y="172" width="16" height="24" rx="4" fill="#B5C9E8" stroke="#0B0B0C" strokeWidth="2" />
          </svg>

          <div ref={mp3UnitRef} className="p3r-mp3-unit">
            <div className="p3r-mp3-shell">
              <div className="p3r-mp3-cap">
                <div className="p3r-mp3-ring" />
                <div className="p3r-mp3-knurl" />
                <div className="p3r-mp3-cap-label">ORPHEUS M-01</div>
              </div>
              <div className="p3r-mp3-collar" />

              {/* Vertical Glowing OLED Screen */}
              <div className="p3r-oled">
                <div className="p3r-oled-top">
                  <span>
                    <i className={`p3r-oled-dot ${!isPlaying ? 'is-paused' : ''}`} />
                    {isPlaying ? 'PLAYING' : 'PAUSED'}
                  </span>
                  <span>0{activeTrack.trackNumber}/04</span>
                </div>

                <div>
                  <div className="p3r-oled-marquee-clip">
                    <div
                      className={`p3r-oled-marquee ${isPlaying && !reducedMotion ? 'is-scrolling' : ''}`}
                    >
                      <span>{activeTrack.title}</span>
                      {isPlaying && !reducedMotion && <span aria-hidden="true">{activeTrack.title}</span>}
                    </div>
                  </div>
                  <div className="p3r-oled-sub">{activeTrack.vocalist}</div>
                </div>

                {/* 10-Bar Real-Time Bass Mini-EQ */}
                <div className="p3r-oled-eq" aria-hidden="true">
                  {OLED_BAR_INDICES.map((bin, idx) => (
                    <span
                      key={bin}
                      ref={(el) => {
                        oledBarRefs.current[idx] = el;
                      }}
                      className="p3r-oled-eq-bar"
                    />
                  ))}
                </div>

                <div className="p3r-oled-time">
                  <span>{formatTime(currentTime)}</span>
                  <span>-{formatTime(remaining)}</span>
                </div>
              </div>

              {/* Tactile Physical Buttons Directly ON the MP3 Body */}
              <div className="p3r-mp3-controls">
                <button
                  type="button"
                  className="p3r-mp3-play"
                  aria-label={isPlaying ? 'Jeda musik' : 'Putar musik'}
                  onClick={() => {
                    sfxEngine.playSelect('p3r');
                    togglePlay();
                  }}
                >
                  {isPlaying ? (
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <rect x="6" y="4" width="4.5" height="16" rx="1" />
                      <rect x="13.5" y="4" width="4.5" height="16" rx="1" />
                    </svg>
                  ) : (
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M7 4.5l13 7.5-13 7.5V4.5z" />
                    </svg>
                  )}
                </button>

                <div className="p3r-mp3-skip-row">
                  <button
                    type="button"
                    className="p3r-mp3-mini"
                    aria-label="Lagu sebelumnya"
                    onClick={() => {
                      sfxEngine.playHover('p3r');
                      prevTrack();
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M6 5h2.5v14H6zm4.5 7L19 5v14z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="p3r-mp3-mini"
                    aria-label="Lagu berikutnya"
                    onClick={() => {
                      sfxEngine.playHover('p3r');
                      nextTrack();
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M15.5 5H18v14h-2.5zM5 5l8.5 7L5 19z" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="p3r-mp3-dome">KIRIJO AUDIO</div>

              {/* Physical Side Volume Rocker */}
              <div className="p3r-vol-rocker" role="group" aria-label="Volume di bodi MP3">
                <button
                  type="button"
                  aria-label="Naikkan volume"
                  onClick={() => {
                    sfxEngine.playHover('p3r');
                    setVolume(Math.min(1, effectiveVolume + 0.1));
                  }}
                >
                  +
                </button>
                <button
                  type="button"
                  aria-label="Turunkan volume"
                  onClick={() => {
                    sfxEngine.playHover('p3r');
                    setVolume(Math.max(0, effectiveVolume - 0.1));
                  }}
                >
                  −
                </button>
              </div>
            </div>

            <div className="p3r-call-tag" aria-hidden="true">
              <span>Tombol langsung di badan MP3</span>
            </div>
          </div>
        </section>
        </div>
      </div>

      {/* Right Control Column */}
      <aside className="p3r-right-col">
        <section className="p3r-info-box">
          <div className="p3r-info-top">
            <span className="p3r-info-kicker">
              {activeTrack.seriesLabel.toUpperCase()} · {activeTrack.trackCode} / 04
            </span>
            <span className={`p3r-live-badge ${!isPlaying ? 'is-paused' : ''}`}>
              <span>{isPlaying ? '● BASS ANALYSER AKTIF' : '○ STANDBY · PAUSED'}</span>
            </span>
          </div>
          <h1>{activeTrack.title}</h1>
          <div className="p3r-info-artist">{activeTrack.artist}</div>
          <p className="p3r-info-note">
            {activeTrack.context} Riak air, gelembung, dan spektrum melingkar bergerak langsung dari
            sinyal bass Web Audio API berkas lokal ({activeTrack.audioPath}).
          </p>
          {audioError && (
            <div className="p3r-audio-error" role="alert">
              {audioError}
            </div>
          )}
        </section>

        {/* Skewed Interactive Progress & Transport Deck */}
        <section className="p3r-deck" aria-label="Kontrol pemutaran audio">
          <div className="p3r-prog-head">
            <span>{formatTime(currentTime)}</span>
            <span>PROGRES LAGU (GESER)</span>
            <span>{duration > 0 ? formatTime(duration) : '--:--'}</span>
          </div>

          <div
            ref={progTrackRef}
            className="p3r-prog-hit"
            role="slider"
            tabIndex={0}
            aria-label="Progres lagu"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={`${formatTime(currentTime)} dari ${formatTime(duration)}`}
            onPointerDown={handleProgPointerDown}
            onPointerMove={handleProgPointerMove}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                seek(Math.min(duration, currentTime + 5));
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                seek(Math.max(0, currentTime - 5));
              }
            }}
          >
            <div className="p3r-prog-track">
              <div
                className="p3r-prog-fill"
                style={{ transform: `scaleX(${progressRatio})` }}
              />
              <div
                className="p3r-prog-knob"
                style={{ left: `${(progressRatio * 100).toFixed(2)}%` }}
              />
            </div>
          </div>

          {/* Mobile-only large thumb transport row (>= 52px tap targets) */}
          <div className="p3r-mobile-transport">
            <button
              type="button"
              className="p3r-mob-btn"
              aria-label="Lagu sebelumnya"
              onClick={() => {
                sfxEngine.playHover('p3r');
                prevTrack();
              }}
            >
              <span>◀ PREV</span>
            </button>
            <button
              type="button"
              className="p3r-mob-btn is-primary"
              aria-label={isPlaying ? 'Jeda musik' : 'Putar musik'}
              onClick={() => {
                sfxEngine.playSelect('p3r');
                togglePlay();
              }}
            >
              <span>{isPlaying ? '❚❚ PAUSE MP3' : '▶ PUTAR MP3'}</span>
            </button>
            <button
              type="button"
              className="p3r-mob-btn"
              aria-label="Lagu berikutnya"
              onClick={() => {
                sfxEngine.playHover('p3r');
                nextTrack();
              }}
            >
              <span>NEXT ▶</span>
            </button>
          </div>

          <div className="p3r-deck-row">
            <div className="p3r-deck-actions">
              <button
                type="button"
                className={`p3r-tbtn ${fav ? 'is-on' : ''}`}
                aria-pressed={fav}
                onClick={() => {
                  sfxEngine.playSelect('p3r');
                  toggleFavorite(activeTrack.id);
                }}
              >
                <span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2l-5-4.9 6.9-1z" />
                  </svg>
                  Favorit
                </span>
              </button>

              <button
                type="button"
                className={`p3r-tbtn ${shuffle ? 'is-on' : ''}`}
                aria-pressed={shuffle}
                onClick={() => {
                  sfxEngine.playSelect('p3r');
                  toggleShuffle();
                }}
              >
                <span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
                  </svg>
                  Acak
                </span>
              </button>

              <button
                type="button"
                className={`p3r-tbtn ${repeat !== 'off' ? 'is-on' : ''}`}
                aria-pressed={repeat !== 'off'}
                onClick={() => {
                  sfxEngine.playSelect('p3r');
                  cycleRepeat();
                }}
              >
                <span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M17 1l4 4-4 4" />
                    <path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4" />
                    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                  </svg>
                  {repeatLabel}
                </span>
              </button>

              <button
                type="button"
                className="p3r-tbtn"
                onClick={() => {
                  sfxEngine.playSelect('p3r');
                  setQueueOpen(true);
                }}
              >
                <span>Antrean ({queue.length})</span>
              </button>
            </div>

            <div className="p3r-vol-wrap">
              <button
                type="button"
                className="p3r-vol-mute"
                aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
                aria-pressed={muted}
                onClick={() => {
                  sfxEngine.playHover('p3r');
                  toggleMute();
                }}
              >
                {muted || effectiveVolume === 0 ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M22 9l-6 6M16 9l6 6" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />
                  </svg>
                )}
              </button>

              <div
                ref={volTrackRef}
                className="p3r-vol-hit"
                role="slider"
                tabIndex={0}
                aria-label="Volume audio"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(effectiveVolume * 100)}
                onPointerDown={handleVolPointerDown}
                onPointerMove={handleVolPointerMove}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    setVolume(Math.min(1, effectiveVolume + 0.05));
                  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    setVolume(Math.max(0, effectiveVolume - 0.05));
                  }
                }}
              >
                <div className="p3r-vol-bar">
                  <div
                    className="p3r-vol-bar-fill"
                    style={{ transform: `scaleX(${effectiveVolume})` }}
                  />
                </div>
              </div>

              <span className="p3r-vol-pct">{Math.round(effectiveVolume * 100)}%</span>
            </div>
          </div>
        </section>

        {/* Compact Slanted Playlist Switcher */}
        <section aria-label="Daftar lagu Persona 3 Reload">
          <div className="p3r-upnext-head">DAFTAR LAGU SERI INI · KLIK UNTUK GANTI</div>
          <div className="p3r-ulist">
            {p3rTracks.map((track) => {
              const isNow = activeTrack.id === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  className={`p3r-uitem ${isNow ? 'is-now' : ''}`}
                  aria-current={isNow ? 'true' : undefined}
                  onMouseEnter={() => sfxEngine.playHover('p3r')}
                  onClick={() => {
                    sfxEngine.playSelect('p3r');
                    playTrack(track.id, false);
                  }}
                >
                  <span>
                    0{track.trackNumber} · {track.title.toUpperCase()}
                  </span>
                  <span className="p3r-uitem-dur">
                    {isNow ? (isPlaying ? '▶ ' : '❚❚ ') : ''}
                    {getRowDuration(track)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </aside>

      {/* Bottom Command HUD */}
      <footer className="p3r-player-hud" aria-hidden="true">
        <span>
          <kbd>Space</kbd>Play / Pause
        </span>
        <span>
          <kbd>◀ ▶</kbd>Ganti lagu
        </span>
        <span>
          <kbd>1</kbd>
          <kbd>2</kbd>
          <kbd>3</kbd>Ganti tema
        </span>
        <span>
          <kbd>Esc</kbd>Kembali
        </span>
      </footer>
    </section>
  );
}

export default P3RPlayer;
