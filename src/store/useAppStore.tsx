import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { audioEngine } from '../audio/AudioEngine';
import { sfxEngine } from '../audio/SfxEngine';
import { filterTracks, getTrackById, getTracksByTheme, TRACKS } from '../data/tracks';
import type {
  MoodFilter,
  PersistedSettings,
  RepeatMode,
  SceneTransitionState,
  ThemeId,
  Track,
  ViewId,
} from '../types';

const STORAGE_KEY = 'persona_player_v1';

const TRANSITION_TIMINGS: Record<ThemeId, { midpoint: number; total: number }> = {
  p3r: { midpoint: 340, total: 720 },
  p4r: { midpoint: 310, total: 680 },
  p5r: { midpoint: 330, total: 700 },
};

const REDUCED_TIMING = { midpoint: 80, total: 170 };

function getSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function loadPersistedSettings(): PersistedSettings {
  const defaults: PersistedSettings = {
    favorites: [],
    queue: [],
    volume: 0.8,
    sfxMuted: false,
    reducedMotion: getSystemReducedMotion(),
  };

  if (typeof window === 'undefined') return defaults;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedSettings>;

    const validTrackIds = new Set(TRACKS.map((t) => t.id));
    const favorites = Array.isArray(parsed.favorites)
      ? Array.from(new Set(parsed.favorites.filter((id): id is string => typeof id === 'string' && validTrackIds.has(id))))
      : defaults.favorites;

    const queue = Array.isArray(parsed.queue)
      ? parsed.queue.filter((id): id is string => typeof id === 'string' && validTrackIds.has(id))
      : defaults.queue;

    const volume =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(1, parsed.volume))
        : defaults.volume;

    const sfxMuted = typeof parsed.sfxMuted === 'boolean' ? parsed.sfxMuted : defaults.sfxMuted;
    const reducedMotion =
      typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : defaults.reducedMotion;

    return { favorites, queue, volume, sfxMuted, reducedMotion };
  } catch {
    return defaults;
  }
}

export interface AppStoreValue {
  // Navigation & scene transition
  view: ViewId;
  activeTheme: ThemeId;
  highlightedTheme: ThemeId;
  setHighlightedTheme: (theme: ThemeId) => void;
  setActiveTheme: (theme: ThemeId) => void;
  transition: SceneTransitionState;
  navigateWithTransition: (
    targetView: ViewId,
    targetTheme?: ThemeId,
    onMidpoint?: () => void
  ) => void;

  // Catalog & filtered views
  tracks: readonly Track[];
  themeTracks: Track[];
  filteredTracks: Track[];
  selectedTrackId: string;
  selectedTrack: Track;
  setSelectedTrackId: (trackId: string) => void;

  // Audio playback state
  playingTrackId: string | null;
  playingTrack: Track | null;
  activeTrack: Track;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  audioError: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;

  // Playback controls
  playTrack: (trackId: string, openPlayer?: boolean) => void;
  togglePlay: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  setMuted: (muted: boolean) => void;
  toggleMute: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setRepeat: (mode: RepeatMode) => void;

  // Search & mood filters
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  moodFilter: MoodFilter;
  setMoodFilter: (mood: MoodFilter) => void;
  resetFilters: () => void;

