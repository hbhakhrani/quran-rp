export type ScriptType = 'uthmani' | 'indopak';

export type FontFamilyId = 'scheherazade' | 'amiri' | 'noto';

export type ThemeId =
  | 'black-yellow'
  | 'black-white'
  | 'black-amber'
  | 'black-cyan'
  | 'solarized-dark'
  | 'solarized-dark-gold'
  | 'solarized-light'
  | 'navy-yellow'
  | 'navy-white'
  | 'forest-cream'
  | 'charcoal-green'
  | 'plum-white'
  | 'cream-black'
  | 'yellow-black'
  | 'sky-navy'
  | 'mint-black'
  | 'white-black';

export type TapMode = 'anywhere-next' | 'split-rtl' | 'buttons-only';

export type VerticalPosition = 'upper' | 'center' | 'lower';

export interface SurahMeta {
  id: number;
  nameSimple: string;
  nameArabic: string;
  englishMeaning: string;
  versesCount: number;
  bismillahPre: boolean;
  revelationPlace: 'makkah' | 'madinah';
}

export interface VerseData {
  verseKey: string;
  ayahNumber: number;
  text: string;
  translation?: string;
}

export interface ReadingLine {
  id: string;
  ayahNumber: number; // 0 for Bismillah header line
  lineInAyah: number; // 1-based line number within this ayah
  totalLinesInAyah: number;
  startWordIndex: number;
  text: string;
  isBismillah: boolean;
  endsAyah: boolean;
  translation?: string;
  scaleFactor: number; // <= 1 if a single huge word needed gentle fit scaling
}

export interface ReaderSettings {
  theme: ThemeId;
  customTextColor: string | null;
  customBgColor: string | null;
  script: ScriptType;
  fontFamily: FontFamilyId;
  fontWeight: 400 | 700;
  fontSize: number; // px: 28..120
  readingWidth: number; // px: portrait reading width (180..960)
  readingWidthLandscape: number; // px: landscape reading width (180..1200)
  wordSpacing: number; // px: 0..24
  verticalPosition: VerticalPosition;
  showFrameGuide: boolean;
  showAyahEndMarker: boolean;
  showTranslation: boolean;
  readerMode: boolean; // hides all top, progress, and bottom bars
  tapMode: TapMode;
  haptics: boolean;
  keepAwake: boolean;
  invertVolumeKeys: boolean; // default: VolumeDown = next, VolumeUp = prev
  mediaSessionRemote: boolean; // optional silent audio for BT media keys
}

export interface ReadingPosition {
  surahId: number;
  ayahNumber: number;
  wordIndex: number;
}

