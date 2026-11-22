import { FALLBACK_SURAHS } from '../data/fallbackSurahs';
import { SURAHS } from '../data/surahs';
import { ScriptType, VerseData } from '../types';
import {
  clearOfflineStore,
  getOfflineSurah,
  getOfflineSurahIds,
  getOfflineTranslation,
  saveOfflineSurah,
  saveOfflineSurahsBatch,
  saveOfflineTranslation,
  saveOfflineTranslationsBatch,
} from './offlineStore';

const API_BASE = 'https://api.quran.com/api/v4';
const TRANSLATION_ID = 131; // Dr. Mustafa Khattab, The Clear Quran

interface QuranApiVerse {
  id: number;
  verse_key: string;
  text_uthmani?: string;
  text_indopak?: string;
  text_indopak_nastaleeq?: string;
}

interface QuranApiTranslation {
  resource_id: number;
  text: string;
  verse_key?: string;
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapRawVerse(v: QuranApiVerse, fallbackAyahIndex: number): VerseData {
  const parts = v.verse_key.split(':');
  const ayahNumber = Number(parts[1]) || fallbackAyahIndex + 1;
  const text = v.text_uthmani ?? v.text_indopak_nastaleeq ?? v.text_indopak ?? '';
  return {
    verseKey: v.verse_key,
    ayahNumber,
    text: text.trim(),
  };
}

async function fetchScriptVerses(
  surahId: number,
  script: ScriptType,
  signal?: AbortSignal
): Promise<QuranApiVerse[]> {
  if (script === 'uthmani') {
    const res = await fetch(`${API_BASE}/quran/verses/uthmani?chapter_number=${surahId}`, {
      signal,
    });
    if (!res.ok) throw new Error(`Quran API returned ${res.status}`);
    const data = (await res.json()) as { verses?: QuranApiVerse[] };
    if (!data.verses || data.verses.length === 0) {
      throw new Error('No verses returned from Quran API');
    }
    return data.verses;
  }

  // IndoPak: try modern indopak_nastaleeq first, fallback to legacy indopak
  try {
    const res = await fetch(
      `${API_BASE}/quran/verses/indopak_nastaleeq?chapter_number=${surahId}`,
      { signal }
    );
    if (res.ok) {
      const data = (await res.json()) as { verses?: QuranApiVerse[] };
      if (data.verses && data.verses.length > 0) {
        return data.verses;
      }
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
  }

  const fallbackRes = await fetch(
    `${API_BASE}/quran/verses/indopak?chapter_number=${surahId}`,
    { signal }
  );
  if (!fallbackRes.ok) throw new Error(`Quran API returned ${fallbackRes.status}`);
  const fallbackData = (await fallbackRes.json()) as { verses?: QuranApiVerse[] };
  if (!fallbackData.verses || fallbackData.verses.length === 0) {
    throw new Error('No IndoPak verses returned from Quran API');
  }
  return fallbackData.verses;
}

async function fetchTranslationsForSurah(
  surahId: number,
  signal?: AbortSignal
): Promise<string[] | null> {
  try {
    const res = await fetch(
      `${API_BASE}/quran/translations/${TRANSLATION_ID}?chapter_number=${surahId}`,
      { signal }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { translations?: QuranApiTranslation[] };
    if (!data.translations) return null;
    return data.translations.map((t) => stripHtmlTags(t.text));
  } catch {
    return null;
  }
}

export interface FetchSurahResult {
  verses: VerseData[];
  fromOfflineFallback: boolean;
  fromOfflineStore: boolean;
}

export async function fetchSurahVerses(
  surahId: number,
  script: ScriptType,
  includeTranslation: boolean,
  signal?: AbortSignal
): Promise<FetchSurahResult> {
  // 1. Check IndexedDB offline store first for instant 0ms loading
  const [cachedVerses, cachedTr] = await Promise.all([
    getOfflineSurah(surahId, script),
    includeTranslation ? getOfflineTranslation(surahId) : Promise.resolve(null),
  ]);

  if (cachedVerses && (!includeTranslation || cachedTr)) {
    const merged = cachedVerses.map((v, idx) => ({
      ...v,
      translation: cachedTr?.[idx] ?? v.translation,
    }));
    return { verses: merged, fromOfflineFallback: false, fromOfflineStore: true };
  }

  // If we already have Arabic verses offline and only need translation, try fetching translation
  if (cachedVerses && includeTranslation && !cachedTr) {
    const fetchedTr = await fetchTranslationsForSurah(surahId, signal);
    if (fetchedTr) {
      await saveOfflineTranslation(surahId, fetchedTr);
    }
    const merged = cachedVerses.map((v, idx) => ({
      ...v,
      translation: fetchedTr?.[idx] ?? v.translation,
    }));
    return { verses: merged, fromOfflineFallback: false, fromOfflineStore: true };
  }

  // 2. Fetch live from Quran.com API v4 and save to IndexedDB
  try {
    const [rawVerses, translations] = await Promise.all([
      fetchScriptVerses(surahId, script, signal),
      includeTranslation ? fetchTranslationsForSurah(surahId, signal) : Promise.resolve(null),
    ]);

    const baseVerses: VerseData[] = rawVerses.map((v, idx) => mapRawVerse(v, idx));
    await saveOfflineSurah(surahId, script, baseVerses);
    if (translations) {
      await saveOfflineTranslation(surahId, translations);
    }

    const merged = baseVerses.map((v, idx) => ({
      ...v,
      translation: translations?.[idx],
    }));

    return { verses: merged, fromOfflineFallback: false, fromOfflineStore: false };
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
    const fallback = FALLBACK_SURAHS[surahId];
    if (fallback) {
      return { verses: fallback, fromOfflineFallback: true, fromOfflineStore: true };
    }
    throw err;
  }
}

export interface OfflineDownloadProgress {
  completedSurahs: number;
  totalSurahs: number;
  stage: string;
}

/**
 * Downloads all 114 Surahs for the active script (and optionally English translation)
 * into IndexedDB + triggers Service Worker Google Font caching for 100% offline reading.
 */
export async function downloadFullQuranOffline(
  script: ScriptType,
  includeTranslation: boolean,
  onProgress?: (p: OfflineDownloadProgress) => void
): Promise<void> {
  // Tell active Service Worker to cache all Arabic Google Fonts for offline use
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'WARM_FONTS' });
  }

