import { useCallback, useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { audioEngine } from '../../audio/AudioEngine';
import { sfxEngine } from '../../audio/SfxEngine';
import { ASSETS, assetUrl, formatTime, getTracksByTheme } from '../../data/tracks';
import { useAppStore } from '../../store/useAppStore';
import './p5r.css';

gsap.registerPlugin(useGSAP);

interface RansomChar {
  char: string;
  isSpace: boolean;
  variant: 'ra' | 'rb' | 'rc';
  rot: number;
  dy: number;
}

/** Deterministic FNV-1a seeded ransom typography generator (seeded once per track.id). */
function buildRansomTitle(seed: string, text: string): RansomChar[] {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }

  const nextRand = () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };

  const variants: ReadonlyArray<'ra' | 'rb' | 'rc'> = ['ra', 'rb', 'rc'];
  let prevVariant: 'ra' | 'rb' | 'rc' | null = null;
  const upper = text.toUpperCase();
  const out: RansomChar[] = [];

  for (let i = 0; i < upper.length; i += 1) {
    const ch = upper[i];
    if (ch === ' ') {
      out.push({ char: ' ', isSpace: true, variant: 'ra', rot: 0, dy: 0 });
      continue;
    }

    let pick = variants[Math.floor(nextRand() * 3)];
    if (pick === prevVariant) {
      pick = variants[(variants.indexOf(pick) + 1 + Math.floor(nextRand() * 2)) % 3];
    }
    prevVariant = pick;

    const rot = Math.round((nextRand() * 12 - 6) * 10) / 10;
    const dy = Math.round((nextRand() * 4 - 2) * 10) / 10;
    out.push({ char: ch, isSpace: false, variant: pick, rot, dy });
  }

  return out;
}

const EQ_BANDS: ReadonlyArray<{ key: 'sub' | 'bass' | 'punch' | 'mid' | 'high'; label: string }> = [
  { key: 'sub', label: 'SUB' },
  { key: 'bass', label: 'BASS' },
  { key: 'punch', label: 'PUNCH' },
  { key: 'mid', label: 'MID' },
  { key: 'high', label: 'HIGH' },
];

const SLASH_XS = [0, 120, 210, 320, 440, 560, 680, 795, 910, 1120] as const;
const SLASH_BASE_YS = [390, 365, 405, 340, 415, 330, 405, 345, 392, 355] as const;
const SLASH_AMPS = [20, -45, 48, -115, 86, -138, 72, -108, 42, -32] as const;

