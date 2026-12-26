import type { MoodFilter, ThemeId, ThemeMeta, Track } from '../types';

/**
 * Resolves a path relative to public/ so assets and offline MP3s work identically
 * on localhost dev/preview AND GitHub Pages subpath hosting (base: './').
 */
export function assetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedRel = relPath.replace(/^\/+/, '');
  return `${normalizedBase}${normalizedRel}`;
}

export const ASSETS = {
  grain: 'assets/grain.png',
  noise: 'assets/noise.png',
  logos: {
    p3rOnDark: 'assets/logos/p3r-logo-on-dark.png',
    p3rOnLight: 'assets/logos/p3r-logo-on-light.png',
    p3rWhite: 'assets/logos/p3r-logo-white.png',
    p4rClean: 'assets/logos/p4r-logo-clean.png',
    p4rProjection: 'assets/logos/p4r-logo-projection.png',
    p5rWhite: 'assets/logos/p5r-logo-white.png',
    p5Lowres: 'assets/logos/p5-logo-white-lowres.png',
  },
  plates: {
    p3Classroom: 'assets/plates/p3-classroom.jpg',
    p4ClassroomProjector: 'assets/plates/p4-classroom-projector.jpg',
    p5Station: 'assets/plates/p5-station.jpg',
  },
  protag: {
    p3Makoto: 'assets/protag/p3-makoto-upright.png',
    p4Yu: 'assets/sil/p4-yu.png',
    p5Joker: 'assets/protag/p5-joker-upright.png',
  },
} as const;

export const THEME_ORDER: readonly ThemeId[] = ['p3r', 'p4r', 'p5r'] as const;

export const THEMES: Record<ThemeId, ThemeMeta> = {
  p3r: {
    id: 'p3r',
    name: 'Persona 3 Reload',
    shortName: 'P3R',
    codename: 'Arus',
    playerName: 'MP3 Makoto',
    protagonist: 'Makoto Yuki',
    team: 'S.E.E.S.',
    logoPath: ASSETS.logos.p3rOnDark,
    platePath: ASSETS.plates.p3Classroom,
    protagPath: ASSETS.protag.p3Makoto,
    keyShortcut: '1',
  },
  p4r: {
    id: 'p4r',
    name: 'Persona 4 Revival',
    shortName: 'P4R',
    codename: 'Siaran',
    playerName: 'TV CRT Midnight',
    protagonist: 'Yu Narukami',
    team: 'Investigation Team',
    logoPath: ASSETS.logos.p4rClean,
    platePath: ASSETS.plates.p4ClassroomProjector,
    protagPath: ASSETS.protag.p4Yu,
    keyShortcut: '2',
  },
  p5r: {
    id: 'p5r',
    name: 'Persona 5 Royal',
    shortName: 'P5R',
    codename: 'Perampokan',
    playerName: 'Kaset Phantom',
    protagonist: 'Joker',
    team: 'Phantom Thieves',
    logoPath: ASSETS.logos.p5rWhite,
    platePath: ASSETS.plates.p5Station,
    protagPath: ASSETS.protag.p5Joker,
    keyShortcut: '3',
  },
};

export const MOOD_OPTIONS: ReadonlyArray<{ id: MoodFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'semangat', label: 'Semangat' },
  { id: 'pertempuran', label: 'Pertempuran' },
  { id: 'santai', label: 'Santai' },
  { id: 'sedih', label: 'Sedih' },
] as const;

