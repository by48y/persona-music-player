import { getTrackAudioUrl, getTrackById } from '../data/tracks';
import type { AudioStateSnapshot, BeatFrame, PersonaAudioDiagnostic } from '../types';

type BeatListener = (frame: BeatFrame) => void;
type StateListener = (state: AudioStateSnapshot) => void;
type EndedListener = (trackId: string) => void;

const FFT_SIZE = 2048;
const SMOOTHING = 0.78;
const BAR_COUNT = 32;
const WAVEFORM_POINTS = 64;
const ROLLING_WINDOW = 43;
const ONSET_RATIO = 1.32;
const ONSET_MIN_BASS = 0.22;
const ONSET_COOLDOWN_MS = 170;
const PEAK_DECAY_PER_FRAME = 0.996;
const PEAK_FLOOR = 0.15;
const PAUSE_DECAY_PER_FRAME = 0.84;
const PAUSE_WAVE_DECAY = 0.8;
const SNAP_ZERO_THRESHOLD = 0.005;

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

class AudioEngineImpl {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private freqData = new Uint8Array(FFT_SIZE / 2);
  private timeData = new Uint8Array(FFT_SIZE);

  private beatListeners = new Set<BeatListener>();
  private stateListeners = new Set<StateListener>();
  private endedListeners = new Set<EndedListener>();

  private state: AudioStateSnapshot = {
    trackId: null,
    isPlaying: false,
    isLoading: false,
    currentTime: 0,
    duration: 0,
    volume: 0.8,
    muted: false,
    error: null,
  };

  private beatFrame: BeatFrame = {
    sub: 0,
    bass: 0,
    punch: 0,
    mid: 0,
    high: 0,
    energy: 0,
    onset: false,
    bars: new Float32Array(BAR_COUNT),
    waveform: new Float32Array(WAVEFORM_POINTS),
    isPlaying: false,
    timestamp: 0,
  };

  // Adaptive peaks per band & spectrum
  private peakSub = 0.35;
  private peakBass = 0.35;
  private peakPunch = 0.35;
  private peakMid = 0.35;
  private peakHigh = 0.35;
  private peakBars = new Float32Array(BAR_COUNT).fill(0.32);

  // Rolling 43-frame bass history for onset detection
  private bassHistory = new Float32Array(ROLLING_WINDOW);
  private bassHistoryIndex = 0;
  private bassHistoryCount = 0;
  private lastOnsetTime = 0;

  private rafId: number | null = null;
  private lastRafTime = 0;
  private lastTimeEmit = 0;
  private loadSeq = 0;

  constructor() {
    this.audio = new Audio();
    this.audio.crossOrigin = 'anonymous';
    this.audio.preload = 'metadata';
    this.audio.setAttribute('playsinline', 'true');
    this.audio.volume = this.state.volume;

    this.bindAudioEvents();
    this.installDiagnosticHook();
    this.installGestureUnlock();
  }

  private bindAudioEvents(): void {
    this.audio.addEventListener('loadedmetadata', () => {
      const dur = Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
      this.patchState({ duration: dur, isLoading: false, error: null });
    });

    this.audio.addEventListener('durationchange', () => {
      const dur = Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
      if (dur > 0 && dur !== this.state.duration) {
        this.patchState({ duration: dur });
      }
    });

    this.audio.addEventListener('canplay', () => {
      if (this.state.isLoading) {
        this.patchState({ isLoading: false, error: null });
      }
    });

    this.audio.addEventListener('playing', () => {
      this.patchState({ isPlaying: true, isLoading: false, error: null });
      this.ensureLoopRunning();
    });

    this.audio.addEventListener('pause', () => {
      if (this.state.isPlaying) {
        this.patchState({ isPlaying: false });
      }
      this.ensureLoopRunning();
    });

    this.audio.addEventListener('waiting', () => {
      if (!this.audio.paused) {
        this.patchState({ isLoading: true });
      }
    });

    this.audio.addEventListener('timeupdate', () => {
      const now = performance.now();
      if (now - this.lastTimeEmit >= 120) {
        this.lastTimeEmit = now;
        this.patchState({
          currentTime: this.audio.currentTime || 0,
          duration: Number.isFinite(this.audio.duration) ? this.audio.duration : this.state.duration,
        });
      }
    });

    this.audio.addEventListener('ended', () => {
      const finishedTrackId = this.state.trackId;
      this.patchState({
        isPlaying: false,
        currentTime: this.state.duration || this.audio.currentTime || 0,
      });
      this.ensureLoopRunning();
      if (finishedTrackId) {
        this.endedListeners.forEach((cb) => cb(finishedTrackId));
      }
    });

    this.audio.addEventListener('error', () => {
      const track = getTrackById(this.state.trackId);
      const pathHint = track ? `public/${track.audioPath}` : 'berkas audio lokal';
      this.patchState({
        isPlaying: false,
        isLoading: false,
        error: `Berkas audio lokal tidak dapat dimuat (${pathHint}).`,
      });
    });
  }