export function P5RPlayer() {
  const {
    activeTrack,
    playingTrackId,
    isPlaying,
    isLoadingAudio,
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
    setSettingsOpen,
    setAboutOpen,
    navigateWithTransition,
    reducedMotion,
  } = useAppStore();

  const p5rTracks = useMemo(() => getTracksByTheme('p5r'), []);
  const rootRef = useRef<HTMLDivElement>(null);

  // Refs for 60fps direct-DOM beat & cassette animation (ZERO React re-renders per frame!)
  const leftSpoolRef = useRef<SVGSVGElement>(null);
  const rightSpoolRef = useRef<SVGSVGElement>(null);
  const leftTweenRef = useRef<gsap.core.Tween | null>(null);
  const rightTweenRef = useRef<gsap.core.Tween | null>(null);
  const stampRef = useRef<SVGSVGElement>(null);
  const ransomRef = useRef<HTMLDivElement>(null);
  const redSlashRef = useRef<SVGPolylineElement>(null);
  const cyanSlashRef = useRef<SVGPolylineElement>(null);
  const eqBarRefs = useRef<Array<HTMLDivElement | null>>([]);
  const eqValRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const lastEqNumsRef = useRef<number[]>([-1, -1, -1, -1, -1]);
  const prevStampKeyRef = useRef<string>('');
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  // Interactive scrubbers
  const seekTrackRef = useRef<HTMLDivElement>(null);
  const volTrackRef = useRef<HTMLDivElement>(null);
  const isSeekingRef = useRef(false);
  const isVolDraggingRef = useRef(false);

  const ransomTokens = useMemo(
    () => buildRansomTitle(activeTrack.id, activeTrack.title),
    [activeTrack.id, activeTrack.title]
  );

  const titleLen = activeTrack.title.length;
  const ransomSizeClass =
    titleLen > 22
      ? 'p5r-c-ransom--xlong'
      : titleLen >= 18
        ? 'p5r-c-ransom--long'
        : titleLen >= 15
          ? 'p5r-c-ransom--compact'
          : '';
  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const displayVol = muted ? 0 : volume;
  const fav = isFavorite(activeTrack.id);

  // Continuous GSAP cassette spool rotation tweens (synced strictly to isPlaying & reducedMotion)
  useGSAP(
    () => {
      if (!leftSpoolRef.current || !rightSpoolRef.current) return;

      leftTweenRef.current = gsap.to(leftSpoolRef.current, {
        rotation: '+=360',
        duration: 2.35,
        repeat: -1,
        ease: 'none',
      });
      rightTweenRef.current = gsap.to(rightSpoolRef.current, {
        rotation: '+=360',
        duration: 1.95,
        repeat: -1,
        ease: 'none',
      });

      const initialScale = isPlaying && !reducedMotion ? 1 : 0;
      leftTweenRef.current.timeScale(initialScale);
      rightTweenRef.current.timeScale(initialScale);
    },
    { scope: rootRef }
  );

  // Smoothly spin up on Play and brake to full stop on Pause (or Reduced Motion)
  useEffect(() => {
    const target = isPlaying && !reducedMotion ? 1 : 0;
    const dur = reducedMotion ? 0 : 0.16;
    if (leftTweenRef.current) {
      gsap.to(leftTweenRef.current, { timeScale: target, duration: dur, ease: 'power2.out', overwrite: true });
    }
    if (rightTweenRef.current) {
      gsap.to(rightTweenRef.current, { timeScale: target, duration: dur, ease: 'power2.out', overwrite: true });
    }
  }, [isPlaying, reducedMotion]);

  // Phantom Thieves Red Ink Stamp slam whenever playback starts on a track or track switches
  useEffect(() => {
    const stampKey = `${playingTrackId ?? activeTrack.id}:${isPlaying ? '1' : '0'}`;
    const shouldSlam = isPlaying && stampKey !== prevStampKeyRef.current;
    prevStampKeyRef.current = stampKey;

    if (!shouldSlam || !stampRef.current) return;

    sfxEngine.playStamp();

    if (reducedMotion) {
      gsap.set(stampRef.current, { scale: 1, opacity: 0.95, rotation: 10 });
      return;
    }

    gsap.fromTo(
      stampRef.current,
      { scale: 1.6, opacity: 0, rotation: 24 },
      { scale: 1, opacity: 0.95, rotation: 10, duration: 0.2, ease: 'power3.out', overwrite: true }
    );
  }, [playingTrackId, activeTrack.id, isPlaying, reducedMotion]);

  // Real-time 60fps Web Audio FFT Beat Subscriber (ZERO React re-renders per frame!)
  useEffect(() => {
    let jitterX = 0;
    let jitterY = 0;
    let jitterRot = 0;

    const unsubscribe = audioEngine.subscribeBeat((frame) => {
      const reduced = reducedMotionRef.current;
      const values = [frame.sub, frame.bass, frame.punch, frame.mid, frame.high];

      // 1. Update 5-row Persona Stat-Bar Equalizer (transform: scaleX + tabular numbers)
      for (let i = 0; i < 5; i += 1) {
        const v = Math.max(0, Math.min(1, values[i]));
        const barEl = eqBarRefs.current[i];
        if (barEl) {
          if (reduced) {
            barEl.style.transform = `scaleX(${Math.max(0.04, v * 0.85)})`;
            barEl.style.opacity = `${0.32 + v * 0.68}`;
          } else {
            barEl.style.transform = `scaleX(${Math.max(0.02, v)})`;
            barEl.style.opacity = `${0.45 + v * 0.55}`;
          }
        }
        const num = Math.round(v * 99);
        if (lastEqNumsRef.current[i] !== num) {
          lastEqNumsRef.current[i] = num;
          const valEl = eqValRefs.current[i];
          if (valEl) {
            valEl.textContent = num.toString().padStart(2, '0');
          }
        }
      }

      // 2. Update pulsing crimson & cyan diagonal bass slash lines behind cassette
      const redEl = redSlashRef.current;
      const cyanEl = cyanSlashRef.current;
      if (redEl && cyanEl) {
        if (reduced) {
          // Reduced motion: modulate opacity/brightness only, no vertex displacement
          redEl.style.opacity = `${0.36 + frame.bass * 0.54}`;
          cyanEl.style.opacity = `${0.28 + frame.energy * 0.5}`;
        } else {
          const redPts: string[] = [];
          const cyanPts: string[] = [];
          const sep = 14 + frame.bass * 16;

          for (let i = 0; i < SLASH_XS.length; i += 1) {
            const bandEnergy =
              i % 3 === 0 ? frame.sub : i % 3 === 1 ? frame.bass : frame.punch * 0.7 + frame.mid * 0.3;
            const bin = frame.bars[Math.min(31, i * 2 + 1)] ?? 0;
            const drive = Math.min(1.25, bandEnergy * 0.75 + bin * 0.45);
            const y = SLASH_BASE_YS[i] + SLASH_AMPS[i] * drive;
            redPts.push(`${SLASH_XS[i]},${y.toFixed(1)}`);
            cyanPts.push(`${SLASH_XS[i]},${(y + sep).toFixed(1)}`);
          }

          redEl.setAttribute('points', redPts.join(' '));
          cyanEl.setAttribute('points', cyanPts.join(' '));
          redEl.style.opacity = `${0.38 + frame.energy * 0.54}`;
          cyanEl.style.opacity = `${0.32 + frame.bass * 0.52}`;
        }
      }

      // 3. Subtle crisp micro-jitter (±2px) on ransom title on bass onset (disabled in reducedMotion)
      const ransomEl = ransomRef.current;
      if (ransomEl) {
        if (reduced || !frame.isPlaying) {
          if (jitterX !== 0 || jitterY !== 0 || jitterRot !== 0) {
            jitterX = 0;
            jitterY = 0;
            jitterRot = 0;
            ransomEl.style.transform = 'translate3d(0px, 0px, 0px) rotate(0deg)';
          }
        } else {
          if (frame.onset) {
            const sign = frame.timestamp % 2 > 1 ? 1 : -1;
            jitterX = sign * (1.4 + frame.bass * 0.8);
            jitterY = -sign * (1.1 + frame.sub * 0.9);
            jitterRot = sign * 1.05;
          } else {
            jitterX *= 0.72;
            jitterY *= 0.72;
            jitterRot *= 0.72;
            if (Math.abs(jitterX) < 0.08) jitterX = 0;
            if (Math.abs(jitterY) < 0.08) jitterY = 0;
            if (Math.abs(jitterRot) < 0.05) jitterRot = 0;
          }
          ransomEl.style.transform = `translate3d(${jitterX.toFixed(2)}px, ${jitterY.toFixed(2)}px, 0px) rotate(${jitterRot.toFixed(2)}deg)`;
        }
      }
    });

    return unsubscribe;
  }, []);

  // Seek pointer scrubbing
  const applySeekFromClientX = useCallback(
    (clientX: number) => {
      const el = seekTrackRef.current;
      if (!el || duration <= 0) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      seek(ratio * duration);
    },
    [duration, seek]
  );

  const onSeekPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    isSeekingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    applySeekFromClientX(e.clientX);
  };

  const onSeekPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isSeekingRef.current) return;
    applySeekFromClientX(e.clientX);
  };

  const onSeekPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isSeekingRef.current) return;
    isSeekingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // Volume pointer scrubbing
  const applyVolFromClientX = useCallback(
    (clientX: number) => {
      const el = volTrackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      setVolume(ratio);
    },
    [setVolume]
  );

  const onVolPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    isVolDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    applyVolFromClientX(e.clientX);
  };

  const onVolPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isVolDraggingRef.current) return;
    applyVolFromClientX(e.clientX);
  };

  const onVolPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isVolDraggingRef.current) return;
    isVolDraggingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // Dynamic supply (left) & take-up (right) tape pack radii
  const leftPackScale = 1.02 - progress * 0.28;
  const rightPackScale = 0.74 + progress * 0.28;

  const logoUrl = assetUrl(ASSETS.logos.p5rWhite);
  const jokerUrl = assetUrl(ASSETS.protag.p5Joker);

  const repeatLabel = repeat === 'off' ? 'ULANG' : repeat === 'all' ? 'ULANG ALL' : 'ULANG 1';

  return (
    <div ref={rootRef} className="p5r-root p5r-player" data-theme="p5r">
      {/* Kinetic Black & Blood-Red Star-Burst Backdrop */}
      <div className="p5r-bg-star-wrap" aria-hidden="true">
        <div className="p5r-bg-star motion-ambient" />
      </div>
      <div className="p5r-bg-paper" aria-hidden="true" />
      <div className="p5r-halftone" aria-hidden="true" />

      {/* Pulsing Crimson & Cyan Bass Slash Lines behind Cassette */}
      <svg className="p5r-viz-svg" viewBox="0 0 1600 900" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <polyline
          ref={redSlashRef}
          points="0,390 120,365 210,405 320,340 440,415 560,330 680,405 795,345 910,392 1120,355"
          stroke="#FC0226"
          strokeWidth="10"
          strokeLinejoin="miter"
          opacity="0.45"
        />
        <polyline
          ref={cyanSlashRef}
          points="0,406 120,381 210,421 320,356 440,431 560,346 680,421 795,361 910,408 1120,371"
          stroke="#3BFBEF"
          strokeWidth="3.5"
          strokeLinejoin="miter"
          opacity="0.38"
        />
        <polygon points="0,120 960,20 930,66 0,170" fill="#EC0506" opacity="0.26" />
        <polygon points="0,680 990,540 970,582 0,720" fill="#FAFBFB" opacity="0.11" />
      </svg>

      {/* Upright Full-Color Soejima Joker in Royal Red-Black Center Pocket */}
      <div className="p5r-player-joker-aura" aria-hidden="true" />
      <img className="p5r-player-joker" src={jokerUrl} alt="Joker — Persona 5 Royal" />

      {/* Top HUD */}
      <header className="p5r-topbar">
        <div className="p5r-nav-group">
          <button
            type="button"
            className="p5r-btn"
            onClick={() => {
              sfxEngine.playBack('p5r');
              navigateWithTransition('landing', 'p5r');
            }}
            aria-label="Kembali ke Daftar Lagu P5R (Esc)"
          >
            <span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M16 4l-10 8 10 8V4z" />
              </svg>
              <span className="p5r-label-desktop">ESC · Daftar Lagu P5R</span>
              <span className="p5r-label-mobile">Daftar</span>
            </span>
          </button>

          <button
            type="button"
            className="p5r-btn"
            onClick={() => {
              sfxEngine.playHover('p5r');
              navigateWithTransition('select', 'p5r');
            }}
          >
            <span>
              <span className="p5r-label-desktop">Ganti Tema (Musik Tetap Jalan)</span>
              <span className="p5r-label-mobile">Tema</span>
            </span>
          </button>

          <button
            type="button"
            className="p5r-btn p5r-btn--flat p5r-hide-mobile"
            onClick={() => {
              sfxEngine.playHover('p5r');
              setQueueOpen(true);
            }}
          >
            <span>Antrean ({queue.length})</span>
          </button>

          <button
            type="button"
            className={`p5r-btn p5r-btn--flat p5r-hide-mobile ${sfxMuted ? 'p5r-btn--muted' : ''}`}
            onClick={toggleSfxMuted}
            aria-pressed={!sfxMuted}
            aria-label={sfxMuted ? 'Aktifkan bunyi menu SFX' : 'Bisukan bunyi menu SFX'}
          >
            <span>{sfxMuted ? 'SFX OFF' : 'SFX'}</span>
          </button>

          <button
            type="button"
            className="p5r-btn p5r-btn--flat p5r-btn--icon"
            onClick={() => {
              sfxEngine.playHover('p5r');
              setSettingsOpen(true);
            }}
            aria-label="Pengaturan"
            title="Pengaturan"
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
            className="p5r-btn p5r-btn--flat p5r-btn--icon"
            onClick={() => {
              sfxEngine.playHover('p5r');
              setAboutOpen(true);
            }}
            aria-label="Tentang dan Kredit"
            title="Tentang"
          >
            <span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 16v-4M12 8h.01" />
              </svg>
            </span>
          </button>
        </div>

        <img className="p5r-logo-top" src={logoUrl} alt="Persona 5 Royal" />
      </header>

      {/* Main Player Stage */}
      <main className="p5r-player-stage">
        {/* HERO RED/BLACK PHANTOM THIEVES AUDIO CASSETTE */}
        <section className="p5r-cassette-stage" aria-label="Kaset Persona 5 Royal">
          <div className="p5r-cassette">
            <i className="p5r-screw tl" aria-hidden="true" />
            <i className="p5r-screw tr" aria-hidden="true" />
            <i className="p5r-screw bl" aria-hidden="true" />
            <i className="p5r-screw br" aria-hidden="true" />

            <div className="p5r-c-label">
              <div className="p5r-label-stripe" aria-hidden="true" />
              <div className="p5r-label-top">
                <span className="p5r-side-a">
                  SIDE A · 0{activeTrack.trackNumber}/04
                </span>
                <span className="p5r-side-meta">
                  {activeTrack.vocalist.toUpperCase()} · {activeTrack.composer.toUpperCase()} · PHANTOM AUDIO
                </span>
              </div>

              {/* Deterministic Ransom-Note Track Title */}
              <div
                ref={ransomRef}
                className={`p5r-c-ransom ${ransomSizeClass}`}
                aria-label={activeTrack.title}
              >
                {ransomTokens.map((tok, idx) =>
                  tok.isSpace ? (
                    <span key={`sp-${idx}`} className="rsp" aria-hidden="true" />
                  ) : (
                    <i
                      key={`${activeTrack.id}-${idx}`}
                      className={tok.variant}
                      style={{
                        transform: `rotate(${tok.rot}deg) translateY(${tok.dy}px)`,
                      }}
                    >
                      {tok.char}
                    </i>
                  )
                )}
              </div>

              {/* Smoked Tape Window + Two Real Rotating Spools */}
              <div className="p5r-tape-win">
                <div
                  className="p5r-tape-pack-l"
                  style={{ transform: `translateY(-50%) scale(${leftPackScale.toFixed(3)})` }}
                  aria-hidden="true"
                />
                <div
                  className="p5r-tape-pack-r"
                  style={{ transform: `translateY(-50%) scale(${rightPackScale.toFixed(3)})` }}
                  aria-hidden="true"
                />

                {/* Left Supply Spool */}
                <svg ref={leftSpoolRef} className="p5r-spool" viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="42" fill="#1C1B1B" stroke="#FAFBFB" strokeWidth="4" />
                  <circle cx="50" cy="50" r="22" fill="#010101" stroke="#EC0506" strokeWidth="3" />
                  <g fill="#FAFBFB" transform="rotate(18 50 50)">
                    <rect x="46" y="16" width="8" height="14" />
                    <rect x="46" y="70" width="8" height="14" />
                    <rect x="46" y="16" width="8" height="14" transform="rotate(60 50 50)" />
                    <rect x="46" y="70" width="8" height="14" transform="rotate(60 50 50)" />
                    <rect x="46" y="16" width="8" height="14" transform="rotate(120 50 50)" />
                    <rect x="46" y="70" width="8" height="14" transform="rotate(120 50 50)" />
                  </g>
                </svg>

                <div className="p5r-center-scale">
                  <div className="p5r-ticks" aria-hidden="true" />
                  <span>
                    {formatTime(currentTime)} / {formatTime(duration)} ·{' '}
                    {isLoadingAudio ? 'LOAD' : isPlaying ? 'SPIN' : 'STOP'}
                  </span>
                </div>

                {/* Right Take-Up Spool */}
                <svg ref={rightSpoolRef} className="p5r-spool" viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="42" fill="#1C1B1B" stroke="#FAFBFB" strokeWidth="4" />
                  <circle cx="50" cy="50" r="22" fill="#010101" stroke="#3BFBEF" strokeWidth="3" />
                  <g fill="#FAFBFB" transform="rotate(52 50 50)">
                    <rect x="46" y="16" width="8" height="14" />
                    <rect x="46" y="70" width="8" height="14" />
                    <rect x="46" y="16" width="8" height="14" transform="rotate(60 50 50)" />
                    <rect x="46" y="70" width="8" height="14" transform="rotate(60 50 50)" />
                    <rect x="46" y="16" width="8" height="14" transform="rotate(120 50 50)" />
                    <rect x="46" y="70" width="8" height="14" transform="rotate(120 50 50)" />
                  </g>
                </svg>
              </div>

              {/* Phantom Thieves Red Ink Stamp (100% unclipped inside .p5r-c-label) */}
              <svg ref={stampRef} className="p5r-pt-stamp" viewBox="0 0 170 170" fill="none" aria-hidden="true">
                <circle cx="85" cy="85" r="76" stroke="#EC0506" strokeWidth="7" strokeDasharray="14 5" />
                <circle cx="85" cy="85" r="64" stroke="#EC0506" strokeWidth="3" />
                <path d="M 48 75 C 66 53, 106 53, 124 73 L 114 36 L 64 32 Z" fill="#EC0506" />
                <path d="M 35 77 Q 85 64 135 77 Q 85 86 35 77 Z" fill="#010101" />
                <path d="M 50 86 Q 85 110 120 86 L 111 106 Q 85 119 59 106 Z" fill="#EC0506" />
                <ellipse cx="70" cy="95" rx="8.5" ry="4.8" fill="#FAFBFB" />
                <ellipse cx="100" cy="95" rx="8.5" ry="4.8" fill="#FAFBFB" />
                <rect x="24" y="118" width="122" height="22" rx="3" fill="#FAFBFB" />
                <text
                  x="85"
                  y="135"
                  textAnchor="middle"
                  fill="#EC0506"
                  fontFamily="Anton, sans-serif"
                  fontSize="14"
                  letterSpacing="1.4"
                >
                  TAKE YOUR HEART
                </text>
              </svg>
            </div>

            <div className="p5r-tape-bridge" aria-hidden="true">
              <i className="p5r-pin" />
              <i className="p5r-pin p5r-pin--sq" />
              <div className="p5r-head-slot" />
              <i className="p5r-pin p5r-pin--sq" />
              <i className="p5r-pin" />
            </div>
          </div>
        </section>

        {/* Slashing Red PLAY/PAUSE Blade + Transport Deck */}
        <section className="p5r-slash-controls" aria-label="Kontrol Pemutar Kaset">
          <button
            type="button"
            className="p5r-play-slash"
            onClick={() => {
              sfxEngine.playSelect('p5r');
              togglePlay();
            }}
            aria-label={isPlaying ? 'Jeda kaset' : 'Putar kaset'}
          >
            <i className="p5r-play-cyan-bg" aria-hidden="true" />
            <span className="p5r-play-red-bg">
              {isPlaying ? (
                <>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="#FAFBFB" aria-hidden="true">
                    <rect x="5" y="4" width="5" height="16" />
                    <rect x="14" y="4" width="5" height="16" />
                  </svg>
                  PAUSE
                </>
              ) : (
                <>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="#FAFBFB" aria-hidden="true">
                    <path d="M6 4l15 8-15 8V4z" />
                  </svg>
                  PLAY
                </>
              )}
            </span>
          </button>

          <div className="p5r-deck-right">
            <div className="p5r-prog-row">
              <span>{formatTime(currentTime)}</span>

              <div
                ref={seekTrackRef}
                className="p5r-seek-track"
                role="slider"
                tabIndex={0}
                aria-label="Progres lagu"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(currentTime)}
                onPointerDown={onSeekPointerDown}
                onPointerMove={onSeekPointerMove}
                onPointerUp={onSeekPointerUp}
                onKeyDown={(e) => {
                  if (duration <= 0) return;
                  if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    seek(Math.min(duration, currentTime + 5));
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    seek(Math.max(0, currentTime - 5));
                  }
                }}
              >
                <div className="p5r-bar-shell">
                  <div
                    className="p5r-bar-fill"
                    style={{ transform: `scaleX(${progress.toFixed(4)})` }}
                  />
                  <div
                    className="p5r-bar-thumb"
                    style={{ left: `${(progress * 100).toFixed(2)}%`, transform: 'translate(-50%, -50%)' }}
                  />
                </div>
              </div>

              <span>{formatTime(duration)}</span>

              <div className="p5r-vol-wrap">
                <button
                  type="button"
                  className="p5r-vol-mute"
                  onClick={() => {
                    sfxEngine.playHover('p5r');
                    toggleMute();
                  }}
                  aria-label={muted ? 'Nyalakan suara musik' : 'Bisukan suara musik'}
                  aria-pressed={muted}
                >
                  {muted || displayVol === 0 ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FC0226" strokeWidth="2.4" aria-hidden="true">
                      <path d="M11 5L6 9H2v6h4l5 4V5z" />
                      <path d="M22 9l-6 6M16 9l6 6" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="#3BFBEF" aria-hidden="true">
                      <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />
                    </svg>
                  )}
                </button>

                <div
                  ref={volTrackRef}
                  className="p5r-vol-track"
                  role="slider"
                  tabIndex={0}
                  aria-label="Volume musik"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(displayVol * 100)}
                  onPointerDown={onVolPointerDown}
                  onPointerMove={onVolPointerMove}
                  onPointerUp={onVolPointerUp}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                      e.preventDefault();
                      setVolume(Math.min(1, displayVol + 0.08));
                    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                      e.preventDefault();
                      setVolume(Math.max(0, displayVol - 0.08));
                    }
                  }}
                >
                  <div className="p5r-vol-shell">
                    <div
                      className="p5r-vol-fill"
                      style={{ transform: `scaleX(${displayVol.toFixed(3)})` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p5r-btns-row">
              <button
                type="button"
                className="p5r-mini-btn"
                onClick={() => {
                  sfxEngine.playHover('p5r');
                  prevTrack();
                }}
                aria-label="Lagu sebelumnya"
              >
                <span>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18 4l-10 8 10 8V4zM6 4h3v16H6V4z" />
                  </svg>
                  PREV
                </span>
              </button>

              <button
                type="button"
                className="p5r-mini-btn"
                onClick={() => {
                  sfxEngine.playHover('p5r');
                  nextTrack();
                }}
                aria-label="Lagu berikutnya"
              >
                <span>
                  NEXT
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M6 4l10 8-10 8V4zM15 4h3v16h-3V4z" />
                  </svg>
                </span>
              </button>

              <button
                type="button"
                className={`p5r-mini-btn ${fav ? 'p5r-mini-btn--on' : ''}`}
                onClick={() => {
                  sfxEngine.playHover('p5r');
                  toggleFavorite(activeTrack.id);
                }}
                aria-pressed={fav}
              >
                <span>FAVORIT</span>
              </button>

              <button
                type="button"
                className={`p5r-mini-btn ${shuffle ? 'p5r-mini-btn--on' : ''}`}
                onClick={() => {
                  sfxEngine.playHover('p5r');
                  toggleShuffle();
                }}
                aria-pressed={shuffle}
              >
                <span>ACAK</span>
              </button>

              <button
                type="button"
                className={`p5r-mini-btn ${repeat !== 'off' ? 'p5r-mini-btn--on' : ''}`}
                onClick={() => {
                  sfxEngine.playHover('p5r');
                  cycleRepeat();
                }}
                aria-pressed={repeat !== 'off'}
              >
                <span>{repeatLabel}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Mobile Joker Pocket Banner (visible on ≤1024px) */}
        <div className="p5r-mobile-player-joker">
          <div className="p5r-mobile-player-joker-meta">
            <b>JOKER · PHANTOM THIEVES</b>
            <span>{activeTrack.title} · {activeTrack.seriesShort}</span>
          </div>
          <img src={jokerUrl} alt="Joker — Persona 5 Royal" />
        </div>

        {/* Right Column: Real-Time P5R Stat-Bar Bass Equalizer + Calling Card Note + Track List */}
        <aside className="p5r-side-panel" aria-label="Equalizer Bass dan Daftar Kaset">
          <section className="p5r-eq-card" aria-label="Bass Analyser Live">
            <div className="p5r-eq-head">
              <b>{isPlaying ? 'BASS ANALYSER · LIVE' : 'BASS ANALYSER · STANDBY'}</b>
              <span>Web Audio API · 20–150 Hz</span>
            </div>

            <div className="p5r-stat-eq">
              {EQ_BANDS.map((band, idx) => (
                <div key={band.key} className="p5r-srow">
                  <span className="p5r-sl">{band.label}</span>
                  <span
                    ref={(el) => {
                      eqValRefs.current[idx] = el;
                    }}
                    className="p5r-sv"
                  >
                    00
                  </span>
                  <div className="p5r-sb">
                    <div
                      ref={(el) => {
                        eqBarRefs.current[idx] = el;
                      }}
                      className="p5r-sb-fill"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="p5r-note">
            <strong>
              CALLING CARD NOTE · {activeTrack.moodLabel}
            </strong>
            <p>{activeTrack.context}</p>
            {audioError && <div className="p5r-note-error">{audioError}</div>}
          </section>

          <section className="p5r-quick-list" aria-label="Pilih Kaset Persona 5 Royal">
            {p5rTracks.map((track) => {
              const isNow = activeTrack.id === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  className={`p5r-qt ${isNow ? 'p5r-qt--now' : ''}`}
                  onClick={() => {
                    sfxEngine.playSelect('p5r');
                    playTrack(track.id, false);
                  }}
                  aria-current={isNow ? 'true' : undefined}
                >
                  <span className="p5r-qt-name">
                    0{track.trackNumber} · {track.title}
                  </span>
                  <span className="p5r-qt-meta">
                    {isNow ? (isPlaying ? 'PLAYING' : 'PAUSED') : formatTime(track.durationSec)}
                  </span>
                </button>
              );
            })}
          </section>
        </aside>
      </main>

      {/* Bottom Keyboard Shortcuts */}
      <footer className="p5r-hint" aria-hidden="true">
        <span>
          <kbd>Space</kbd>Play / Pause
        </span>
        <span>
          <kbd>◀ ▶</kbd>Ganti Kaset
        </span>
        <span>
          <kbd>1</kbd>
          <kbd>2</kbd>
          <kbd>3</kbd>Ganti Tema
        </span>
        <span>
          <kbd>Esc</kbd>Kembali
        </span>
      </footer>
    </div>
  );
}
