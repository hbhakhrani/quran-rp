import { ScriptType, VerseData } from '../types';

const DB_NAME = 'noor-line-offline-db';
const DB_VERSION = 1;
const STORE_SURAHS = 'surahs';
const STORE_TRANSLATIONS = 'translations';

interface StoredSurahRecord {
  key: string; // `${script}:${surahId}`
  script: ScriptType;
  surahId: number;
  verses: VerseData[];
  savedAt: number;
}

interface StoredTranslationRecord {
  key: string; // `tr:${surahId}`
  surahId: number;
  texts: string[];
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SURAHS)) {
          db.createObjectStore(STORE_SURAHS, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_TRANSLATIONS)) {
          db.createObjectStore(STORE_TRANSLATIONS, { keyPath: 'key' });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function getOfflineSurah(
  surahId: number,
  script: ScriptType
): Promise<VerseData[] | null> {
  const db = await openDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SURAHS, 'readonly');
      const req = tx.objectStore(STORE_SURAHS).get(`${script}:${surahId}`);
      req.onsuccess = () => {
        const rec = req.result as StoredSurahRecord | undefined;
        resolve(rec?.verses && rec.verses.length > 0 ? rec.verses : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOfflineSurah(
  surahId: number,
  script: ScriptType,
  verses: VerseData[]
): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SURAHS, 'readwrite');
      const rec: StoredSurahRecord = {
        key: `${script}:${surahId}`,
        script,
        surahId,
        verses,
        savedAt: Date.now(),
      };
      tx.objectStore(STORE_SURAHS).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveOfflineSurahsBatch(
  script: ScriptType,
  bySurah: Map<number, VerseData[]>
): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SURAHS, 'readwrite');
      const store = tx.objectStore(STORE_SURAHS);
      const now = Date.now();
      bySurah.forEach((verses, surahId) => {
        const rec: StoredSurahRecord = {
          key: `${script}:${surahId}`,
          script,
          surahId,
          verses,
          savedAt: now,
        };
        store.put(rec);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getOfflineTranslation(surahId: number): Promise<string[] | null> {
  const db = await openDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_TRANSLATIONS, 'readonly');
      const req = tx.objectStore(STORE_TRANSLATIONS).get(`tr:${surahId}`);
      req.onsuccess = () => {
        const rec = req.result as StoredTranslationRecord | undefined;
        resolve(rec?.texts && rec.texts.length > 0 ? rec.texts : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOfflineTranslation(
  surahId: number,
  texts: string[]
): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_TRANSLATIONS, 'readwrite');
      const rec: StoredTranslationRecord = {
        key: `tr:${surahId}`,
        surahId,
        texts,
        savedAt: Date.now(),
      };
      tx.objectStore(STORE_TRANSLATIONS).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveOfflineTranslationsBatch(
  bySurah: Map<number, string[]>
): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_TRANSLATIONS, 'readwrite');
      const store = tx.objectStore(STORE_TRANSLATIONS);
      const now = Date.now();
      bySurah.forEach((texts, surahId) => {
        const rec: StoredTranslationRecord = {
          key: `tr:${surahId}`,
          surahId,
          texts,
          savedAt: now,
        };
        store.put(rec);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getOfflineSurahIds(script: ScriptType): Promise<Set<number>> {
  const db = await openDb();
  const ids = new Set<number>([1, 112, 113, 114]); // Bundled fallback surahs always available
  if (!db) return ids;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SURAHS, 'readonly');
      const req = tx.objectStore(STORE_SURAHS).getAllKeys();
      req.onsuccess = () => {
        const prefix = `${script}:`;
        for (const rawKey of req.result) {
          if (typeof rawKey === 'string' && rawKey.startsWith(prefix)) {
            const num = Number(rawKey.slice(prefix.length));
            if (num >= 1 && num <= 114) ids.add(num);
          }
        }
        resolve(ids);
      };
      req.onerror = () => resolve(ids);
    } catch {
      resolve(ids);
    }
  });
}

export async function clearOfflineStore(): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_SURAHS, STORE_TRANSLATIONS], 'readwrite');
      tx.objectStore(STORE_SURAHS).clear();
      tx.objectStore(STORE_TRANSLATIONS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
