export type ThemeId = 'p3r' | 'p4r' | 'p5r';
export type ViewId = 'select' | 'landing' | 'player';
export type MoodId = 'semangat' | 'pertempuran' | 'santai' | 'sedih';
export type MoodFilter = 'all' | MoodId;
export type RepeatMode = 'off' | 'all' | 'one';

export interface Track {
  id: string;
  theme: ThemeId;
  seriesLabel: string;
  seriesShort: string;
  trackNumber: number;
  channelCode: string;
  trackCode: string;
  title: string;
  artist: string;
  vocalist: string;
  composer: string;
  mood: MoodId;
  moodLabel: string;
  context: string;
  audioPath: string;
  durationSec: number;
  bpmHint: number;
  accentNote: string;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  shortName: string;
  codename: string;
  playerName: string;
  protagonist: string;
  team: string;
  logoPath: string;
  platePath: string;
  protagPath: string;
  keyShortcut: '1' | '2' | '3';
}

export interface BeatFrame {
  sub: number;
  bass: number;
  punch: number;
  mid: number;
  high: number;
  energy: number;
  onset: boolean;
  bars: Float32Array;
  waveform: Float32Array;
  isPlaying: boolean;
  timestamp: number;
}

export interface AudioStateSnapshot {
  trackId: string | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  error: string | null;
}

export type TransitionPhase = 'idle' | 'enter' | 'exit';

export interface SceneTransitionState {
  active: boolean;
  theme: ThemeId;
  phase: TransitionPhase;
  targetView: ViewId;
  targetTheme: ThemeId;
  reduced: boolean;
}

export interface PersistedSettings {
  favorites: string[];
  queue: string[];
  volume: number;
  sfxMuted: boolean;
  reducedMotion: boolean;
}

export interface PersonaAudioDiagnostic {
  readonly trackId: string | null;
  readonly isPlaying: boolean;
  readonly isLoading: boolean;
  readonly currentTime: number;
  readonly duration: number;
  readonly volume: number;
  readonly muted: boolean;
  readonly error: string | null;
  readonly latestBeat: {
    readonly sub: number;
    readonly bass: number;
    readonly punch: number;
    readonly mid: number;
    readonly high: number;
    readonly energy: number;
    readonly onset: boolean;
  };
}

declare global {
  interface Window {
    __personaAudio?: PersonaAudioDiagnostic;
  }
}