export interface ThemePalette {
  id: ThemeId;
  label: string;
  bg: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  accentText: string;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  'black-yellow': {
    id: 'black-yellow',
    label: 'Yellow / Black (RP)',
    bg: '#000000',
    surface: '#0d0d00',
    surfaceElevated: '#1a1900',
    text: '#FFE600',
    textMuted: '#C7B630',
    border: '#7A6E00',
    accent: '#FFE600',
    accentText: '#000000',
  },
  'black-white': {
    id: 'black-white',
    label: 'White / Black',
    bg: '#000000',
    surface: '#0d0d0d',
    surfaceElevated: '#1a1a1a',
    text: '#FFFFFF',
    textMuted: '#B8B8B8',
    border: '#555555',
    accent: '#FFFFFF',
    accentText: '#000000',
  },
  'black-amber': {
    id: 'black-amber',
    label: 'Amber / Black',
    bg: '#000000',
    surface: '#0f0a00',
    surfaceElevated: '#1f1500',
    text: '#FFB300',
    textMuted: '#C48A14',
    border: '#7A5500',
    accent: '#FFB300',
    accentText: '#000000',
  },
  'black-cyan': {
    id: 'black-cyan',
    label: 'Cyan / Black',
    bg: '#000000',
    surface: '#001012',
    surfaceElevated: '#001F24',
    text: '#5CE1E6',
    textMuted: '#3FA4A8',
    border: '#1F6C70',
    accent: '#5CE1E6',
    accentText: '#000000',
  },
  'solarized-dark': {
    id: 'solarized-dark',
    label: 'Solarized Dark',
    bg: '#002B36',
    surface: '#073642',
    surfaceElevated: '#0D4554',
    text: '#FDF6E3',
    textMuted: '#93A1A1',
    border: '#586E75',
    accent: '#2AA198',
    accentText: '#002B36',
  },
  'solarized-dark-gold': {
    id: 'solarized-dark-gold',
    label: 'Solarized Dark Gold',
    bg: '#002B36',
    surface: '#073642',
    surfaceElevated: '#0D4554',
    text: '#E3B422',
    textMuted: '#93A1A1',
    border: '#586E75',
    accent: '#E3B422',
    accentText: '#002B36',
  },
  'solarized-light': {
    id: 'solarized-light',
    label: 'Solarized Light',
    bg: '#FDF6E3',
    surface: '#EEE8D5',
    surfaceElevated: '#E2DAC2',
    text: '#002B36',
    textMuted: '#586E75',
    border: '#839496',
    accent: '#073642',
    accentText: '#FDF6E3',
  },
  'navy-yellow': {
    id: 'navy-yellow',
    label: 'Yellow / Deep Navy',
    bg: '#001433',
    surface: '#001E4D',
    surfaceElevated: '#002B6B',
    text: '#FFE600',
    textMuted: '#D6C647',
    border: '#4D78B8',
    accent: '#FFE600',
    accentText: '#001433',
  },
  'navy-white': {
    id: 'navy-white',
    label: 'White / Deep Navy',
    bg: '#00183D',
    surface: '#002459',
    surfaceElevated: '#00327A',
    text: '#FFFFFF',
    textMuted: '#BBD1F2',
    border: '#5A84C4',
    accent: '#FFFFFF',
    accentText: '#00183D',
  },
  'forest-cream': {
    id: 'forest-cream',
    label: 'Cream / Deep Forest',
    bg: '#062417',
    surface: '#0B3623',
    surfaceElevated: '#124D33',
    text: '#FFF8D6',
    textMuted: '#C8D9BD',
    border: '#4C8A6B',
    accent: '#FFF8D6',
    accentText: '#062417',
  },
  'charcoal-green': {
    id: 'charcoal-green',
    label: 'Lime / Charcoal',
    bg: '#101410',
    surface: '#192119',
    surfaceElevated: '#233023',
    text: '#7CFF6B',
    textMuted: '#65C45A',
    border: '#3F7A39',
    accent: '#7CFF6B',
    accentText: '#101410',
  },
  'plum-white': {
    id: 'plum-white',
    label: 'White / Deep Plum',
    bg: '#1F0826',
    surface: '#300E3B',
    surfaceElevated: '#451654',
    text: '#FFFFFF',
    textMuted: '#DFC2E8',
    border: '#8E59A3',
    accent: '#FFFFFF',
    accentText: '#1F0826',
  },
  'cream-black': {
    id: 'cream-black',
    label: 'Black / Warm Cream',
    bg: '#FAF3DC',
    surface: '#F0E6C2',
    surfaceElevated: '#E5D7A8',
    text: '#000000',
    textMuted: '#3B3420',
    border: '#6E6138',
    accent: '#000000',
    accentText: '#FAF3DC',
  },
  'yellow-black': {
    id: 'yellow-black',
    label: 'Black / Soft Yellow',
    bg: '#FFF066',
    surface: '#F2E04B',
    surfaceElevated: '#E6D132',
    text: '#000000',
    textMuted: '#2B2600',
    border: '#5C5200',
    accent: '#000000',
    accentText: '#FFF066',
  },
  'sky-navy': {
    id: 'sky-navy',
    label: 'Navy / Soft Sky',
    bg: '#DCEEFF',
    surface: '#C7E2FC',
    surfaceElevated: '#B0D4F7',
    text: '#001233',
    textMuted: '#1B3663',
    border: '#4A6FA3',
    accent: '#001233',
    accentText: '#DCEEFF',
  },
  'mint-black': {
    id: 'mint-black',
    label: 'Black / Soft Mint',
    bg: '#DDF7E3',
    surface: '#C6EBCF',
    surfaceElevated: '#AFDFBB',
    text: '#000000',
    textMuted: '#1B3D24',
    border: '#3F734D',
    accent: '#000000',
    accentText: '#DDF7E3',
  },
  'white-black': {
    id: 'white-black',
    label: 'Black / White',
    bg: '#FFFFFF',
    surface: '#F2F2F2',
    surfaceElevated: '#E4E4E4',
    text: '#000000',
    textMuted: '#3A3A3A',
    border: '#444444',
    accent: '#000000',
    accentText: '#FFFFFF',
  },
};

export const FONT_FAMILIES: Record<FontFamilyId, { label: string; css: string }> = {
  scheherazade: {
    label: 'Scheherazade New (Crisp)',
    css: '"Scheherazade New", "Traditional Arabic", serif',
  },
  amiri: {
    label: 'Amiri Quran (Classic)',
    css: '"Amiri Quran", "Scheherazade New", serif',
  },
  noto: {
    label: 'Noto Naskh Arabic (Clean)',
    css: '"Noto Naskh Arabic", "Scheherazade New", sans-serif',
  },
};