  // Favorites & Queue (persisted)
  favorites: string[];
  isFavorite: (trackId: string) => boolean;
  toggleFavorite: (trackId: string) => void;
  queue: string[];
  addToQueue: (trackId: string) => void;
  removeFromQueue: (trackId: string, index?: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;

  // Preferences (persisted)
  sfxMuted: boolean;
  setSfxMuted: (muted: boolean) => void;
  toggleSfxMuted: () => void;
  reducedMotion: boolean;
  setReducedMotion: (reduced: boolean) => void;
  toggleReducedMotion: () => void;

  // Modals & Drawers
  aboutOpen: boolean;
  setAboutOpen: (open: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  queueOpen: boolean;
  setQueueOpen: (open: boolean) => void;
  closeAllModals: () => void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  // Idempotent guard: if an ancestor already provides the store, avoid duplicating state/subscriptions.
  const existing = useContext(AppStoreContext);
  if (existing) {
    return <>{children}</>;
  }
  return <AppStoreProviderInner>{children}</AppStoreProviderInner>;
}

function AppStoreProviderInner({ children }: { children: ReactNode }) {
  const initialPersisted = useMemo(() => loadPersistedSettings(), []);

  // Navigation
  const [view, setView] = useState<ViewId>('select');
  const [activeTheme, setActiveThemeState] = useState<ThemeId>('p3r');
  const [highlightedTheme, setHighlightedTheme] = useState<ThemeId>('p3r');
  const [selectedTrackId, setSelectedTrackId] = useState<string>(TRACKS[0].id);

  const [transition, setTransition] = useState<SceneTransitionState>({
    active: false,
    theme: 'p3r',
    phase: 'idle',
    targetView: 'select',
    targetTheme: 'p3r',
    reduced: initialPersisted.reducedMotion,
  });

  // Playback state synced from AudioEngine
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(
    () => audioEngine.getState().trackId
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(() => audioEngine.getState().isPlaying);
  const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(
    () => audioEngine.getState().isLoading
  );
  const [audioError, setAudioError] = useState<string | null>(() => audioEngine.getState().error);
  const [currentTime, setCurrentTime] = useState<number>(() => audioEngine.getState().currentTime);
  const [duration, setDuration] = useState<number>(() => audioEngine.getState().duration);
  const [muted, setMutedState] = useState<boolean>(() => audioEngine.getState().muted);
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');

  // Persisted preferences & lists
  const [favorites, setFavorites] = useState<string[]>(initialPersisted.favorites);
  const [queue, setQueue] = useState<string[]>(initialPersisted.queue);
  const [volume, setVolumeState] = useState<number>(initialPersisted.volume);
  const [sfxMuted, setSfxMutedState] = useState<boolean>(initialPersisted.sfxMuted);
  const [reducedMotion, setReducedMotionState] = useState<boolean>(initialPersisted.reducedMotion);

  // Filters & Overlays
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [moodFilter, setMoodFilter] = useState<MoodFilter>('all');
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [queueOpen, setQueueOpen] = useState<boolean>(false);

  // Refs for fresh values inside timers & AudioEngine callbacks
  const activeThemeRef = useRef(activeTheme);
  const viewRef = useRef(view);
  const selectedTrackIdRef = useRef(selectedTrackId);
  const playingTrackIdRef = useRef(playingTrackId);
  const queueRef = useRef(queue);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeat);
  const reducedMotionRef = useRef(reducedMotion);
  const midpointTimerRef = useRef<number | null>(null);
  const endTimerRef = useRef<number | null>(null);

  activeThemeRef.current = activeTheme;
  viewRef.current = view;
  selectedTrackIdRef.current = selectedTrackId;
  playingTrackIdRef.current = playingTrackId;
  queueRef.current = queue;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;
  reducedMotionRef.current = reducedMotion;

  // Apply initial persisted audio & sfx settings once
  useEffect(() => {
    audioEngine.setVolume(initialPersisted.volume);
    sfxEngine.setMuted(initialPersisted.sfxMuted);
  }, [initialPersisted.volume, initialPersisted.sfxMuted]);

  // Sync DOM attributes for CSS theme scoping & reduced-motion utilities
  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme;
  }, [activeTheme]);

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(reducedMotion);
    document.documentElement.classList.toggle('reduced-motion', reducedMotion);
  }, [reducedMotion]);

  // Persist user data to localStorage
  useEffect(() => {
    try {
      const payload: PersistedSettings = {
        favorites,
        queue,
        volume,
        sfxMuted,
        reducedMotion,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, [favorites, queue, volume, sfxMuted, reducedMotion]);

  // Clean up pending transition timers on unmount
  useEffect(() => {
    return () => {
      if (midpointTimerRef.current !== null) window.clearTimeout(midpointTimerRef.current);
      if (endTimerRef.current !== null) window.clearTimeout(endTimerRef.current);
    };
  }, []);

  // Subscribe to AudioEngine state changes
  useEffect(() => {
    return audioEngine.subscribeState((snap) => {
      setPlayingTrackId(snap.trackId);
      setIsPlaying(snap.isPlaying);
      setIsLoadingAudio(snap.isLoading);
      setAudioError(snap.error);
      setCurrentTime(snap.currentTime);
      setDuration(snap.duration);
      setMutedState(snap.muted);
    });
  }, []);

  // Helper to resolve next track from queue / shuffle / series sequence
  const advanceTrack = useCallback((isAutoEnd: boolean) => {
    const currentId = playingTrackIdRef.current ?? selectedTrackIdRef.current;
    const currentTrackObj = getTrackById(currentId);
    const currentRepeat = repeatRef.current;

    if (isAutoEnd && currentRepeat === 'one' && currentId) {
      audioEngine.seek(0);
      void audioEngine.play();
      return;
    }

    // Pop head of queue if available
    if (queueRef.current.length > 0) {
      const [nextId, ...rest] = queueRef.current;
      setQueue(rest);
      const nextObj = getTrackById(nextId);
      if (nextObj) {
        setSelectedTrackId(nextObj.id);
        void audioEngine.loadAndPlay(nextObj.id);
        return;
      }
    }

    const poolTheme = currentTrackObj?.theme ?? activeThemeRef.current;
    const pool = getTracksByTheme(poolTheme);
    if (pool.length === 0) return;

    if (shuffleRef.current) {
      const candidates = pool.length > 1 ? pool.filter((t) => t.id !== currentId) : pool;
      const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
      setSelectedTrackId(pick.id);
      void audioEngine.loadAndPlay(pick.id);
      return;
    }

    const idx = pool.findIndex((t) => t.id === currentId);
    const isLast = idx >= pool.length - 1;

    if (isAutoEnd && isLast && currentRepeat === 'off') {
      // Natural stop at end of series playlist when repeat is off
      return;
    }

    const nextIdx = idx < 0 ? 0 : (idx + 1) % pool.length;
    const nextTrackObj = pool[nextIdx];
    setSelectedTrackId(nextTrackObj.id);
    void audioEngine.loadAndPlay(nextTrackObj.id);
  }, []);

  // Subscribe to natural track end event
  useEffect(() => {
    return audioEngine.subscribeEnded(() => {
      advanceTrack(true);
    });
  }, [advanceTrack]);

  const setActiveTheme = useCallback((theme: ThemeId) => {
    setActiveThemeState(theme);
    setHighlightedTheme(theme);
    const currentSelected = getTrackById(selectedTrackIdRef.current);
    if (!currentSelected || currentSelected.theme !== theme) {
      const first = getTracksByTheme(theme)[0];
      if (first) setSelectedTrackId(first.id);
    }
    setSearchQuery('');
    setMoodFilter('all');
  }, []);

  const navigateWithTransition = useCallback(
    (targetView: ViewId, targetTheme?: ThemeId, onMidpoint?: () => void) => {
      if (midpointTimerRef.current !== null) {
        window.clearTimeout(midpointTimerRef.current);
        midpointTimerRef.current = null;
      }
      if (endTimerRef.current !== null) {
        window.clearTimeout(endTimerRef.current);
        endTimerRef.current = null;
      }

      const nextTheme = targetTheme ?? activeThemeRef.current;
      const isReduced = reducedMotionRef.current;
      const timing = isReduced ? REDUCED_TIMING : TRANSITION_TIMINGS[nextTheme];

      setTransition({
        active: true,
        theme: nextTheme,
        phase: 'enter',
        targetView,
        targetTheme: nextTheme,
        reduced: isReduced,
      });

      midpointTimerRef.current = window.setTimeout(() => {
        setView(targetView);
        if (targetTheme && targetTheme !== activeThemeRef.current) {
          setActiveThemeState(targetTheme);
          setHighlightedTheme(targetTheme);
          const curSel = getTrackById(selectedTrackIdRef.current);
          if (!curSel || curSel.theme !== targetTheme) {
            const first = getTracksByTheme(targetTheme)[0];
            if (first) setSelectedTrackId(first.id);
          }
          setSearchQuery('');
          setMoodFilter('all');
        }
        onMidpoint?.();

        setTransition((prev) => ({
          ...prev,
          phase: 'exit',
        }));
      }, timing.midpoint);

      endTimerRef.current = window.setTimeout(() => {
        setTransition((prev) => ({
          ...prev,
          active: false,
          phase: 'idle',
        }));
        midpointTimerRef.current = null;
        endTimerRef.current = null;
      }, timing.total);
    },
    []
  );

  const playTrack = useCallback(
    (trackId: string, openPlayer = false) => {
      const track = getTrackById(trackId);
      if (!track) return;

      setSelectedTrackId(track.id);
      const audioState = audioEngine.getState();
      if (audioState.trackId === track.id && !audioState.error) {
        if (!audioState.isPlaying) {
          void audioEngine.play();
        }
      } else {
        void audioEngine.loadAndPlay(track.id);
      }

      if (openPlayer) {
        if (viewRef.current !== 'player' || activeThemeRef.current !== track.theme) {
          navigateWithTransition('player', track.theme, () => {
            setSelectedTrackId(track.id);
          });
        }
      }
    },
    [navigateWithTransition]
  );

  const togglePlay = useCallback(() => {
    if (!playingTrackIdRef.current) {
      const targetId = selectedTrackIdRef.current || getTracksByTheme(activeThemeRef.current)[0]?.id;
      if (targetId) {
        void audioEngine.loadAndPlay(targetId);
      }
      return;
    }
    void audioEngine.togglePlay();
  }, []);

  const pause = useCallback(() => {
    audioEngine.pause();
  }, []);

  const seek = useCallback((seconds: number) => {
    audioEngine.seek(seconds);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    audioEngine.setVolume(clamped);
    if (clamped > 0 && audioEngine.getState().muted) {
      audioEngine.setMuted(false);
    }
  }, []);

  const setMuted = useCallback((nextMuted: boolean) => {
    audioEngine.setMuted(nextMuted);
    setMutedState(nextMuted);
  }, []);

  const toggleMute = useCallback(() => {
    const next = !audioEngine.getState().muted;
    audioEngine.setMuted(next);
    setMutedState(next);
  }, []);

  const nextTrack = useCallback(() => {
    advanceTrack(false);
  }, [advanceTrack]);

  const prevTrack = useCallback(() => {
    const currentPos = audioEngine.getState().currentTime;
    if (playingTrackIdRef.current && currentPos > 3) {
      audioEngine.seek(0);
      return;
    }

    const currentId = playingTrackIdRef.current ?? selectedTrackIdRef.current;
    const currentTrackObj = getTrackById(currentId);
    const poolTheme = currentTrackObj?.theme ?? activeThemeRef.current;
    const pool = getTracksByTheme(poolTheme);
    if (pool.length === 0) return;

    const idx = pool.findIndex((t) => t.id === currentId);
    const prevIdx = idx <= 0 ? pool.length - 1 : idx - 1;
    const prevTrackObj = pool[prevIdx];
    setSelectedTrackId(prevTrackObj.id);
    void audioEngine.loadAndPlay(prevTrackObj.id);
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const resetFilters = useCallback(() => {
    setSearchQuery('');
    setMoodFilter('all');
  }, []);

  const isFavorite = useCallback(
    (trackId: string) => favorites.includes(trackId),
    [favorites]
  );

  const toggleFavorite = useCallback((trackId: string) => {
    if (!getTrackById(trackId)) return;
    setFavorites((prev) =>
      prev.includes(trackId) ? prev.filter((id) => id !== trackId) : [...prev, trackId]
    );
  }, []);

  const addToQueue = useCallback((trackId: string) => {
    if (!getTrackById(trackId)) return;
    setQueue((prev) => [...prev, trackId]);
  }, []);

  const removeFromQueue = useCallback((trackId: string, index?: number) => {
    setQueue((prev) => {
      if (typeof index === 'number' && index >= 0 && index < prev.length) {
        return prev.filter((_, idx) => idx !== index);
      }
      const firstMatch = prev.indexOf(trackId);
      if (firstMatch === -1) return prev;
      return prev.filter((_, idx) => idx !== firstMatch);
    });
  }, []);

  const reorderQueue = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
  }, []);

  const setSfxMuted = useCallback((nextMuted: boolean) => {
    setSfxMutedState(nextMuted);
    sfxEngine.setMuted(nextMuted);
  }, []);

  const toggleSfxMuted = useCallback(() => {
    setSfxMutedState((prev) => {
      const next = !prev;
      sfxEngine.setMuted(next);
      return next;
    });
  }, []);

  const setReducedMotion = useCallback((next: boolean) => {
    setReducedMotionState(next);
  }, []);

  const toggleReducedMotion = useCallback(() => {
    setReducedMotionState((prev) => !prev);
  }, []);

  const closeAllModals = useCallback(() => {
    setAboutOpen(false);
    setSettingsOpen(false);
    setQueueOpen(false);
  }, []);

  const themeTracks = useMemo(() => getTracksByTheme(activeTheme), [activeTheme]);

  const filteredTracks = useMemo(
    () => filterTracks(activeTheme, searchQuery, moodFilter),
    [activeTheme, searchQuery, moodFilter]
  );

  const selectedTrack = useMemo(() => {
    return getTrackById(selectedTrackId) ?? themeTracks[0] ?? TRACKS[0];
  }, [selectedTrackId, themeTracks]);

  const playingTrack = useMemo(() => getTrackById(playingTrackId) ?? null, [playingTrackId]);

  const activeTrack = playingTrack ?? selectedTrack;

  const value: AppStoreValue = useMemo(
    () => ({
      view,
      activeTheme,
      highlightedTheme,
      setHighlightedTheme,
      setActiveTheme,
      transition,
      navigateWithTransition,
      tracks: TRACKS,
      themeTracks,
      filteredTracks,
      selectedTrackId: selectedTrack.id,
      selectedTrack,
      setSelectedTrackId,
      playingTrackId,
      playingTrack,
      activeTrack,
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
      pause,
      seek,
      setVolume,
      setMuted,
      toggleMute,
      nextTrack,
      prevTrack,
      toggleShuffle,
      cycleRepeat,
      setRepeat,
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
      removeFromQueue,
      reorderQueue,
      clearQueue,
      sfxMuted,
      setSfxMuted,
      toggleSfxMuted,
      reducedMotion,
      setReducedMotion,
      toggleReducedMotion,
      aboutOpen,
      setAboutOpen,
      settingsOpen,
      setSettingsOpen,
      queueOpen,
      setQueueOpen,
      closeAllModals,
    }),
    [
      view,
      activeTheme,
      highlightedTheme,
      setActiveTheme,
      transition,
      navigateWithTransition,
      themeTracks,
      filteredTracks,
      selectedTrack,
      playingTrackId,
      playingTrack,
      activeTrack,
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
      pause,
      seek,
      setVolume,
      setMuted,
      toggleMute,
      nextTrack,
      prevTrack,
      toggleShuffle,
      cycleRepeat,
      searchQuery,
      moodFilter,
      resetFilters,
      favorites,
      isFavorite,
      toggleFavorite,
      queue,
      addToQueue,
      removeFromQueue,
      reorderQueue,
      clearQueue,
      sfxMuted,
      setSfxMuted,
      toggleSfxMuted,
      reducedMotion,
      setReducedMotion,
      toggleReducedMotion,
      aboutOpen,
      settingsOpen,
      queueOpen,
      closeAllModals,
    ]
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside <AppStoreProvider>.');
  }
  return ctx;
}