  private installGestureUnlock(): void {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private installDiagnosticHook(): void {
    if (typeof window === 'undefined') return;
    const engine = this;
    const diagnostic: PersonaAudioDiagnostic = {
      get trackId() {
        return engine.state.trackId;
      },
      get isPlaying() {
        return engine.state.isPlaying;
      },
      get isLoading() {
        return engine.state.isLoading;
      },
      get currentTime() {
        return engine.audio.currentTime || engine.state.currentTime;
      },
      get duration() {
        return Number.isFinite(engine.audio.duration)
          ? engine.audio.duration
          : engine.state.duration;
      },
      get volume() {
        return engine.state.volume;
      },
      get muted() {
        return engine.state.muted;
      },
      get error() {
        return engine.state.error;
      },
      get latestBeat() {
        const b = engine.beatFrame;
        return {
          sub: b.sub,
          bass: b.bass,
          punch: b.punch,
          mid: b.mid,
          high: b.high,
          energy: b.energy,
          onset: b.onset,
        };
      },
    };
    window.__personaAudio = diagnostic;
  }

  private ensureAudioGraph(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.sourceNode = this.ctx.createMediaElementSource(this.audio);
      this.gainNode = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();

      this.analyser.fftSize = FFT_SIZE;
      this.analyser.smoothingTimeConstant = SMOOTHING;
      this.analyser.minDecibels = -92;
      this.analyser.maxDecibels = -10;

      // Parallel routing: source -> GainNode -> destination AND source -> AnalyserNode
      // Keeps real FFT readable cleanly even if output volume is lowered/muted.
      this.sourceNode.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
      this.sourceNode.connect(this.analyser);

      // Hand volume control exclusively to GainNode to avoid double attenuation
      this.audio.volume = 1;
      this.audio.muted = false;
      this.applyGain(true);

      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.timeData = new Uint8Array(this.analyser.fftSize);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private applyGain(immediate = false): void {
    const targetGain = this.state.muted ? 0 : this.state.volume;
    if (this.gainNode && this.ctx) {
      const now = this.ctx.currentTime;
      if (immediate) {
        this.gainNode.gain.cancelScheduledValues(now);
        this.gainNode.gain.setValueAtTime(targetGain, now);
      } else {
        this.gainNode.gain.setTargetAtTime(targetGain, now, 0.015);
      }
    } else {
      this.audio.volume = this.state.volume;
      this.audio.muted = this.state.muted;
    }
  }

  private resetAnalysisBuffers(): void {
    this.peakSub = 0.35;
    this.peakBass = 0.35;
    this.peakPunch = 0.35;
    this.peakMid = 0.35;
    this.peakHigh = 0.35;
    this.peakBars.fill(0.32);
    this.bassHistory.fill(0);
    this.bassHistoryIndex = 0;
    this.bassHistoryCount = 0;
    this.lastOnsetTime = 0;
  }

  private patchState(partial: Partial<AudioStateSnapshot>): void {
    this.state = { ...this.state, ...partial };
    const snapshot = { ...this.state };
    this.stateListeners.forEach((cb) => cb(snapshot));
  }

  public getState(): AudioStateSnapshot {
    return {
      ...this.state,
      currentTime: this.audio.currentTime || this.state.currentTime,
      duration: Number.isFinite(this.audio.duration)
        ? this.audio.duration
        : this.state.duration,
    };
  }

  public getLatestBeat(): BeatFrame {
    return this.beatFrame;
  }

  public subscribeBeat(cb: BeatListener): () => void {
    this.beatListeners.add(cb);
    cb(this.beatFrame);
    this.ensureLoopRunning();
    return () => {
      this.beatListeners.delete(cb);
    };
  }

  public subscribeState(cb: StateListener): () => void {
    this.stateListeners.add(cb);
    cb(this.getState());
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  public subscribeEnded(cb: EndedListener): () => void {
    this.endedListeners.add(cb);
    return () => {
      this.endedListeners.delete(cb);
    };
  }

  public load(trackId: string): boolean {
    const track = getTrackById(trackId);
    if (!track) return false;

    const url = getTrackAudioUrl(track);
    this.loadSeq += 1;
    this.resetAnalysisBuffers();

    this.audio.pause();
    this.audio.src = url;
    this.audio.currentTime = 0;
    this.audio.load();

    this.patchState({
      trackId: track.id,
      isPlaying: false,
      isLoading: true,
      currentTime: 0,
      duration: 0,
      error: null,
    });
    return true;
  }

  public async loadAndPlay(trackId: string): Promise<boolean> {
    const track = getTrackById(trackId);
    if (!track) return false;

    this.ensureAudioGraph();
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore resume failure; play() will report if blocked
      }
    }

    const seq = ++this.loadSeq;
    const isSameTrack = this.state.trackId === track.id && Boolean(this.audio.src) && !this.state.error;

    if (!isSameTrack) {
      this.resetAnalysisBuffers();
      this.audio.pause();
      this.audio.src = getTrackAudioUrl(track);
      this.audio.currentTime = 0;
      this.audio.load();
      this.patchState({
        trackId: track.id,
        isPlaying: false,
        isLoading: true,
        currentTime: 0,
        duration: 0,
        error: null,
      });
    } else {
      this.audio.currentTime = 0;
      this.patchState({
        currentTime: 0,
        error: null,
      });
    }

    try {
      await this.audio.play();
      if (seq !== this.loadSeq) return false;
      this.patchState({
        isPlaying: true,
        isLoading: false,
        error: null,
      });
      this.ensureLoopRunning();
      return true;
    } catch (err) {
      if (seq !== this.loadSeq) return false;
      const domErr = err as DOMException | undefined;
      if (domErr?.name === 'AbortError') {
        return false;
      }
      const message =
        domErr?.name === 'NotAllowedError'
          ? 'Klik tombol Putar untuk mengaktifkan audio di browser.'
          : `Gagal memutar berkas lokal (public/${track.audioPath}).`;
      this.patchState({
        isPlaying: false,
        isLoading: false,
        error: message,
      });
      return false;
    }
  }

  public async play(): Promise<boolean> {
    if (!this.state.trackId) return false;
    this.ensureAudioGraph();
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Continue to audio.play()
      }
    }

