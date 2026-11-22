import { useCallback, useEffect, useState } from 'react';
import { getSurahMeta } from '../data/surahs';
import { ReaderSettings, ReadingPosition } from '../types';
import { parseReadingUrl } from '../utils/urlRoute';

const SETTINGS_KEY = 'quran-rp-settings-v1';
const POSITION_KEY = 'quran-rp-position-v1';
const PER_SURAH_KEY = 'quran-rp-surah-progress-v1';

interface SurahProgressEntry {
  ayahNumber: number;
  wordIndex: number;
}

type PerSurahProgressMap = Record<number, SurahProgressEntry>;

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'black-yellow', // High-contrast yellow on pure black — classic RP-friendly default
  customTextColor: null,
  customBgColor: null,
  script: 'uthmani',
  fontFamily: 'scheherazade',
  fontWeight: 700,
  fontSize: 56,
  readingWidth: 320,
  readingWidthLandscape: 640,
  wordSpacing: 6,
  verticalPosition: 'center',
  showFrameGuide: false,
  showAyahEndMarker: true,
  showTranslation: false,
  readerMode: false,
  tapMode: 'anywhere-next',
  haptics: true,
  keepAwake: true,
  invertVolumeKeys: false,
  mediaSessionRemote: false,
};

export const DEFAULT_POSITION: ReadingPosition = {
  surahId: 1,
  ayahNumber: 1,
  wordIndex: 0,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

function loadPerSurahProgress(): PerSurahProgressMap {
  try {
    const raw = localStorage.getItem(PER_SURAH_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as PerSurahProgressMap;
  } catch {
    return {};
  }
}

function savePerSurahProgress(position: ReadingPosition): void {
  try {
    const map = loadPerSurahProgress();
    map[position.surahId] = {
      ayahNumber: position.ayahNumber,
      wordIndex: position.wordIndex,
    };
    localStorage.setItem(PER_SURAH_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function getSavedProgressForSurah(surahId: number): SurahProgressEntry | null {
  const map = loadPerSurahProgress();
  return map[surahId] ?? null;
}

function resolveInitialPosition(): ReadingPosition {
  const route = parseReadingUrl();
  if (route.surahId !== null) {
    if (route.ayahNumber !== null) {
      return {
        surahId: route.surahId,
        ayahNumber: route.ayahNumber,
        wordIndex: 0,
      };
    }
    const savedForSurah = getSavedProgressForSurah(route.surahId);
    if (savedForSurah) {
      return {
        surahId: route.surahId,
        ayahNumber: savedForSurah.ayahNumber,
        wordIndex: savedForSurah.wordIndex,
      };
    }
    const meta = getSurahMeta(route.surahId);
    return {
      surahId: route.surahId,
      ayahNumber: meta.bismillahPre ? 0 : 1,
      wordIndex: 0,
    };
  }

  return loadJson(POSITION_KEY, DEFAULT_POSITION);
}

export function useReaderSettings() {
  const [settings, setSettings] = useState<ReaderSettings>(() =>
    loadJson(SETTINGS_KEY, DEFAULT_SETTINGS)
  );

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  const updateSetting = useCallback(
    <K extends keyof ReaderSettings>(key: K, value: ReaderSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  return { settings, updateSetting, updateSettings, resetSettings };
}

export function useReadingPosition() {
  const [position, setPosition] = useState<ReadingPosition>(() =>
    resolveInitialPosition()
  );

  useEffect(() => {
    try {
      localStorage.setItem(POSITION_KEY, JSON.stringify(position));
      savePerSurahProgress(position);
    } catch {
      // Ignore storage errors
    }
  }, [position]);

  return { position, setPosition };
}
