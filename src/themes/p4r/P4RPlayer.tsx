import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import './p4r.css';

gsap.registerPlugin(useGSAP);

const RAINBOW_BAR_COLORS = [
  '#F4AF0A',
  '#FEF63A',
  '#33EE10',
  '#27B0EF',
  '#CB022D',
  '#F4AF0A',
  '#FEF63A',
  '#CB022D',
  '#6D5BE8',
  '#FEF63A',
  '#33EE10',
  '#27B0EF',
  '#F4AF0A',
  '#CB022D',
  '#FEF63A',
  '#6D5BE8',
  '#33EE10',
  '#27B0EF',
  '#F4AF0A',
  '#CB022D',
] as const;

const STATIC_BURST_MS = 180;
const p4rPlayerDurationCache = new Map<string, number>();

function useChannelDurations(tracks: readonly Track[]): Record<string, number> {
  const [durations, setDurations] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    tracks.forEach((t) => {
      const cached = p4rPlayerDurationCache.get(t.id);
      if (cached !== undefined) init[t.id] = cached;
    });
    return init;
  });

  useEffect(() => {
    let cancelled = false;
    const loaders: HTMLAudioElement[] = [];

    tracks.forEach((track) => {
      if (p4rPlayerDurationCache.has(track.id)) return;
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.src = getTrackAudioUrl(track);
      const onLoaded = () => {
        if (cancelled) return;
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          p4rPlayerDurationCache.set(track.id, probe.duration);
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

function FlowerIcon({
  size = 16,
  petalFill = '#FEF63A',
  centerFill = '#CB022D',
}: {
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

export function P4RPlayer() {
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
    addToQueue,
    setQueueOpen,
    setAboutOpen,
    setSettingsOpen,
    sfxMuted,
    toggleSfxMuted,
    reducedMotion,
    navigateWithTransition,
  } = useAppStore();

  const p4Tracks = useMemo(() => getTracksByTheme('p4r'), []);
  const durations = useChannelDurations(p4Tracks);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const crtScreenRef = useRef<HTMLDivElement>(null);
  const chKnobBarRef = useRef<HTMLDivElement>(null);
  const bgMonitorLeftRef = useRef<SVGGElement>(null);
  const bgMonitorRightRef = useRef<SVGGElement>(null);

  const channelAngleRef = useRef<number>(-28);
  const staticUntilRef = useRef<number>(0);
  const staticRafRef = useRef<number | null>(null);
  const lastStaticSfxAtRef = useRef<number>(0);
  const prevTrackIdRef = useRef<string>(activeTrack.id);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const [osdFlashKey, setOsdFlashKey] = useState<number>(0);
  const [draggingSeekPct, setDraggingSeekPct] = useState<number | null>(null);
  const [queueAddedFlash, setQueueAddedFlash] = useState<boolean>(false);

  const volDragRef = useRef<{ active: boolean; startY: number; startVol: number }>({
    active: false,
    startY: 0,
    startVol: 0.8,
  });

  const { contextSafe } = useGSAP({ scope: rootRef });

  // Animate SALURAN rotary knob cleanly with GSAP spring
  const rotateChannelKnob = contextSafe((direction: 1 | -1) => {
    channelAngleRef.current += direction * 36;
    if (!chKnobBarRef.current) return;
    if (reducedMotionRef.current) {
      gsap.set(chKnobBarRef.current, { rotation: channelAngleRef.current });
      return;
    }
    gsap.to(chKnobBarRef.current, {
      rotation: channelAngleRef.current,
      duration: 0.22,
      ease: 'back.out(1.7)',
      overwrite: true,
    });
  });

  // Draw one frame of the CRT screen (Rings + Oscilloscope + 20 Rainbow Bars + Static Snow Burst)
  const drawCrtFrame = useCallback((frame: BeatFrame, nowMs: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    if (width <= 4 || height <= 4) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const reduced = reducedMotionRef.current;

    // 1. Check active 180ms Channel Switch Static Snow Burst
    const staticRemaining = staticUntilRef.current - nowMs;
    if (staticRemaining > 0) {
      const intensity = Math.min(1, staticRemaining / STATIC_BURST_MS + 0.25);

      if (reduced) {
        // Gentle static snap in reduced motion (no harsh flashing)
        ctx.fillStyle = `rgba(220, 224, 218, ${0.42 * intensity})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
        return;
      }

      // Authentic retro CRT white/gray TV snow burst
      ctx.fillStyle = `rgba(26, 26, 28, ${0.88 * intensity})`;
      ctx.fillRect(0, 0, width, height);

      const cellW = Math.max(4, Math.floor(width / 82));
      const cellH = Math.max(3, Math.floor(height / 58));
      for (let y = 0; y < height; y += cellH) {
        const bandBoost = Math.random() < 0.14 ? 70 : 0;
        for (let x = 0; x < width; x += cellW) {
          const v = Math.min(255, Math.floor(Math.random() * 235 + bandBoost));
          ctx.fillStyle = `rgba(${v}, ${v}, ${Math.min(255, v + 6)}, ${0.9 * intensity})`;
          ctx.fillRect(x, y, cellW, cellH);
        }
      }

      // Horizontal CRT sync tear streaks
      const tearCount = 4;
      for (let i = 0; i < tearCount; i += 1) {
        const ty = Math.random() * height;
        const th = 2 + Math.random() * 8;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.78 * intensity})`;
        ctx.fillRect(0, ty, width, th);
      }

      ctx.restore();
      return;
    }

    // Visual zone geometry (above lower-third chyron & below top OSD)
    const isCompact = height < 270;
    const vizTop = isCompact ? height * 0.18 : height * 0.16;
    const vizBottom = isCompact ? height * 0.72 : height * 0.75;
    const vizHeight = Math.max(64, vizBottom - vizTop);
    const cx = width * 0.5;
    const cy = vizTop + vizHeight * (isCompact ? 0.48 : 0.45);

    const sub = frame.sub;
    const bass = frame.bass;
    const energy = frame.energy;
    const onsetBoost = frame.onset ? 1 : 0;

    // 2. Concentric Midnight Channel Radar Rings (red / gold / yellow / white)
    const ringScaleSub = reduced ? 1 : 1 + sub * 0.14 + onsetBoost * 0.04;
    const ringScaleBass = reduced ? 1 : 1 + bass * 0.18 + onsetBoost * 0.05;
    const standbyFade = frame.isPlaying || energy > 0.01 ? 1 : 0.32;

    const rings: ReadonlyArray<{
      rx: number;
      ry: number;
      scale: number;
      color: string;
      lineWidth: number;
      alpha: number;
    }> = [
      {
        rx: width * 0.41,
        ry: vizHeight * 0.41,
        scale: ringScaleSub,
        color: '#CB022D',
        lineWidth: isCompact ? 6 : 10,
        alpha: (0.42 + sub * 0.42) * standbyFade,
      },
      {
        rx: width * 0.32,
        ry: vizHeight * 0.315,
        scale: ringScaleBass,
        color: '#F4AF0A',
        lineWidth: isCompact ? 4.5 : 7,
        alpha: (0.52 + bass * 0.42) * standbyFade,
      },
      {
        rx: width * 0.225,
        ry: vizHeight * 0.22,
        scale: reduced ? 1 : 1 + bass * 0.22,
        color: '#FEF63A',
        lineWidth: isCompact ? 3.5 : 5,
        alpha: (0.62 + energy * 0.35) * standbyFade,
      },
      {
        rx: width * 0.125,
        ry: vizHeight * 0.12,
        scale: reduced ? 1 : 1 + (bass * 0.25 + frame.punch * 0.12),
        color: '#FFFFFF',
        lineWidth: isCompact ? 2 : 3,
        alpha: (0.48 + (frame.punch + onsetBoost * 0.3) * 0.45) * standbyFade,
      },
    ];

    rings.forEach((ring) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, ring.rx * ring.scale, ring.ry * ring.scale, 0, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = Math.min(1, ring.alpha);
      ctx.lineWidth = ring.lineWidth;
      ctx.stroke();
    });

    // 3. 20 Vibrant Persona 4 Rainbow Phosphor Spectrum Bars (from real frame.bars)
    const barCount = RAINBOW_BAR_COLORS.length;
    const barAreaW = width * 0.84;
    const barStartX = (width - barAreaW) * 0.5;
    const slotW = barAreaW / barCount;
    const barW = Math.max(4, slotW * 0.68);
    const barMaxH = vizHeight * (isCompact ? 0.34 : 0.44);
    const barBaseY = vizBottom;

    for (let i = 0; i < barCount; i += 1) {
      // Map 20 bars evenly across the 32 log-spaced AudioEngine bins (emphasis on low-to-upper bands)
      const binPos = (i / (barCount - 1)) * 28;
      const binLo = Math.floor(binPos);
      const binHi = Math.min(31, binLo + 1);
      const frac = binPos - binLo;
      const val =
        (frame.bars[binLo] ?? 0) * (1 - frac) + (frame.bars[binHi] ?? 0) * frac;

      if (val <= 0.004) continue;

      const barH = Math.max(2, val * barMaxH);
      const bx = barStartX + i * slotW + (slotW - barW) * 0.5;
      const by = barBaseY - barH;

      ctx.globalAlpha = 0.88 + val * 0.12;
      ctx.fillStyle = RAINBOW_BAR_COLORS[i];
      ctx.fillRect(bx, by, barW, barH);

      // Subtle CRT phosphor cap highlight
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(bx, by, barW, 2);
    }

    // 4. Live Phosphor Time-Domain Oscilloscope Waveform with Chromatic Split
    const wave = frame.waveform;
    const pts = wave.length;
    const waveLeft = width * 0.05;
    const waveW = width * 0.9;
    const waveAmp = vizHeight * (isCompact ? 0.32 : 0.38);

    const drawWaveformPass = (
      offsetX: number,
      strokeStyle: string,
      lineWidth: number,
      alpha: number
    ) => {
      ctx.beginPath();
      for (let i = 0; i < pts; i += 1) {
        const t = i / (pts - 1);
        // Taper ends smoothly like a CRT oscilloscope beam
        const env = Math.sin(t * Math.PI);
        const sample = reduced ? wave[i] * 0.25 : wave[i];
        const x = waveLeft + t * waveW + offsetX;
        const y = cy + sample * waveAmp * (0.25 + 0.75 * env);
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.globalAlpha = alpha;
      ctx.stroke();
    };

    const chromaSplit = reduced ? 0 : 1.8 + bass * 6.4 + onsetBoost * 2.5;
    const waveAlpha = frame.isPlaying || energy > 0.01 ? 0.96 : 0.35;

    if (chromaSplit > 0.2) {
      drawWaveformPass(-chromaSplit, '#FF29B8', isCompact ? 1.8 : 2.4, 0.65 * waveAlpha);
      drawWaveformPass(chromaSplit, '#27B0EF', isCompact ? 1.8 : 2.4, 0.65 * waveAlpha);
    }
    drawWaveformPass(0, '#FEF63A', isCompact ? 3 : 4.6, waveAlpha);

    // Subtle ambient pulse on background silhouette CRT monitors (direct DOM, zero re-renders)
    if (!reduced) {
      const monitorOpacity = (0.68 + bass * 0.3).toFixed(3);
      if (bgMonitorLeftRef.current) {
        bgMonitorLeftRef.current.style.opacity = monitorOpacity;
      }
      if (bgMonitorRightRef.current) {
        bgMonitorRightRef.current.style.opacity = (0.64 + sub * 0.32).toFixed(3);
      }
    }

    ctx.restore();
  }, []);

  // Trigger unmistakable 180ms full-CRT TV static snow burst + SFX + OSD flash
  const triggerChannelStatic = useCallback(
    (direction: 1 | -1 = 1) => {
      const now = performance.now();
      staticUntilRef.current = now + STATIC_BURST_MS;
      setOsdFlashKey((k) => k + 1);
      rotateChannelKnob(direction);

      // Deduplicate SFX within 90ms so direct click + trackId effect never double-fire
      if (now - lastStaticSfxAtRef.current > 90) {
        lastStaticSfxAtRef.current = now;
        sfxEngine.playStaticBurst(STATIC_BURST_MS);
      }

      // Dedicated short rAF loop so static snow renders smoothly even when audio is paused
      if (staticRafRef.current !== null) {
        window.cancelAnimationFrame(staticRafRef.current);
      }
      const stepStatic = (ts: number) => {
        drawCrtFrame(audioEngine.getLatestBeat(), ts);
        if (ts < staticUntilRef.current + 32) {
          staticRafRef.current = window.requestAnimationFrame(stepStatic);
        } else {
          staticRafRef.current = null;
          drawCrtFrame(audioEngine.getLatestBeat(), performance.now());
        }
      };
      staticRafRef.current = window.requestAnimationFrame(stepStatic);
    },
    [drawCrtFrame, rotateChannelKnob]
  );

  // Detect external track changes while mounted (e.g. keyboard ArrowLeft/ArrowRight or auto-next)
  useEffect(() => {
    if (prevTrackIdRef.current !== activeTrack.id) {
      const prevIdx = p4Tracks.findIndex((t) => t.id === prevTrackIdRef.current);
      const nextIdx = p4Tracks.findIndex((t) => t.id === activeTrack.id);
      const dir: 1 | -1 = prevIdx >= 0 && nextIdx >= 0 && nextIdx < prevIdx ? -1 : 1;
      prevTrackIdRef.current = activeTrack.id;
      triggerChannelStatic(dir);
    }
  }, [activeTrack.id, p4Tracks, triggerChannelStatic]);

  // Keep canvas crisp at devicePixelRatio via ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    const screen = crtScreenRef.current;
    if (!canvas || !screen) return;

    const syncSize = () => {
      const rect = screen.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      drawCrtFrame(audioEngine.getLatestBeat(), performance.now());
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(screen);
    return () => ro.disconnect();
  }, [drawCrtFrame]);

  // Subscribe DIRECTLY to AudioEngine 60fps beat stream (zero React re-renders per frame!)
  useEffect(() => {
    const unsub = audioEngine.subscribeBeat((frame) => {
      drawCrtFrame(frame, performance.now());
    });
    return () => {
      unsub();
      if (staticRafRef.current !== null) {
        window.cancelAnimationFrame(staticRafRef.current);
        staticRafRef.current = null;
      }
    };
  }, [drawCrtFrame]);

  // Redraw CRT immediately when reducedMotion setting toggles while paused
  useEffect(() => {
    drawCrtFrame(audioEngine.getLatestBeat(), performance.now());
  }, [reducedMotion, drawCrtFrame]);

  // Clear "+ Antrean" micro-confirmation badge
  useEffect(() => {
    if (!queueAddedFlash) return;
    const timer = window.setTimeout(() => setQueueAddedFlash(false), 1100);
    return () => window.clearTimeout(timer);
  }, [queueAddedFlash]);

  // Progress seek bar drag & click handlers
  const computeSeekFromPointer = (clientX: number, targetEl: HTMLElement): number => {
    const rect = targetEl.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handleSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pct = computeSeekFromPointer(e.clientX, e.currentTarget);
    setDraggingSeekPct(pct);
    seek(pct * duration);
  };

  const handleSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingSeekPct === null || duration <= 0) return;
    const pct = computeSeekFromPointer(e.clientX, e.currentTarget);
    setDraggingSeekPct(pct);
    seek(pct * duration);
  };

  const handleSeekPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingSeekPct === null) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingSeekPct(null);
  };

  const handleSeekKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      seek(Math.min(duration, currentTime + 5));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      seek(Math.max(0, currentTime - 5));
    }
  };

  // Interactive VOLUME rotary knob drag + wheel + keyboard
  const handleVolPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    volDragRef.current = {
      active: true,
      startY: e.clientY,
      startVol: muted ? 0 : volume,
    };
  };

  const handleVolPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!volDragRef.current.active) return;
    const deltaY = volDragRef.current.startY - e.clientY;
    const nextVol = Math.max(0, Math.min(1, volDragRef.current.startVol + deltaY / 130));
    setVolume(nextVol);
  };

  const handleVolPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!volDragRef.current.active) return;
    volDragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleVolWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.05 : -0.05;
    setVolume(Math.max(0, Math.min(1, (muted ? 0 : volume) + step)));
  };

  const handleVolKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      setVolume(Math.min(1, (muted ? 0 : volume) + 0.05));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      setVolume(Math.max(0, (muted ? 0 : volume) - 0.05));
    }
  };

  const handleChannelPrev = () => {
    triggerChannelStatic(-1);
    prevTrack();
  };

  const handleChannelNext = () => {
    triggerChannelStatic(1);
    nextTrack();
  };

  const handleSelectGuideChannel = (track: Track) => {
    if (track.id === playingTrackId) {
      if (!isPlaying) {
        sfxEngine.playSelect('p4r');
        togglePlay();
      }
      return;
    }
    const curIdx = p4Tracks.findIndex((t) => t.id === activeTrack.id);
    const nextIdx = p4Tracks.findIndex((t) => t.id === track.id);
    const dir: 1 | -1 = curIdx >= 0 && nextIdx < curIdx ? -1 : 1;
    prevTrackIdRef.current = track.id;
    triggerChannelStatic(dir);
    playTrack(track.id, false);
  };

  const handleTogglePlay = () => {
    sfxEngine.playSelect('p4r');
    togglePlay();
  };

  const progressRatio =
    draggingSeekPct !== null
      ? draggingSeekPct
      : duration > 0
        ? Math.max(0, Math.min(1, currentTime / duration))
        : 0;

  const effectiveVol = muted ? 0 : volume;
  const volPercent = Math.round(effectiveVol * 100);
  const volKnobAngle = -135 + effectiveVol * 270;

  const channelCodeDash = activeTrack.channelCode.replace(' ', '-');
  const activeIsFav = isFavorite(activeTrack.id);
  const showStandby = !isPlaying && !isLoadingAudio && !audioError;

  const repeatLabel = repeat === 'one' ? 'ULANG 1' : 'ULANG';

  const formatGuideDuration = (track: Track): string => {
    if (playingTrackId === track.id && duration > 0) {
      return formatTime(duration);
    }
    const cached = durations[track.id];
    return cached && cached > 0 ? formatTime(cached) : '--:--';
  };

  return (
    <div
      ref={rootRef}
      className="p4r-player"
      data-view="p4r-player"
      aria-label="Persona 4 Revival — TV CRT Midnight Channel Player"
    >
      {/* Surreal Golden Midnight Channel Studio Backdrop */}
      <div className="p4r-studio" aria-hidden="true" />

      <svg
        className="p4r-studio-svg"
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        aria-hidden="true"
      >
        {/* Overhead truss beams */}
        <g stroke="#2B1B09" strokeWidth="4" opacity="0.65">
          <line x1="0" y1="68" x2="1140" y2="68" />
          <line x1="0" y1="112" x2="1140" y2="112" />
          <path d="M0 68 L44 112 L88 68 L132 112 L176 68 L220 112 L264 68 L308 112 L352 68 L396 112 L440 68 L484 112 L528 68 L572 112 L616 68 L660 112 L704 68 L748 112 L792 68 L836 112 L880 68 L924 112 L968 68 L1012 112" />
          <line x1="120" y1="0" x2="120" y2="820" />
          <line x1="158" y1="0" x2="158" y2="820" />
        </g>
        {/* Stage spotlights */}
        <polygon points="290,95 150,520 430,520" fill="#FDF148" opacity="0.08" />
        <polygon points="620,95 450,540 810,540" fill="#FDF148" opacity="0.1" />
        {/* Stacked background silhouette CRT monitors (subtle bass pulse via ref!) */}
        <g ref={bgMonitorLeftRef} opacity="0.72">
          <g transform="translate(8,520) rotate(-8)">
            <rect width="170" height="122" rx="10" fill="#2A190B" stroke="#140B04" strokeWidth="3" />
            <rect x="14" y="14" width="114" height="94" rx="14" fill="#9E1B1B" />
            <circle cx="71" cy="61" r="34" stroke="#FF4A3A" strokeWidth="6" fill="none" />
            <circle cx="71" cy="61" r="16" stroke="#FEF63A" strokeWidth="4" fill="none" />
          </g>
        </g>
        <g ref={bgMonitorRightRef} opacity="0.7">
          <g transform="translate(870,98) rotate(9)">
            <rect width="180" height="128" rx="10" fill="#2A190B" stroke="#140B04" strokeWidth="3" />
            <rect x="14" y="14" width="122" height="98" rx="14" fill="#E6C635" opacity="0.75" />
          </g>
        </g>
        {/* Snaking black studio cables on floor */}
        <path
          d="M -20 790 C 180 740, 290 860, 560 808 C 780 765, 920 845, 1140 815"
          stroke="#120A04"
          strokeWidth="9"
        />
        <path
          d="M 40 855 C 240 810, 420 880, 680 835 C 880 802, 990 870, 1120 860"
          stroke="#1A0E06"
          strokeWidth="6"
        />
      </svg>

      {/* Film Grain */}
      <div
        className="p4r-grain"
        style={{ backgroundImage: `url(${assetUrl(ASSETS.grain)})` }}
        aria-hidden="true"
      />

      {/* Top HUD */}
      <header className="p4r-player-topbar">
        <div className="p4r-nav-left">
          <button
            type="button"
            className="p4r-btn p4r-btn-press"
            onClick={() => {
              sfxEngine.playBack('p4r');
              navigateWithTransition('landing', 'p4r');
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M15.5 4.5 7 12l8.5 7.5V4.5Z" />
            </svg>
            <span>
              <span className="p4r-nav-label-full">ESC · Daftar Saluran P4R</span>
              <span className="p4r-nav-label-short">Daftar</span>
            </span>
          </button>

          <button
            type="button"
            className="p4r-btn p4r-btn--solid p4r-btn-press"
            onClick={() => {
              sfxEngine.playSelect('p4r');
              navigateWithTransition('select', 'p4r');
            }}
          >
            <span className="p4r-nav-label-full">Ganti Tema (Musik Tetap Jalan)</span>
            <span className="p4r-nav-label-short">Tema</span>
          </button>
        </div>

        <div className="p4r-nav-right">
          <button
            type="button"
            className="p4r-btn p4r-btn--icon p4r-btn-press"
            aria-pressed={!sfxMuted}
            aria-label={sfxMuted ? 'Aktifkan bunyi menu SFX' : 'Bisukan bunyi menu SFX'}
            title={sfxMuted ? 'SFX Bisu' : 'SFX Aktif'}
            onClick={() => {
              toggleSfxMuted();
              if (sfxMuted) {
                window.setTimeout(() => sfxEngine.playHover('p4r'), 20);
              }
            }}
          >
            {sfxMuted ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M11 5 6 9H2v6h4l5 4V5Z" fill="currentColor" stroke="none" />
                <path d="m22 9-6 6M16 9l6 6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M3 9v6h4l5 4V5L7 9H3Zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4Z" />
              </svg>
            )}
          </button>

          <button
            type="button"
            className="p4r-btn p4r-btn--icon p4r-btn-press"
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
            className="p4r-btn p4r-btn--icon p4r-btn-press"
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
        </div>
      </header>

      {/* Left Studio Stage: Hero Retro Wood-Grain CRT Television */}
      <main className="p4r-studio-col">
        <section className="p4r-tv-stage" aria-label="TV CRT Persona 4 Revival">
          {/* V-Shaped Rabbit-Ear Antenna */}
          <svg className="p4r-antenna" viewBox="0 0 360 96" fill="none" aria-hidden="true">
            <line
              x1="180"
              y1="92"
              x2="66"
              y2="10"
              stroke="#C8C1B4"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <line
              x1="180"
              y1="92"
              x2="294"
              y2="14"
              stroke="#C8C1B4"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="66" cy="10" r="7" fill="#FEF63A" stroke="#241105" strokeWidth="2" />
            <circle cx="294" cy="14" r="7" fill="#FEF63A" stroke="#241105" strokeWidth="2" />
            <ellipse cx="180" cy="90" rx="30" ry="10" fill="#2A241E" stroke="#120D0A" strokeWidth="2" />
          </svg>

          <div className="p4r-tv-cabinet">
            {/* Curved CRT Bezel & Glass Screen */}
            <div className="p4r-crt-bezel">
              <div
                ref={crtScreenRef}
                className={`p4r-crt-screen${showStandby ? ' p4r-crt-screen--standby' : ''}`}
              >
                <div className="p4r-mc-glow" aria-hidden="true" />

                {/* 60fps Live Audio-Reactive Canvas (Rings + Oscilloscope + 20 Rainbow Bars + Static Snow) */}
                <canvas
                  ref={canvasRef}
                  className="p4r-crt-canvas"
                  aria-hidden="true"
                />

                {/* Top Broadcast OSD + Real P4R Corner Bug */}
                <div className="p4r-crt-osd">
                  <div>
                    <div
                      key={osdFlashKey}
                      className={`p4r-osd-ch p4r-osd-ch--flash${showStandby ? ' p4r-osd-ch--standby' : ''}`}
                    >
                      {isPlaying
                        ? `${channelCodeDash} · STEREO · ON AIR`
                        : isLoadingAudio
                          ? `${channelCodeDash} · TUNING...`
                          : `${channelCodeDash} · STANDBY · PAUSED`}
                    </div>
                    <div className="p4r-osd-sub">
                      {isPlaying
                        ? 'MIDNIGHT CHANNEL · BASS SYNC AKTIF'
                        : 'MIDNIGHT CHANNEL · SIARAN SIAGA'}
                    </div>
                  </div>
                  <img
                    className="p4r-crt-bug"
                    src={assetUrl(ASSETS.logos.p4rClean)}
                    alt="Persona 4 Revival"
                  />
                </div>

                {/* Standby Overlay when Paused */}
                <div
                  className={`p4r-standby-veil${showStandby ? ' p4r-standby-veil--visible' : ''}`}
                  aria-hidden={!showStandby}
                >
                  <div className="p4r-standby-badge">STANDBY · PAUSED</div>
                </div>

                {/* Honest Offline Audio Error Notice (if MP3 missing) */}
                {audioError && (
                  <div className="p4r-error-banner" role="alert">
                    <strong>NO SIGNAL · AUDIO LOKAL</strong>
                    <span>{audioError}</span>
                  </div>
                )}

                {/* Broadcast Lower-Third Chyron + Interactive Scrubber */}
                <div className="p4r-crt-lower">
                  <div className="p4r-crt-ttl">{activeTrack.title}</div>
                  <div className="p4r-crt-art">{activeTrack.artist}</div>
                  <div className="p4r-crt-prog-row">
                    <span>{formatTime(draggingSeekPct !== null ? draggingSeekPct * duration : currentTime)}</span>

                    <div
                      className="p4r-seek-hit"
                      role="slider"
                      tabIndex={0}
                      aria-label="Progres pemutaran lagu"
                      aria-valuemin={0}
                      aria-valuemax={Math.max(1, Math.floor(duration))}
                      aria-valuenow={Math.floor(currentTime)}
                      aria-valuetext={`${formatTime(currentTime)} dari ${formatTime(duration)}`}
                      onPointerDown={handleSeekPointerDown}
                      onPointerMove={handleSeekPointerMove}
                      onPointerUp={handleSeekPointerUp}
                      onPointerCancel={handleSeekPointerUp}
                      onKeyDown={handleSeekKeyDown}
                    >
                      <div className="p4r-seek-track">
                        <div
                          className="p4r-seek-fill"
                          style={{ transform: `scaleX(${progressRatio})` }}
                        />
                        <div
                          className="p4r-seek-thumb"
                          style={{ left: `${progressRatio * 100}%` }}
                        />
                      </div>
                    </div>

                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                <div
                  className="p4r-crt-noise"
                  style={{ backgroundImage: `url(${assetUrl(ASSETS.noise)})` }}
                  aria-hidden="true"
                />
                <div className="p4r-scanlines" aria-hidden="true" />
                <div className="p4r-crt-glass" aria-hidden="true" />
              </div>
            </div>

            {/* Right: Physical TV Front Control Panel (Desktop) */}
            <div className="p4r-tv-panel" aria-label="Panel kontrol fisik TV CRT">
              <div className="p4r-brand-plate">JUNES · CRT-04R</div>

              {/* BIG PLAY / PAUSE TV POWER BUTTON */}
              <div className="p4r-tv-play-box">
                <button
                  type="button"
                  className="p4r-tv-play-btn p4r-btn-press"
                  aria-label={isPlaying ? 'Jeda siaran TV' : 'Putar siaran TV'}
                  onClick={handleTogglePlay}
                >
                  {isPlaying ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="#0A0909" aria-hidden="true">
                      <rect x="5.5" y="4" width="4.8" height="16" />
                      <rect x="13.7" y="4" width="4.8" height="16" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="#0A0909" aria-hidden="true">
                      <path d="M6 4.5 19.5 12 6 19.5V4.5Z" />
                    </svg>
                  )}
                  <span>{isPlaying ? 'PAUSE TV' : 'PLAY TV'}</span>
                </button>

                <div className={`p4r-led-row${!isPlaying ? ' p4r-led-row--paused' : ''}`}>
                  <i className={`p4r-led${!isPlaying ? ' p4r-led--paused' : ''}`} aria-hidden="true" />
                  <span>{isPlaying ? 'SIARAN AKTIF · POWER ON' : 'STANDBY · POWER PAUSED'}</span>
                </div>
              </div>

              {/* Rotary Knobs: SALURAN + VOLUME */}
              <div className="p4r-knobs">
                <div className="p4r-knob-unit">
                  <div className="p4r-knob-lbl">SALURAN (GANTI LAGU)</div>
                  <button
                    type="button"
                    className="p4r-knob p4r-btn-press"
                    aria-label="Putar kenop saluran ke lagu berikutnya"
                    title="Klik untuk ganti saluran berikutnya"
                    onClick={handleChannelNext}
                  >
                    <div
                      ref={chKnobBarRef}
                      className="p4r-knob-bar"
                      style={{ transform: `rotate(${channelAngleRef.current}deg)` }}
                    />
                  </button>
                  <div className="p4r-ch-arrows">
                    <button
                      type="button"
                      className="p4r-ch-step p4r-btn-press"
                      aria-label="Saluran sebelumnya"
                      onClick={handleChannelPrev}
                    >
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M16 4 6 12l10 8V4Z" />
                      </svg>
                      <span>CH-</span>
                    </button>
                    <button
                      type="button"
                      className="p4r-ch-step p4r-btn-press"
                      aria-label="Saluran berikutnya"
                      onClick={handleChannelNext}
                    >
                      <span>CH+</span>
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M8 4 18 12 8 20V4Z" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="p4r-knob-unit">
                  <div className="p4r-knob-lbl">
                    {muted ? 'VOLUME · BISU' : `VOLUME · ${volPercent}%`}
                  </div>
                  <div className="p4r-vol-control-row">
                    <button
                      type="button"
                      className="p4r-vol-step p4r-btn-press"
                      aria-label="Kurangi volume"
                      onClick={() => {
                        sfxEngine.playHover('p4r');
                        setVolume(Math.max(0, effectiveVol - 0.1));
                      }}
                    >
                      -
                    </button>

                    <div
                      className="p4r-knob p4r-knob--sm"
                      role="slider"
                      tabIndex={0}
                      aria-label="Kenop volume TV"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={volPercent}
                      title="Seret atas/bawah atau gulir untuk atur volume"
                      onPointerDown={handleVolPointerDown}
                      onPointerMove={handleVolPointerMove}
                      onPointerUp={handleVolPointerUp}
                      onPointerCancel={handleVolPointerUp}
                      onWheel={handleVolWheel}
                      onKeyDown={handleVolKeyDown}
                    >
                      <div
                        className="p4r-knob-bar"
                        style={{ transform: `rotate(${volKnobAngle}deg)` }}
                      />
                    </div>

                    <button
                      type="button"
                      className="p4r-vol-step p4r-btn-press"
                      aria-label="Naikkan volume"
                      onClick={() => {
                        sfxEngine.playHover('p4r');
                        setVolume(Math.min(1, effectiveVol + 0.1));
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Push Buttons: ACAK / ULANG / BISU */}
              <div className="p4r-push-row">
                <button
                  type="button"
                  className={`p4r-push p4r-btn-press${shuffle ? ' p4r-push--active' : ''}`}
                  aria-pressed={shuffle}
                  onClick={() => {
                    sfxEngine.playHover('p4r');
                    toggleShuffle();
                  }}
                >
                  ACAK
                </button>
                <button
                  type="button"
                  className={`p4r-push p4r-btn-press${repeat !== 'off' ? ' p4r-push--active' : ''}`}
                  aria-pressed={repeat !== 'off'}
                  onClick={() => {
                    sfxEngine.playHover('p4r');
                    cycleRepeat();
                  }}
                >
                  {repeatLabel}
                </button>
                <button
                  type="button"
                  className={`p4r-push p4r-btn-press${muted ? ' p4r-push--active' : ''}`}
                  aria-pressed={muted}
                  onClick={() => {
                    sfxEngine.playHover('p4r');
                    toggleMute();
                  }}
                >
                  BISU
                </button>
              </div>

              {/* Retro Speaker Grille */}
              <div className="p4r-grille" aria-hidden="true" />
            </div>
          </div>

          {/* Mobile / Tablet Thumb Control Deck (>= 54px targets matching 08-mobile.png Phone 3) */}
          <div className="p4r-mobile-deck" aria-label="Kontrol sentuh TV">
            <div className="p4r-crt-prog-row">
              <span>{formatTime(draggingSeekPct !== null ? draggingSeekPct * duration : currentTime)}</span>
              <div
                className="p4r-seek-hit"
                role="slider"
                tabIndex={0}
                aria-label="Progres lagu mobile"
                aria-valuemin={0}
                aria-valuemax={Math.max(1, Math.floor(duration))}
                aria-valuenow={Math.floor(currentTime)}
                onPointerDown={handleSeekPointerDown}
                onPointerMove={handleSeekPointerMove}
                onPointerUp={handleSeekPointerUp}
                onPointerCancel={handleSeekPointerUp}
                onKeyDown={handleSeekKeyDown}
              >
                <div className="p4r-seek-track">
                  <div
                    className="p4r-seek-fill"
                    style={{ transform: `scaleX(${progressRatio})` }}
                  />
                  <div
                    className="p4r-seek-thumb"
                    style={{ left: `${progressRatio * 100}%` }}
                  />
                </div>
              </div>
              <span>{formatTime(duration)}</span>
            </div>

            <div className="p4r-mobile-transport">
              <button
                type="button"
                className="p4r-mobile-btn p4r-btn-press"
                aria-label="Saluran sebelumnya"
                onClick={handleChannelPrev}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M16 4 6 12l10 8V4Z" />
                </svg>
                <span>CH-</span>
              </button>

              <button
                type="button"
                className="p4r-mobile-btn p4r-mobile-btn--play p4r-btn-press"
                aria-label={isPlaying ? 'Jeda TV' : 'Putar TV'}
                onClick={handleTogglePlay}
              >
                {isPlaying ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="#0A0909" aria-hidden="true">
                    <rect x="5.5" y="4" width="4.8" height="16" />
                    <rect x="13.7" y="4" width="4.8" height="16" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="#0A0909" aria-hidden="true">
                    <path d="M6 4.5 19.5 12 6 19.5V4.5Z" />
                  </svg>
                )}
                <span>{isPlaying ? 'PAUSE TV' : 'PLAY TV'}</span>
              </button>

              <button
                type="button"
                className="p4r-mobile-btn p4r-btn-press"
                aria-label="Saluran berikutnya"
                onClick={handleChannelNext}
              >
                <span>CH+</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 4 18 12 8 20V4Z" />
                </svg>
              </button>
            </div>

            <div className="p4r-mobile-secondary">
              <button
                type="button"
                className={`p4r-mobile-mini p4r-btn-press${shuffle ? ' p4r-mobile-mini--active' : ''}`}
                aria-pressed={shuffle}
                onClick={() => {
                  sfxEngine.playHover('p4r');
                  toggleShuffle();
                }}
              >
                ACAK
              </button>
              <button
                type="button"
                className={`p4r-mobile-mini p4r-btn-press${repeat !== 'off' ? ' p4r-mobile-mini--active' : ''}`}
                aria-pressed={repeat !== 'off'}
                onClick={() => {
                  sfxEngine.playHover('p4r');
                  cycleRepeat();
                }}
              >
                {repeatLabel}
              </button>
              <button
                type="button"
                className={`p4r-mobile-mini p4r-btn-press${muted ? ' p4r-mobile-mini--active' : ''}`}
                aria-pressed={muted}
                onClick={() => {
                  sfxEngine.playHover('p4r');
                  toggleMute();
                }}
              >
                BISU
              </button>
              <button
                type="button"
                className="p4r-mobile-mini p4r-btn-press"
                aria-label="Kurangi volume"
                onClick={() => setVolume(Math.max(0, effectiveVol - 0.15))}
              >
                VOL-
              </button>
              <button
                type="button"
                className="p4r-mobile-mini p4r-btn-press"
                aria-label="Naikkan volume"
                onClick={() => setVolume(Math.min(1, effectiveVol + 0.15))}
              >
                VOL+
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Right Sidebar: Pop-Yellow TV Guide with Rainbow Stripes */}
      <aside className="p4r-guide" aria-label="Panduan saluran TV">
        <div className="p4r-rainbow-edge" aria-hidden="true" />
        <div className="p4r-guide-inner">
          <h2 className="p4r-guide-h">TV Guide</h2>

          <div className="p4r-guide-note">
            <strong>
              {activeTrack.channelCode} · {activeTrack.moodLabel.toUpperCase()}
            </strong>
            <span>{activeTrack.context}</span>
          </div>

          <div className="p4r-g-actions">
            <button
              type="button"
              className={`p4r-g-btn p4r-btn-press${activeIsFav ? ' p4r-g-btn--active' : ''}`}
              aria-pressed={activeIsFav}
              onClick={() => {
                sfxEngine.playHover('p4r');
                toggleFavorite(activeTrack.id);
              }}
            >
              <FlowerIcon
                size={15}
                petalFill={activeIsFav ? '#FEF63A' : '#0A0909'}
                centerFill="#CB022D"
              />
              <span>{activeIsFav ? 'Favorit' : 'Favorit'}</span>
            </button>

            <button
              type="button"
              className="p4r-g-btn p4r-btn-press"
              onClick={() => {
                sfxEngine.playHover('p4r');
                setQueueOpen(true);
              }}
            >
              Antrean ({queue.length})
            </button>

            <button
              type="button"
              className="p4r-g-btn p4r-g-btn--queue-add p4r-btn-press"
              aria-label="Tambah lagu ini ke antrean"
              title="Tambah lagu ini ke antrean"
              onClick={() => {
                sfxEngine.playHover('p4r');
                addToQueue(activeTrack.id);
                setQueueAddedFlash(true);
              }}
            >
              {queueAddedFlash ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>

          <div className="p4r-ch-list" role="list" aria-label="Daftar saluran Persona 4 Revival">
            {p4Tracks.map((track) => {
              const isCurrent = track.id === activeTrack.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  role="listitem"
                  className={`p4r-ch-item p4r-btn-press${isCurrent ? ' p4r-ch-item--now' : ''}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  onClick={() => handleSelectGuideChannel(track)}
                >
                  <span className="p4r-ch-item-left">
                    <span className="p4r-ch-num">{track.channelCode}</span>
                    <span className="p4r-ch-title">{track.title}</span>
                  </span>
                  <span className="p4r-ch-status">
                    {isCurrent
                      ? isPlaying
                        ? 'ON AIR'
                        : 'STANDBY'
                      : formatGuideDuration(track)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Bottom Keyboard Shortcuts Bar */}
      <footer className="p4r-player-hud-bot" aria-hidden="true">
        <span>
          <kbd>Space</kbd>Play / Pause TV
        </span>
        <span>
          <kbd>◀ ▶</kbd>Ganti Saluran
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

export default P4RPlayer;
