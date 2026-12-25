import type { ThemeId } from '../types';

class SfxEngineImpl {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastHoverAt = 0;

  constructor() {
    this.installUnlockListeners();
  }

  private installUnlockListeners(): void {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playHover(theme: ThemeId): void {
    if (this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 45) return;
    this.lastHoverAt = nowMs;

    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    if (theme === 'p3r') {
      // Crisp glass sine + triangle blip (1180 -> 1480 Hz, 55ms)
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      const harmGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, t);
      osc.frequency.exponentialRampToValueAtTime(1480, t + 0.055);

      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(2360, t);
      harmonic.frequency.exponentialRampToValueAtTime(2960, t + 0.055);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.058);

      harmGain.gain.setValueAtTime(0.025, t);
      harmGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);

      osc.connect(gain);
      harmonic.connect(harmGain);
      harmGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      harmonic.start(t);
      osc.stop(t + 0.062);
      harmonic.stop(t + 0.05);
      return;
    }

    if (theme === 'p4r') {
      // Warm mechanical rotary click (bandpass burst 850 Hz, 32ms)
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(850, t);
      bp.Q.setValueAtTime(3.2, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.036);

      // Subtle tactile body thump
      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(320, t);
      thump.frequency.exponentialRampToValueAtTime(160, t + 0.024);
      thumpGain.gain.setValueAtTime(0.045, t);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
      thump.connect(thumpGain);
      thumpGain.connect(ctx.destination);
      thump.start(t);
      thump.stop(t + 0.028);
      return;
    }

    // P5R: Sharp comic clack (woody/square transient 620 -> 220 Hz, 40ms)
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.04);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1900, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + 0.04);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.095, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.046);
  }

  public playSelect(theme: ThemeId): void {
    if (this.muted) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    if (theme === 'p3r') {
      // Water-chime arpeggio + soft splash
      const notes = [1046.5, 1318.5, 1568.0];
      notes.forEach((freq, idx) => {
        const start = t + idx * 0.03;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 2 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.085, start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.15);
      });

      // Soft rising water splash
      const splash = ctx.createBufferSource();
      splash.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, t + 0.02);
      bp.frequency.exponentialRampToValueAtTime(2600, t + 0.16);
      bp.Q.setValueAtTime(2.4, t);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.0001, t + 0.02);
      sGain.gain.linearRampToValueAtTime(0.055, t + 0.055);
      sGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      splash.connect(bp);
      bp.connect(sGain);
      sGain.connect(ctx.destination);
      splash.start(t + 0.02);
      splash.stop(t + 0.18);
      return;
    }

    if (theme === 'p4r') {
      // Crisp channel switch click + 90ms filtered static hiss
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(980, t);
      clickOsc.frequency.exponentialRampToValueAtTime(420, t + 0.025);
      clickGain.gain.setValueAtTime(0.11, t);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      clickOsc.connect(clickGain);
      clickGain.connect(ctx.destination);
      clickOsc.start(t);
      clickOsc.stop(t + 0.032);

      const hiss = ctx.createBufferSource();
      hiss.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, t + 0.015);
      bp.Q.setValueAtTime(0.95, t + 0.015);
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.0001, t + 0.015);
      hGain.gain.linearRampToValueAtTime(0.095, t + 0.026);
      hGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.108);
      hiss.connect(bp);
      bp.connect(hGain);
      hGain.connect(ctx.destination);
      hiss.start(t + 0.015);
      hiss.stop(t + 0.115);
      return;
    }

    // P5R: Razor metallic slash sweep + low punch
    const slashNoise = ctx.createBufferSource();
    slashNoise.buffer = this.getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(3400, t);
    hp.frequency.exponentialRampToValueAtTime(520, t + 0.115);
    hp.Q.setValueAtTime(1.8, t);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, t);
    nGain.gain.linearRampToValueAtTime(0.13, t + 0.01);
    nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.125);
    slashNoise.connect(hp);
    hp.connect(nGain);
    nGain.connect(ctx.destination);
    slashNoise.start(t);
    slashNoise.stop(t + 0.13);

    const blade = ctx.createOscillator();
    const bGain = ctx.createGain();
    blade.type = 'sawtooth';
    blade.frequency.setValueAtTime(1900, t);
    blade.frequency.exponentialRampToValueAtTime(310, t + 0.095);
    bGain.gain.setValueAtTime(0.05, t);
    bGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    blade.connect(bGain);
    bGain.connect(ctx.destination);
    blade.start(t);
    blade.stop(t + 0.105);

    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(175, t);
    punch.frequency.exponentialRampToValueAtTime(50, t + 0.08);
    pGain.gain.setValueAtTime(0.16, t);
    pGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    punch.connect(pGain);
    pGain.connect(ctx.destination);
    punch.start(t);
    punch.stop(t + 0.09);
  }

  public playBack(theme: ThemeId): void {
    if (this.muted) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (theme === 'p3r') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1260, t);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.085);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    } else if (theme === 'p4r') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, t);
      osc.frequency.exponentialRampToValueAtTime(290, t + 0.055);
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(480, t);
      osc.frequency.exponentialRampToValueAtTime(175, t + 0.06);
      gain.gain.setValueAtTime(0.065, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.095);
  }

  public playStaticBurst(durationMs = 180): void {
    if (this.muted) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const durSec = Math.max(0.06, Math.min(0.32, durationMs / 1000));

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, t);
    bp.Q.setValueAtTime(0.75, t);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, t);
    nGain.gain.linearRampToValueAtTime(0.12, t + 0.012);
    nGain.gain.setValueAtTime(0.1, t + durSec * 0.72);
    nGain.gain.exponentialRampToValueAtTime(0.0001, t + durSec);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(t);
    noise.stop(t + durSec + 0.01);

    // Brief 60Hz CRT tube buzz
    const hum = ctx.createOscillator();
    const hGain = ctx.createGain();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(60, t);
    hGain.gain.setValueAtTime(0.025, t);
    hGain.gain.exponentialRampToValueAtTime(0.0001, t + durSec);
    hum.connect(hGain);
    hGain.connect(ctx.destination);
    hum.start(t);
    hum.stop(t + durSec + 0.01);
  }

  public playStamp(): void {
    if (this.muted) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(145, t);
    thud.frequency.exponentialRampToValueAtTime(42, t + 0.095);
    tGain.gain.setValueAtTime(0.17, t);
    tGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    thud.connect(tGain);
    tGain.connect(ctx.destination);
    thud.start(t);
    thud.stop(t + 0.105);

    const slap = ctx.createBufferSource();
    slap.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.09, t);
    sGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    slap.connect(lp);
    lp.connect(sGain);
    sGain.connect(ctx.destination);
    slap.start(t);
    slap.stop(t + 0.05);
  }
}

export const sfxEngine = new SfxEngineImpl();
export const SfxEngine = sfxEngine;