    const seq = this.loadSeq;
    try {
      await this.audio.play();
      if (seq !== this.loadSeq) return false;
      this.patchState({ isPlaying: true, isLoading: false, error: null });
      this.ensureLoopRunning();
      return true;
    } catch (err) {
      if (seq !== this.loadSeq) return false;
      const domErr = err as DOMException | undefined;
      if (domErr?.name === 'AbortError') return false;
      this.patchState({
        isPlaying: false,
        isLoading: false,
        error:
          domErr?.name === 'NotAllowedError'
            ? 'Klik tombol Putar untuk mengaktifkan audio di browser.'
            : 'Gagal melanjutkan pemutaran audio lokal.',
      });
      return false;
    }
  }

  public pause(): void {
    this.audio.pause();
    this.patchState({
      isPlaying: false,
      isLoading: false,
      currentTime: this.audio.currentTime || this.state.currentTime,
    });
    this.ensureLoopRunning();
  }

  public async togglePlay(): Promise<boolean> {
    if (this.state.isPlaying && !this.audio.paused) {
      this.pause();
      return false;
    }
    return this.play();
  }

  public seek(seconds: number): void {
    const dur = Number.isFinite(this.audio.duration)
      ? this.audio.duration
      : this.state.duration;
    if (!Number.isFinite(seconds)) return;
    const clamped = dur > 0 ? Math.max(0, Math.min(dur, seconds)) : Math.max(0, seconds);
    try {
      this.audio.currentTime = clamped;
    } catch {
      // Ignore seek before metadata ready
    }
    this.patchState({ currentTime: clamped });
  }

  public setVolume(vol: number): void {
    const clamped = clamp01(Number.isFinite(vol) ? vol : 0.8);
    this.state = { ...this.state, volume: clamped };
    this.applyGain(false);
    this.patchState({ volume: clamped });
  }

  public setMuted(muted: boolean): void {
    const next = Boolean(muted);
    this.state = { ...this.state, muted: next };
    this.applyGain(false);
    this.patchState({ muted: next });
  }

  private ensureLoopRunning(): void {
    if (typeof window === 'undefined') return;
    if (this.rafId !== null) return;
    this.lastRafTime = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private sampleBand(minHz: number, maxHz: number, binHz: number, peakWeight = 0.25): number {
    const binCount = this.freqData.length;
    const startBin = Math.max(1, Math.floor(minHz / binHz));
    const endBin = Math.min(binCount - 1, Math.max(startBin, Math.ceil(maxHz / binHz)));
    let sum = 0;
    let peak = 0;
    let count = 0;
    for (let i = startBin; i <= endBin; i += 1) {
      const v = this.freqData[i] / 255;
      sum += v;
      if (v > peak) peak = v;
      count += 1;
    }
    if (count === 0) return 0;
    const avg = sum / count;
    return avg * (1 - peakWeight) + peak * peakWeight;
  }

  private tick = (now: number): void => {
    const dtMs = Math.max(4, Math.min(100, now - this.lastRafTime));
    this.lastRafTime = now;
    const dtFrames = dtMs / 16.6667;

    const activelyPlaying =
      this.state.isPlaying && !this.audio.paused && !this.audio.ended && this.analyser !== null;

    let stillHasResidualEnergy = false;

    if (activelyPlaying && this.analyser) {
      this.analyser.getByteFrequencyData(this.freqData);
      this.analyser.getByteTimeDomainData(this.timeData);

      const sampleRate = this.ctx?.sampleRate || 44100;
      const binHz = sampleRate / this.analyser.fftSize;

      const rawSub = this.sampleBand(20, 60, binHz, 0.2);
      const rawBass = this.sampleBand(60, 150, binHz, 0.22);
      const rawPunch = this.sampleBand(150, 320, binHz, 0.25);
      const rawMid = this.sampleBand(320, 1600, binHz, 0.3);
      const rawHigh = this.sampleBand(1600, 8000, binHz, 0.35);

      const peakDecay = Math.pow(PEAK_DECAY_PER_FRAME, dtFrames);
      this.peakSub = Math.max(this.peakSub * peakDecay, rawSub, PEAK_FLOOR);
      this.peakBass = Math.max(this.peakBass * peakDecay, rawBass, PEAK_FLOOR);
      this.peakPunch = Math.max(this.peakPunch * peakDecay, rawPunch, PEAK_FLOOR);
      this.peakMid = Math.max(this.peakMid * peakDecay, rawMid, PEAK_FLOOR);
      this.peakHigh = Math.max(this.peakHigh * peakDecay, rawHigh, PEAK_FLOOR);

      const sub = clamp01(rawSub / this.peakSub);
      const bass = clamp01(rawBass / this.peakBass);
      const punch = clamp01(rawPunch / this.peakPunch);
      const mid = clamp01(rawMid / this.peakMid);
      const high = clamp01(rawHigh / this.peakHigh);
      const energy = clamp01(sub * 0.22 + bass * 0.3 + punch * 0.18 + mid * 0.18 + high * 0.12);

      // Compute rolling 43-frame bass average BEFORE pushing current bass
      let histSum = 0;
      for (let i = 0; i < this.bassHistoryCount; i += 1) {
        histSum += this.bassHistory[i];
      }
      const rollingAvg = this.bassHistoryCount > 0 ? histSum / this.bassHistoryCount : bass;

      const onset =
        bass > rollingAvg * ONSET_RATIO &&
        bass > ONSET_MIN_BASS &&
        now - this.lastOnsetTime >= ONSET_COOLDOWN_MS;

      if (onset) {
        this.lastOnsetTime = now;
      }

      this.bassHistory[this.bassHistoryIndex] = bass;
      this.bassHistoryIndex = (this.bassHistoryIndex + 1) % ROLLING_WINDOW;
      if (this.bassHistoryCount < ROLLING_WINDOW) {
        this.bassHistoryCount += 1;
      }

      // 32 log-spaced spectrum bars from 30Hz to 12kHz
      const minFreq = 30;
      const maxFreq = 12000;
      const ratio = maxFreq / minFreq;
      for (let i = 0; i < BAR_COUNT; i += 1) {
        const f0 = minFreq * Math.pow(ratio, i / BAR_COUNT);
        const f1 = minFreq * Math.pow(ratio, (i + 1) / BAR_COUNT);
        const rawBar = this.sampleBand(f0, f1, binHz, 0.35);
        const nextPeak = Math.max(this.peakBars[i] * peakDecay, rawBar, PEAK_FLOOR);
        this.peakBars[i] = nextPeak;
        this.beatFrame.bars[i] = clamp01(rawBar / nextPeak);
      }

      // 64 time-domain waveform samples normalized to [-1, 1]
      const stride = this.timeData.length / WAVEFORM_POINTS;
      for (let i = 0; i < WAVEFORM_POINTS; i += 1) {
        const sample = this.timeData[Math.floor(i * stride)];
        this.beatFrame.waveform[i] = Math.max(-1, Math.min(1, (sample - 128) / 128));
      }

      this.beatFrame.sub = sub;
      this.beatFrame.bass = bass;
      this.beatFrame.punch = punch;
      this.beatFrame.mid = mid;
      this.beatFrame.high = high;
      this.beatFrame.energy = energy;
      this.beatFrame.onset = onset;
      this.beatFrame.isPlaying = true;
      this.beatFrame.timestamp = now;
      stillHasResidualEnergy = true;
    } else {
      // Smooth deterministic decay to exact 0 when paused (NEVER fake beat!)
      const decay = Math.pow(PAUSE_DECAY_PER_FRAME, dtFrames);
      const waveDecay = Math.pow(PAUSE_WAVE_DECAY, dtFrames);

      const decayVal = (v: number): number => {
        const next = v * decay;
        if (next < SNAP_ZERO_THRESHOLD) return 0;
        stillHasResidualEnergy = true;
        return next;
      };

      this.beatFrame.sub = decayVal(this.beatFrame.sub);
      this.beatFrame.bass = decayVal(this.beatFrame.bass);
      this.beatFrame.punch = decayVal(this.beatFrame.punch);
      this.beatFrame.mid = decayVal(this.beatFrame.mid);
      this.beatFrame.high = decayVal(this.beatFrame.high);
      this.beatFrame.energy = decayVal(this.beatFrame.energy);
      this.beatFrame.onset = false;
      this.beatFrame.isPlaying = false;
      this.beatFrame.timestamp = now;

      for (let i = 0; i < BAR_COUNT; i += 1) {
        const next = this.beatFrame.bars[i] * decay;
        if (next < SNAP_ZERO_THRESHOLD) {
          this.beatFrame.bars[i] = 0;
        } else {
          this.beatFrame.bars[i] = next;
          stillHasResidualEnergy = true;
        }
      }

      for (let i = 0; i < WAVEFORM_POINTS; i += 1) {
        const next = this.beatFrame.waveform[i] * waveDecay;
        if (Math.abs(next) < 0.004) {
          this.beatFrame.waveform[i] = 0;
        } else {
          this.beatFrame.waveform[i] = next;
          stillHasResidualEnergy = true;
        }
      }
    }

    this.beatListeners.forEach((cb) => cb(this.beatFrame));

    if (activelyPlaying || stillHasResidualEnergy) {
      this.rafId = window.requestAnimationFrame(this.tick);
    } else {
      this.rafId = null;
    }
  };
}

export const audioEngine = new AudioEngineImpl();
export const AudioEngine = audioEngine;
