import { useEffect } from 'react';
import { sfxEngine } from './audio/SfxEngine';
import { AboutModal } from './components/AboutModal';
import { PersistentMiniPlayer } from './components/PersistentMiniPlayer';
import { QueueDrawer } from './components/QueueDrawer';
import { SceneTransition } from './components/SceneTransition';
import { SettingsModal } from './components/SettingsModal';
import { ThemeSelect } from './components/ThemeSelect';
import { THEME_ORDER } from './data/tracks';
import { AppStoreProvider, useAppStore } from './store/useAppStore';
import { P3RLanding } from './themes/p3r/P3RLanding';
import { P3RPlayer } from './themes/p3r/P3RPlayer';
import { P4RLanding } from './themes/p4r/P4RLanding';
import { P4RPlayer } from './themes/p4r/P4RPlayer';
import { P5RLanding } from './themes/p5r/P5RLanding';
import { P5RPlayer } from './themes/p5r/P5RPlayer';
import type { ThemeId } from './types';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function AppShell() {
  const {
    view,
    activeTheme,
    highlightedTheme,
    setHighlightedTheme,
    navigateWithTransition,
    filteredTracks,
    themeTracks,
    selectedTrackId,
    setSelectedTrackId,
    activeTrack,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    toggleSfxMuted,
    toggleFavorite,
    aboutOpen,
    settingsOpen,
    queueOpen,
    setQueueOpen,
    closeAllModals,
  } = useAppStore();

  // Reset scroll position cleanly whenever navigating between views or themes
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view, activeTheme]);

  // Global keyboard shortcuts (safely ignored while typing in inputs/search)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const anyModalOpen = aboutOpen || settingsOpen || queueOpen;

      if (e.key === 'Escape') {
        if (anyModalOpen) {
          e.preventDefault();
          sfxEngine.playBack(view === 'select' ? highlightedTheme : activeTheme);
          closeAllModals();
          return;
        }
        if (isEditableTarget(e.target)) {
          (e.target as HTMLElement).blur();
          return;
        }
        if (view === 'player') {
          e.preventDefault();
          sfxEngine.playBack(activeTheme);
          navigateWithTransition('landing', activeTheme);
        } else if (view === 'landing') {
          e.preventDefault();
          sfxEngine.playBack(activeTheme);
          navigateWithTransition('select', activeTheme);
        }
        return;
      }

      if (isEditableTarget(e.target)) return;

      // Modal open: don't hijack Space/Arrows/Enter/1-3 behind modal
      if (anyModalOpen) {
        if (e.key === 'q' || e.key === 'Q') {
          e.preventDefault();
          setQueueOpen(false);
        }
        return;
      }

      if (e.key === ' ' || e.code === 'Space') {
        // Keep native button Space activation when a button explicitly has focus
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        togglePlay();
        return;
      }

      if (e.key === '1' || e.key === '2' || e.key === '3') {
        e.preventDefault();
        const themeMap: Record<'1' | '2' | '3', ThemeId> = {
          '1': 'p3r',
          '2': 'p4r',
          '3': 'p5r',
        };
        const targetTheme = themeMap[e.key];
        if (view === 'select') {
          if (highlightedTheme === targetTheme) {
            sfxEngine.playSelect(targetTheme);
            navigateWithTransition('landing', targetTheme);
          } else {
            setHighlightedTheme(targetTheme);
            sfxEngine.playHover(targetTheme);
          }
        } else if (activeTheme !== targetTheme) {
          sfxEngine.playSelect(targetTheme);
          navigateWithTransition(view, targetTheme);
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        if (view === 'select') {
          const idx = THEME_ORDER.indexOf(highlightedTheme);
          const nextIdx = (idx + delta + THEME_ORDER.length) % THEME_ORDER.length;
          const nextTheme = THEME_ORDER[nextIdx];
          setHighlightedTheme(nextTheme);
          sfxEngine.playHover(nextTheme);
        } else {
          sfxEngine.playHover(activeTheme);
          if (delta > 0) nextTrack();
          else prevTrack();
        }
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        if (view === 'select') return;
        const list = view === 'landing' ? filteredTracks : themeTracks;
        if (list.length === 0) return;
        e.preventDefault();
        const idx = list.findIndex((t) => t.id === selectedTrackId);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = idx < 0 ? 0 : (idx + delta + list.length) % list.length;
        setSelectedTrackId(list[nextIdx].id);
        sfxEngine.playHover(activeTheme);
        return;
      }

      if (e.key === 'Enter') {
        if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) return;
        if (view === 'select') {
          e.preventDefault();
          sfxEngine.playSelect(highlightedTheme);
          navigateWithTransition('landing', highlightedTheme);
        } else if (view === 'landing' && selectedTrackId) {
          e.preventDefault();
          sfxEngine.playSelect(activeTheme);
          playTrack(selectedTrackId, true);
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleSfxMuted();
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (activeTrack) {
          sfxEngine.playHover(view === 'select' ? highlightedTheme : activeTheme);
          toggleFavorite(activeTrack.id);
        }
        return;
      }

      if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        sfxEngine.playHover(view === 'select' ? highlightedTheme : activeTheme);
        setQueueOpen(!queueOpen);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    view,
    activeTheme,
    highlightedTheme,
    setHighlightedTheme,
    navigateWithTransition,
    filteredTracks,
    themeTracks,
    selectedTrackId,
    setSelectedTrackId,
    activeTrack,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    toggleSfxMuted,
    toggleFavorite,
    aboutOpen,
    settingsOpen,
    queueOpen,
    setQueueOpen,
    closeAllModals,
  ]);

  let activeScreen = <ThemeSelect />;
  if (view === 'landing') {
    if (activeTheme === 'p3r') activeScreen = <P3RLanding />;
    else if (activeTheme === 'p4r') activeScreen = <P4RLanding />;
    else activeScreen = <P5RLanding />;
  } else if (view === 'player') {
    if (activeTheme === 'p3r') activeScreen = <P3RPlayer />;
    else if (activeTheme === 'p4r') activeScreen = <P4RPlayer />;
    else activeScreen = <P5RPlayer />;
  }

  return (
    <>
      {activeScreen}
      <PersistentMiniPlayer />
      <QueueDrawer />
      <SettingsModal />
      <AboutModal />
      <SceneTransition />
    </>
  );
}

export function App() {
  return (
    <AppStoreProvider>
      <AppShell />
    </AppStoreProvider>
  );
}

export default App;