  onProgress?.({
    completedSurahs: 0,
    totalSurahs: 114,
    stage: `Downloading full Quran (${script === 'uthmani' ? 'Uthmani' : 'IndoPak'})…`,
  });

  // Fast single-request bulk download of all 6,236 verses
  const bulkEndpoints =
    script === 'uthmani'
      ? [`${API_BASE}/quran/verses/uthmani`]
      : [`${API_BASE}/quran/verses/indopak_nastaleeq`, `${API_BASE}/quran/verses/indopak`];

  let bulkVerses: QuranApiVerse[] | null = null;
  for (const url of bulkEndpoints) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as { verses?: QuranApiVerse[] };
        if (data.verses && data.verses.length >= 6000) {
          bulkVerses = data.verses;
          break;
        }
      }
    } catch {
      // Try next endpoint or batched fallback
    }
  }

  if (bulkVerses) {
    const grouped = new Map<number, VerseData[]>();
    for (const raw of bulkVerses) {
      const parts = raw.verse_key.split(':');
      const surahId = Number(parts[0]);
      if (!surahId || surahId < 1 || surahId > 114) continue;
      const list = grouped.get(surahId) ?? [];
      list.push(mapRawVerse(raw, list.length));
      grouped.set(surahId, list);
    }

    onProgress?.({
      completedSurahs: 114,
      totalSurahs: 114,
      stage: 'Saving 114 Surahs to device…',
    });
    await saveOfflineSurahsBatch(script, grouped);
  } else {
    // Resilient batched per-Surah fallback (6 concurrent requests at a time)
    const batchSize = 6;
    let done = 0;
    for (let i = 0; i < SURAHS.length; i += batchSize) {
      const slice = SURAHS.slice(i, i + batchSize);
      const batchMap = new Map<number, VerseData[]>();
      await Promise.all(
        slice.map(async (s) => {
          const rawVerses = await fetchScriptVerses(s.id, script);
          batchMap.set(
            s.id,
            rawVerses.map((v, idx) => mapRawVerse(v, idx))
          );
        })
      );
      await saveOfflineSurahsBatch(script, batchMap);
      done += slice.length;
      onProgress?.({
        completedSurahs: done,
        totalSurahs: 114,
        stage: `Downloaded ${done} / 114 Surahs…`,
      });
    }
  }

  // Optionally also cache all English translations offline
  if (includeTranslation) {
    onProgress?.({
      completedSurahs: 114,
      totalSurahs: 114,
      stage: 'Downloading English translation…',
    });
    try {
      const res = await fetch(`${API_BASE}/quran/translations/${TRANSLATION_ID}`);
      if (res.ok) {
        const data = (await res.json()) as { translations?: QuranApiTranslation[] };
        if (data.translations && data.translations.length >= 6000) {
          const trBySurah = new Map<number, string[]>();
          let cursor = 0;
          for (const s of SURAHS) {
            const slice = data.translations
              .slice(cursor, cursor + s.versesCount)
              .map((t) => stripHtmlTags(t.text));
            trBySurah.set(s.id, slice);
            cursor += s.versesCount;
          }
          await saveOfflineTranslationsBatch(trBySurah);
        }
      }
    } catch {
      // Ignore optional translation failure — Arabic text is already saved offline
    }
  }

  onProgress?.({
    completedSurahs: 114,
    totalSurahs: 114,
    stage: 'All 114 Surahs ready offline!',
  });
}

export { getOfflineSurahIds, clearOfflineStore };
