import { getSurahMeta } from '../data/surahs';

export interface ParsedRoute {
  surahId: number | null;
  ayahNumber: number | null;
  isSurahShortcutPage: boolean;
  shortcutSurahId: number | null;
}

function clampSurah(raw: string | null): number | null {
  if (!raw) return null;
  const n = parseInt(raw, 10);
  if (Number.isNaN(n) || n < 1 || n > 114) return null;
  return n;
}

function clampAyah(surahId: number, raw: string | null): number | null {
  if (!raw) return null;
  const n = parseInt(raw, 10);
  if (Number.isNaN(n)) return null;
  const meta = getSurahMeta(surahId);
  const minAyah = meta.bismillahPre ? 0 : 1;
  return Math.min(meta.versesCount, Math.max(minAyah, n));
}

export function parseReadingUrl(): ParsedRoute {
  if (typeof window === 'undefined') {
    return {
      surahId: null,
      ayahNumber: null,
      isSurahShortcutPage: false,
      shortcutSurahId: null,
    };
  }

  const { pathname, search } = window.location;
  const params = new URLSearchParams(search);

  // Match /surah/36 or /surah/36/ or /surah/36/12
  const pathMatch = pathname.match(/^\/surah\/(\d+)(?:\/(\d+))?\/?$/i);
  if (pathMatch) {
    const surahId = clampSurah(pathMatch[1]);
    if (surahId !== null) {
      const ayahRaw = pathMatch[2] ?? params.get('ayah');
      const ayahNumber = clampAyah(surahId, ayahRaw);
      return {
        surahId,
        ayahNumber,
        isSurahShortcutPage: true,
        shortcutSurahId: surahId,
      };
    }
  }

  // Fallback query format: /?surah=36&ayah=12
  const querySurah = clampSurah(params.get('surah'));
  if (querySurah !== null) {
    const ayahNumber = clampAyah(querySurah, params.get('ayah'));
    return {
      surahId: querySurah,
      ayahNumber,
      isSurahShortcutPage: false,
      shortcutSurahId: null,
    };
  }

  return {
    surahId: null,
    ayahNumber: null,
    isSurahShortcutPage: false,
    shortcutSurahId: null,
  };
}

export function getSurahBookmarkPath(surahId: number, ayahNumber?: number): string {
  if (typeof ayahNumber === 'number' && ayahNumber >= 1) {
    return `/surah/${surahId}?ayah=${ayahNumber}`;
  }
  return `/surah/${surahId}`;
}

export function getSurahBookmarkUrl(surahId: number, ayahNumber?: number): string {
  if (typeof window === 'undefined') {
    return getSurahBookmarkPath(surahId, ayahNumber);
  }
  return `${window.location.origin}${getSurahBookmarkPath(surahId, ayahNumber)}`;
}

/**
 * Updates document title, favicon, apple-touch-icon, and manifest link dynamically
 * so in-place SPA route changes keep icons & metadata aligned with the active Surah.
 */
export function syncDocumentHeadForSurah(surahId: number, surahName: string): void {
  if (typeof document === 'undefined') return;

  const shortTitle = `${surahId} ${surahName}`;
  document.title = `${surahId}. ${surahName} — Noor Line`;

  const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (appleTitle) {
    appleTitle.setAttribute('content', shortTitle);
  }

  const icon192 = `/icons/surah/${surahId}-192.png`;
  const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleIcon) {
    appleIcon.setAttribute('href', icon192);
  }

  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (manifestLink && window.location.pathname.startsWith('/surah/')) {
    manifestLink.setAttribute('href', `/surah/${surahId}/manifest.json`);
  }
}