export const TRACKS: readonly Track[] = [
  // Persona 3 Reload (4 tracks)
  {
    id: 'p3r-full-moon-full-life',
    theme: 'p3r',
    seriesLabel: 'Persona 3 Reload',
    seriesShort: 'P3R',
    trackNumber: 1,
    channelCode: 'CH 01',
    trackCode: 'TRACK 01',
    title: 'Full Moon Full Life',
    artist: 'Azumi Takahashi, Lotus Juice · Komp. Atsushi Kitajoh',
    vocalist: 'Azumi Takahashi, Lotus Juice',
    composer: 'Atsushi Kitajoh',
    mood: 'semangat',
    moodLabel: 'Semangat',
    context: 'Lagu pembuka resmi Persona 3 Reload.',
    audioPath: 'audio/p3r/full-moon-full-life.mp3',
    durationSec: 293,
    bpmHint: 124,
    accentNote: 'Opening Theme',
  },
  {
    id: 'p3r-mass-destruction',
    theme: 'p3r',
    seriesLabel: 'Persona 3 Reload',
    seriesShort: 'P3R',
    trackNumber: 2,
    channelCode: 'CH 02',
    trackCode: 'TRACK 02',
    title: 'Mass Destruction',
    artist: 'Azumi Takahashi, Lotus Juice · Komp. Shoji Meguro / Arr. Atsushi Kitajoh',
    vocalist: 'Azumi Takahashi, Lotus Juice',
    composer: 'Shoji Meguro / Arr. Atsushi Kitajoh',
    mood: 'pertempuran',
    moodLabel: 'Pertempuran',
    context: 'Tema pertempuran utama saat menghadapi Shadow di Tartarus.',
    audioPath: 'audio/p3r/mass-destruction.mp3',
    durationSec: 185,
    bpmHint: 134,
    accentNote: 'Tartarus Battle',
  },
  {
    id: 'p3r-color-your-night',
    theme: 'p3r',
    seriesLabel: 'Persona 3 Reload',
    seriesShort: 'P3R',
    trackNumber: 3,
    channelCode: 'CH 03',
    trackCode: 'TRACK 03',
    title: 'Color Your Night',
    artist: 'Azumi Takahashi, Lotus Juice · Komp. Atsushi Kitajoh',
    vocalist: 'Azumi Takahashi, Lotus Juice',
    composer: 'Atsushi Kitajoh',
    mood: 'santai',
    moodLabel: 'Santai',
    context: 'BGM eksplorasi kota Port Island & asrama pada malam hari.',
    audioPath: 'audio/p3r/color-your-night.mp3',
    durationSec: 227,
    bpmHint: 104,
    accentNote: 'Port Island Night',
  },
  {
    id: 'p3r-memories-of-you',
    theme: 'p3r',
    seriesLabel: 'Persona 3 Reload',
    seriesShort: 'P3R',
    trackNumber: 4,
    channelCode: 'CH 04',
    trackCode: 'TRACK 04',
    title: 'Memories of You',
    artist: 'Azumi Takahashi (Reload) / Yumi Kawamura (asli) · Komp. Shoji Meguro',
    vocalist: 'Azumi Takahashi / Yumi Kawamura',
    composer: 'Shoji Meguro',
    mood: 'sedih',
    moodLabel: 'Sedih',
    context: 'Lagu penutup (ending theme) ikonik Persona 3.',
    audioPath: 'audio/p3r/memories-of-you.mp3',
    durationSec: 399,
    bpmHint: 92,
    accentNote: 'Ending Theme',
  },

  // Persona 4 Revival (4 tracks)
  {
    id: 'p4r-reach-out-to-the-truth',
    theme: 'p4r',
    seriesLabel: 'Persona 4 Revival',
    seriesShort: 'P4R',
    trackNumber: 1,
    channelCode: 'CH 01',
    trackCode: 'TRACK 01',
    title: 'Reach Out To The Truth -Revival-',
    artist: 'Shiori Sasaki · Komp. Shoji Meguro / Arr. Ryota Kozuka',
    vocalist: 'Shiori Sasaki',
    composer: 'Shoji Meguro / Arr. Ryota Kozuka',
    mood: 'pertempuran',
    moodLabel: 'Pertempuran',
    context: 'Aransemen baru tema pertempuran utama Persona 4 Revival.',
    audioPath: 'audio/p4r/reach-out-to-the-truth.mp3',
    durationSec: 202,
    bpmHint: 136,
    accentNote: 'Revival Battle',
  },
  {
    id: 'p4r-your-affection',
    theme: 'p4r',
    seriesLabel: 'Persona 4 Revival',
    seriesShort: 'P4R',
    trackNumber: 2,
    channelCode: 'CH 02',
    trackCode: 'TRACK 02',
    title: 'Your Affection',
    artist: 'Shihoko Hirata · Komp. Shoji Meguro',
    vocalist: 'Shihoko Hirata',
    composer: 'Shoji Meguro',
    mood: 'semangat',
    moodLabel: 'Semangat',
    context: 'BGM siang hari cerah saat berjalan-jalan di Inaba.',
    audioPath: 'audio/p4r/your-affection.mp3',
    durationSec: 172,
    bpmHint: 126,
    accentNote: 'Inaba Sunny Day',
  },
  {
    id: 'p4r-signs-of-love',
    theme: 'p4r',
    seriesLabel: 'Persona 4 Revival',
    seriesShort: 'P4R',
    trackNumber: 3,
    channelCode: 'CH 03',
    trackCode: 'TRACK 03',
    title: 'Signs of Love',
    artist: 'Shihoko Hirata · Komp. Shoji Meguro',
    vocalist: 'Shihoko Hirata',
    composer: 'Shoji Meguro',
    mood: 'santai',
    moodLabel: 'Santai',
    context: 'BGM hangat di dalam kediaman Dojima pada sore/malam hari.',
    audioPath: 'audio/p4r/signs-of-love.mp3',
    durationSec: 180,
    bpmHint: 108,
    accentNote: 'Dojima Residence',
  },
  {
    id: 'p4r-time-to-make-history',
    theme: 'p4r',
    seriesLabel: 'Persona 4 Revival',
    seriesShort: 'P4R',
    trackNumber: 4,
    channelCode: 'CH 04',
    trackCode: 'TRACK 04',
    title: 'Time To Make History',
    artist: 'Shihoko Hirata · Komp. Shoji Meguro',
    vocalist: 'Shihoko Hirata',
    composer: 'Shoji Meguro',
    mood: 'pertempuran',
    moodLabel: 'Pertempuran',
    context: 'Tema pertempuran saat serangan kejutan (player advantage) di dunia TV.',
    audioPath: 'audio/p4r/time-to-make-history.mp3',
    durationSec: 151,
    bpmHint: 140,
    accentNote: 'Player Advantage',
  },

  // Persona 5 Royal (4 tracks)
  {
    id: 'p5r-last-surprise',
    theme: 'p5r',
    seriesLabel: 'Persona 5 Royal',
    seriesShort: 'P5R',
    trackNumber: 1,
    channelCode: 'CH 01',
    trackCode: 'TRACK 01',
    title: 'Last Surprise',
    artist: 'Lyn Inaizumi · Komp. Shoji Meguro',
    vocalist: 'Lyn Inaizumi',
    composer: 'Shoji Meguro',
    mood: 'pertempuran',
    moodLabel: 'Pertempuran',
    context: 'Tema pertempuran normal bergaya acid jazz & funk khas Phantom Thieves.',
    audioPath: 'audio/p5r/last-surprise.mp3',
    durationSec: 235,
    bpmHint: 122,
    accentNote: 'Palace Battle',
  },
  {
    id: 'p5r-life-will-change',
    theme: 'p5r',
    seriesLabel: 'Persona 5 Royal',
    seriesShort: 'P5R',
    trackNumber: 2,
    channelCode: 'CH 02',
    trackCode: 'TRACK 02',
    title: 'Life Will Change',
    artist: 'Lyn Inaizumi · Komp. Shoji Meguro',
    vocalist: 'Lyn Inaizumi',
    composer: 'Shoji Meguro',
    mood: 'semangat',
    moodLabel: 'Semangat',
    context: 'Lagu infiltrasi Palace setelah Calling Card dikirim menjelang pencurian Treasure.',
    audioPath: 'audio/p5r/life-will-change.mp3',
    durationSec: 262,
    bpmHint: 132,
    accentNote: 'Calling Card Heist',
  },
  {
    id: 'p5r-beneath-the-mask',
    theme: 'p5r',
    seriesLabel: 'Persona 5 Royal',
    seriesShort: 'P5R',
    trackNumber: 3,
    channelCode: 'CH 03',
    trackCode: 'TRACK 03',
    title: 'Beneath the Mask',
    artist: 'Lyn Inaizumi · Komp. Shoji Meguro',
    vocalist: 'Lyn Inaizumi',
    composer: 'Shoji Meguro',
    mood: 'santai',
    moodLabel: 'Santai',
    context: 'BGM malam hari tenang di Tokyo dan Café Leblanc.',
    audioPath: 'audio/p5r/beneath-the-mask.mp3',
    durationSec: 277,
    bpmHint: 88,
    accentNote: 'Café Leblanc Night',
  },
  {
    id: 'p5r-rivers-in-the-desert',
    theme: 'p5r',
    seriesLabel: 'Persona 5 Royal',
    seriesShort: 'P5R',
    trackNumber: 4,
    channelCode: 'CH 04',
    trackCode: 'TRACK 04',
    title: 'Rivers in the Desert',
    artist: 'Lyn Inaizumi · Komp. Shoji Meguro',
    vocalist: 'Lyn Inaizumi',
    composer: 'Shoji Meguro',
    mood: 'pertempuran',
    moodLabel: 'Pertempuran',
    context: 'Lagu pertarungan bos klimaks Persona 5 / Royal.',
    audioPath: 'audio/p5r/rivers-in-the-desert.mp3',
    durationSec: 315,
    bpmHint: 138,
    accentNote: 'Climax Boss Battle',
  },
] as const;

const TRACK_MAP = new Map<string, Track>(TRACKS.map((t) => [t.id, t]));

export function getTrackById(id: string | null | undefined): Track | undefined {
  if (!id) return undefined;
  return TRACK_MAP.get(id);
}

export function getTracksByTheme(theme: ThemeId): Track[] {
  return TRACKS.filter((t) => t.theme === theme);
}

export function getTrackAudioUrl(track: Track): string {
  return assetUrl(track.audioPath);
}

export function filterTracks(
  theme: ThemeId,
  query: string,
  mood: MoodFilter,
  options?: { favoritesOnly?: boolean; favorites?: readonly string[] }
): Track[] {
  const q = query.trim().toLowerCase();
  const favSet = options?.favoritesOnly && options.favorites ? new Set(options.favorites) : null;

  return TRACKS.filter((track) => {
    if (track.theme !== theme) return false;
    if (mood !== 'all' && track.mood !== mood) return false;
    if (favSet && !favSet.has(track.id)) return false;
    if (!q) return true;
    return (
      track.title.toLowerCase().includes(q) ||
      track.artist.toLowerCase().includes(q) ||
      track.context.toLowerCase().includes(q) ||
      track.moodLabel.toLowerCase().includes(q)
    );
  });
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
