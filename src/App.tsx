import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AyahPicker } from './components/AyahPicker';
import { SettingsDrawer } from './components/SettingsDrawer';
import { SurahPicker } from './components/SurahPicker';
import { getSurahMeta } from './data/surahs';
import { usePwa } from './hooks/usePwa';
import { useReaderSettings, useReadingPosition } from './hooks/useSettings';
import { useWakeLock } from './hooks/useWakeLock';
import {
  clearOfflineStore,
  downloadFullQuranOffline,
  fetchSurahVerses,
  getOfflineSurahIds,
} from './services/quranApi';
import { FONT_FAMILIES, THEMES, VerseData } from './types';
import { buildDynamicPalette } from './utils/colorUtils';
import { buildReadingLines, findLineIndexForPosition } from './utils/lineBreaker';
import { MediaSessionRemoteController } from './utils/mediaSessionNav';
import {
  getSurahBookmarkPath,
  parseReadingUrl,
  syncDocumentHeadForSurah,
} from './utils/urlRoute';

type ActivePanel = 'none' | 'surah' | 'ayah' | 'settings';

interface ViewportMetrics {
  width: number;
  height: number;
  stageWidth: number;
  isLandscape: boolean;
}

function readViewportMetrics(stageEl: HTMLElement | null): ViewportMetrics {
  if (typeof window === 'undefined') {
    return { width: 390, height: 844, stageWidth: 390, isLandscape: false };
  }
  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(vv?.height ?? window.innerHeight);
  const stageWidth = stageEl ? Math.round(stageEl.clientWidth) : width;
  return {
    width,
    height,
    stageWidth: stageWidth > 0 ? stageWidth : width,
    isLandscape: width > height,
  };
}

export function App() {
  const { settings, updateSetting, updateSettings, resetSettings } = useReaderSettings();
  const { position, setPosition } = useReadingPosition();

  const [verses, setVerses] = useState<VerseData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [offlineFallback, setOfflineFallback] = useState<boolean>(false);
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [fontLoadTick, setFontLoadTick] = useState<number>(0);
  const [retryTick, setRetryTick] = useState<number>(0);
  const [mediaSessionNotice, setMediaSessionNotice] = useState<string | null>(null);
  const [showReaderHint, setShowReaderHint] = useState<boolean>(false);
  const [offlineSurahIds, setOfflineSurahIds] = useState<Set<number>>(
    () => new Set([1, 112, 113, 114])
  );
  const [offlineDownloading, setOfflineDownloading] = useState<boolean>(false);
  const [offlineProgressText, setOfflineProgressText] = useState<string | null>(null);
  const [offlineProgressPct, setOfflineProgressPct] = useState<number>(0);

  const pwa = usePwa();
  const [currentRoute, setCurrentRoute] = useState(() => parseReadingUrl());
  const isOnCurrentSurahBookmarkPage =
    currentRoute.isSurahShortcutPage && currentRoute.shortcutSurahId === position.surahId;

  const stageRef = useRef<HTMLElement | null>(null);
  const [viewport, setViewport] = useState<ViewportMetrics>(() =>
    readViewportMetrics(null)
  );

  const surah = useMemo(() => getSurahMeta(position.surahId), [position.surahId]);

  useEffect(() => {
    syncDocumentHeadForSurah(surah.id, surah.nameSimple);
  }, [surah.id, surah.nameSimple]);

  // Keep reading state in sync if the user uses browser Back / Forward buttons
  useEffect(() => {
    const onPopState = () => {
      const nextRoute = parseReadingUrl();
      setCurrentRoute(nextRoute);
      if (nextRoute.surahId !== null) {
        const meta = getSurahMeta(nextRoute.surahId);
        setPosition({
          surahId: nextRoute.surahId,
          ayahNumber: nextRoute.ayahNumber ?? (meta.bismillahPre ? 0 : 1),
          wordIndex: 0,
        });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [setPosition]);

  const handleOpenSurahBookmarkPage = useCallback((surahId: number) => {
    window.location.assign(getSurahBookmarkPath(surahId));
  }, []);
  const basePalette = THEMES[settings.theme] ?? THEMES['black-yellow'];
  const palette = useMemo(() => {
    if (settings.customTextColor || settings.customBgColor) {
      return buildDynamicPalette(
        settings.customBgColor ?? basePalette.bg,
        settings.customTextColor ?? basePalette.text,
        basePalette.id
      );
    }
    return basePalette;
  }, [settings.customTextColor, settings.customBgColor, basePalette]);
  const isReaderMode = settings.readerMode && activePanel === 'none';

  // Keep screen awake when enabled
  useWakeLock(settings.keepAwake);

  // Apply theme CSS variables to :root
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--bg', palette.bg);
    root.style.setProperty('--surface', palette.surface);
    root.style.setProperty('--surface-elevated', palette.surfaceElevated);
    root.style.setProperty('--text', palette.text);
    root.style.setProperty('--text-muted', palette.textMuted);
    root.style.setProperty('--border', palette.border);
    root.style.setProperty('--accent', palette.accent);
    root.style.setProperty('--accent-text', palette.accentText);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', palette.bg);
    }
  }, [palette]);

  // Robustly track portrait <-> landscape orientation & actual stage width for instant reflow
  useEffect(() => {
    let rafId = 0;
    let delayedTimer = 0;

    const syncMetrics = () => {
      const next = readViewportMetrics(stageRef.current);
      setViewport((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.stageWidth === next.stageWidth &&
        prev.isLandscape === next.isLandscape
          ? prev
          : next
      );
    };

    const scheduleSync = () => {
      syncMetrics();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(syncMetrics);
      // Mobile Safari often finishes updating visualViewport ~120ms after orientationchange
      window.clearTimeout(delayedTimer);
      delayedTimer = window.setTimeout(syncMetrics, 160);
    };

    scheduleSync();

    window.addEventListener('resize', scheduleSync);
    window.addEventListener('orientationchange', scheduleSync);
    window.visualViewport?.addEventListener('resize', scheduleSync);
    window.screen?.orientation?.addEventListener?.('change', scheduleSync);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && stageRef.current) {
      observer = new ResizeObserver(() => syncMetrics());
      observer.observe(stageRef.current);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(delayedTimer);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('orientationchange', scheduleSync);
      window.visualViewport?.removeEventListener('resize', scheduleSync);
      window.screen?.orientation?.removeEventListener?.('change', scheduleSync);
      observer?.disconnect();
    };
  }, []);

  // Brief auto-fading hint whenever entering Reader Mode
  useEffect(() => {
    if (!isReaderMode) {
      setShowReaderHint(false);
      return;
    }
    setShowReaderHint(true);
    const timer = window.setTimeout(() => setShowReaderHint(false), 2800);
    return () => window.clearTimeout(timer);
  }, [isReaderMode]);

  // Re-measure Arabic line widths once web fonts finish loading
  useEffect(() => {
    let active = true;
    if ('fonts' in document) {
      document.fonts.ready.then(() => {
        if (active) setFontLoadTick((t) => t + 1);
      });
    }
    return () => {
      active = false;
    };
  }, [settings.fontFamily, settings.fontWeight]);

  // Refresh offline Surah count whenever script changes
  const refreshOfflineIds = useCallback(() => {
    void getOfflineSurahIds(settings.script).then((ids) => setOfflineSurahIds(ids));
  }, [settings.script]);

  useEffect(() => {
    refreshOfflineIds();
  }, [refreshOfflineIds]);

  const handleDownloadAllOffline = useCallback(async () => {
    if (offlineDownloading) return;
    setOfflineDownloading(true);
    setOfflineProgressPct(5);
    setOfflineProgressText('Starting full Quran download…');
    try {
      await downloadFullQuranOffline(
        settings.script,
        settings.showTranslation,
        (progress) => {
          setOfflineProgressText(progress.stage);
          setOfflineProgressPct(
            Math.round((progress.completedSurahs / progress.totalSurahs) * 100)
          );
        }
      );
      refreshOfflineIds();
    } catch {
      setOfflineProgressText('Download failed. Check your connection and try again.');
    } finally {
      setOfflineDownloading(false);
    }
  }, [offlineDownloading, settings.script, settings.showTranslation, refreshOfflineIds]);

  const handleClearOffline = useCallback(async () => {
    await clearOfflineStore();
    setOfflineProgressText('Downloaded Surahs cleared.');
    refreshOfflineIds();
  }, [refreshOfflineIds]);

  const handleForceRefreshApp = useCallback(async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => k.startsWith('noor-line-app-'))
            .map((k) => caches.delete(k))
        );
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // Ignore cache/SW cleanup errors and still reload
    }
    window.location.reload();
  }, []);

  // Fetch current Surah verses (from IndexedDB offline store or Quran.com API v4)
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchSurahVerses(
      position.surahId,
      settings.script,
      settings.showTranslation,
      controller.signal
    )
      .then((result) => {
        setVerses(result.verses);
        setOfflineFallback(result.fromOfflineFallback);
        setLoading(false);
        refreshOfflineIds();
      })
      .catch((err: Error) => {
        if (err.name === 'AbortError') return;
        setError(
          'Could not load this Surah. Please check your internet connection or download the Quran for offline reading in Controls.'
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [position.surahId, settings.script, settings.showTranslation, retryTick, refreshOfflineIds]);

  // Orientation-aware reading width: automatically reflows on portrait <-> landscape rotation
  const maxAllowedWidth = Math.max(200, viewport.stageWidth - 24);
  const preferredWidth = viewport.isLandscape
    ? settings.readingWidthLandscape
    : settings.readingWidth;
  const effectiveReadingWidth = Math.min(preferredWidth, maxAllowedWidth);

  // Dynamically build single visual lines matching active orientation width & font settings
  const lines = useMemo(() => {
    if (verses.length === 0) return [];
    return buildReadingLines(surah, verses, {
      maxWidthPx: effectiveReadingWidth,
      fontSizePx: settings.fontSize,
      fontFamily: settings.fontFamily,
      fontWeight: settings.fontWeight,
      wordSpacingPx: settings.wordSpacing,
      showAyahEndMarker: settings.showAyahEndMarker,
      script: settings.script,
    });
    // fontLoadTick ensures recalculation right after web fonts load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    surah,
    verses,
    effectiveReadingWidth,
    settings.fontSize,
    settings.fontFamily,
    settings.fontWeight,
    settings.wordSpacing,
    settings.showAyahEndMarker,
    settings.script,
    fontLoadTick,
  ]);

  const currentLineIndex = useMemo(
    () => findLineIndexForPosition(lines, position.ayahNumber, position.wordIndex),
    [lines, position.ayahNumber, position.wordIndex]
  );

  const currentLine = lines[currentLineIndex] ?? null;
  const isAtStartOfSurah = currentLineIndex <= 0;
  const isAtEndOfSurah = lines.length > 0 && currentLineIndex >= lines.length - 1;

  const triggerHaptic = useCallback(
    (isStrong: boolean) => {
      if (!settings.haptics || typeof navigator === 'undefined' || !navigator.vibrate) {
        return;
      }
      try {
        navigator.vibrate(isStrong ? [18, 35, 18] : 12);
      } catch {
        // Ignore vibrate failures
      }
    },
    [settings.haptics]
  );

  const exitReaderMode = useCallback(() => {
    triggerHaptic(true);
    updateSetting('readerMode', false);
  }, [triggerHaptic, updateSetting]);

  const enterReaderMode = useCallback(() => {
    setActivePanel('none');
    triggerHaptic(false);
    updateSetting('readerMode', true);
  }, [triggerHaptic, updateSetting]);

  const goNextLine = useCallback(() => {
    if (lines.length === 0) return;

    if (currentLineIndex < lines.length - 1) {
      const next = lines[currentLineIndex + 1];
      const prevAyah = lines[currentLineIndex]?.ayahNumber;
      triggerHaptic(next.ayahNumber !== prevAyah);
      setPosition({
        surahId: position.surahId,
        ayahNumber: next.ayahNumber,
        wordIndex: next.startWordIndex,
      });
    } else if (position.surahId < 114) {
      const nextSurah = getSurahMeta(position.surahId + 1);
      triggerHaptic(true);
      setPosition({
        surahId: nextSurah.id,
        ayahNumber: nextSurah.bismillahPre ? 0 : 1,
        wordIndex: 0,
      });
    }
  }, [lines, currentLineIndex, position.surahId, setPosition, triggerHaptic]);

  const goPrevLine = useCallback(() => {
    if (lines.length === 0) return;

    if (currentLineIndex > 0) {
      const prev = lines[currentLineIndex - 1];
      const currAyah = lines[currentLineIndex]?.ayahNumber;
      triggerHaptic(prev.ayahNumber !== currAyah);
      setPosition({
        surahId: position.surahId,
        ayahNumber: prev.ayahNumber,
        wordIndex: prev.startWordIndex,
      });
    } else if (position.surahId > 1) {
      const prevSurah = getSurahMeta(position.surahId - 1);
      triggerHaptic(true);
      setPosition({
        surahId: prevSurah.id,
        ayahNumber: prevSurah.versesCount,
        wordIndex: 0,
      });
    }
  }, [lines, currentLineIndex, position.surahId, setPosition, triggerHaptic]);

  // Keep latest callbacks in refs for MediaSession and global keyboard listeners
  const goNextRef = useRef(goNextLine);
  const goPrevRef = useRef(goPrevLine);
  goNextRef.current = goNextLine;
  goPrevRef.current = goPrevLine;

  // Optional Media Session Bluetooth Remote controller
  const mediaRemoteRef = useRef<MediaSessionRemoteController | null>(null);
  const mediaSessionSupported =
    typeof navigator !== 'undefined' && 'mediaSession' in navigator;

  useEffect(() => {
    mediaRemoteRef.current = new MediaSessionRemoteController();
    return () => {
      mediaRemoteRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!mediaRemoteRef.current) return;
    const title = currentLine
      ? `${surah.nameSimple} • ${
          currentLine.isBismillah ? 'Bismillah' : `Ayah ${currentLine.ayahNumber}`
        }`
      : surah.nameSimple;
    mediaRemoteRef.current.updateMetadata(title);
  }, [surah.nameSimple, currentLine]);

  const handleToggleMediaSession = useCallback(
    async (enabled: boolean) => {
      updateSetting('mediaSessionRemote', enabled);
      setMediaSessionNotice(null);

      if (!mediaRemoteRef.current) return;

      if (enabled) {
        const title = `${surah.nameSimple} • Ayah ${Math.max(1, position.ayahNumber)}`;
        const ok = await mediaRemoteRef.current.start(
          () => goNextRef.current(),
          () => goPrevRef.current(),
          title
        );
        if (!ok) {
          updateSetting('mediaSessionRemote', false);
          setMediaSessionNotice(
            'Browser blocked background media session. Tap again to retry.'
          );
        }
      } else {
        mediaRemoteRef.current.stop();
      }
    },
    [surah.nameSimple, position.ayahNumber, updateSetting]
  );

  // Global keyboard & hardware volume key listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activePanel === 'surah' || activePanel === 'ayah') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const key = e.key;

      // Escape exits Reader Mode
      if (key === 'Escape' && isReaderMode) {
        e.preventDefault();
        exitReaderMode();
        return;
      }

      // 'r' or 'f' toggles Reader Mode
      if ((key === 'r' || key === 'f') && activePanel === 'none') {
        e.preventDefault();
        if (settings.readerMode) exitReaderMode();
        else enterReaderMode();
        return;
      }

      // Volume buttons (for external keyboards, Bluetooth page-turners, Android wrappers, desktop)
      if (key === 'AudioVolumeDown' || key === 'VolumeDown') {
        e.preventDefault();
        if (settings.invertVolumeKeys) goPrevRef.current();
        else goNextRef.current();
        return;
      }
      if (key === 'AudioVolumeUp' || key === 'VolumeUp') {
        e.preventDefault();
        if (settings.invertVolumeKeys) goNextRef.current();
        else goPrevRef.current();
        return;
      }

      // Standard navigation keys (ArrowLeft is forward in RTL!)
      if (
        key === 'ArrowDown' ||
        key === 'ArrowLeft' ||
        key === 'PageDown' ||
        key === ' ' ||
        key === 'Enter' ||
        key === 'j' ||
        key === 'n'
      ) {
        if ((key === ' ' || key === 'Enter') && target?.tagName === 'BUTTON') {
          return;
        }
        e.preventDefault();
        goNextRef.current();
        return;
      }

      if (
        key === 'ArrowUp' ||
        key === 'ArrowRight' ||
        key === 'PageUp' ||
        key === 'Backspace' ||
        key === 'k' ||
        key === 'p'
      ) {
        e.preventDefault();
        goPrevRef.current();
        return;
      }

      // Quick keyboard adjustments for font size & orientation-specific width
      const widthKey = viewport.isLandscape ? 'readingWidthLandscape' : 'readingWidth';
      if (key === '+' || key === '=') {
        e.preventDefault();
        updateSetting('fontSize', Math.min(120, settings.fontSize + 4));
      } else if (key === '-') {
        e.preventDefault();
        updateSetting('fontSize', Math.max(28, settings.fontSize - 4));
      } else if (key === ']') {
        e.preventDefault();
        updateSetting(widthKey, Math.min(maxAllowedWidth, effectiveReadingWidth + 20));
      } else if (key === '[') {
        e.preventDefault();
        updateSetting(widthKey, Math.max(180, effectiveReadingWidth - 20));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePanel,
    isReaderMode,
    settings.readerMode,
    settings.invertVolumeKeys,
    settings.fontSize,
    viewport.isLandscape,
    effectiveReadingWidth,
    maxAllowedWidth,
    updateSetting,
    enterReaderMode,
    exitReaderMode,
  ]);

  // Touch swipe, tap, 3-finger tap (previous line), and long-press (exit Reader Mode)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const multiTouchRef = useRef<{
    maxTouches: number;
    startedAt: number;
    movedTooFar: boolean;
    initialPositions: Map<number, { x: number; y: number }>;
  }>({
    maxTouches: 0,
    startedAt: 0,
    movedTooFar: false,
    initialPositions: new Map(),
  });
  const longPressTimerRef = useRef<number | null>(null);
  const suppressClickUntilRef = useRef<number>(0);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearLongPress();
  }, [clearLongPress]);

  const resetMultiTouch = () => {
    multiTouchRef.current = {
      maxTouches: 0,
      startedAt: 0,
      movedTooFar: false,
      initialPositions: new Map(),
    };
  };

  const triggerSingleTapAt = useCallback(
    (clientX: number, stageEl: HTMLElement) => {
      if (activePanel === 'settings') {
        if (settings.tapMode !== 'buttons-only') {
          goNextLine();
        }
        return;
      }

      // In Reader Mode (where bottom buttons are hidden), single-finger tap always advances
      const effectiveTapMode =
        isReaderMode && settings.tapMode === 'buttons-only'
          ? 'anywhere-next'
          : settings.tapMode;

      if (effectiveTapMode === 'buttons-only') return;

      if (effectiveTapMode === 'anywhere-next') {
        goNextLine();
        return;
      }

      // split-rtl: left half = next (RTL reading direction), right half = previous
      const rect = stageEl.getBoundingClientRect();
      const tapX = clientX - rect.left;
      if (tapX < rect.width / 2) {
        goNextLine();
      } else {
        goPrevLine();
      }
    },
    [activePanel, isReaderMode, settings.tapMode, goNextLine, goPrevLine]
  );

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if ((e.target as HTMLElement | null)?.closest('button')) return;

    const mt = multiTouchRef.current;

    if (mt.maxTouches === 0) {
      mt.startedAt = Date.now();
      mt.movedTooFar = false;
      mt.initialPositions.clear();
    }

    mt.maxTouches = Math.max(mt.maxTouches, e.touches.length);

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (!mt.initialPositions.has(t.identifier)) {
        mt.initialPositions.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
    }

    if (mt.maxTouches > 1) {
      // Multi-finger gesture: cancel single-finger swipe and long-press
      clearLongPress();
      touchStartRef.current = null;
      return;
    }

    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };

    if (isReaderMode) {
      clearLongPress();
      longPressTimerRef.current = window.setTimeout(() => {
        suppressClickUntilRef.current = Date.now() + 450;
        touchStartRef.current = null;
        exitReaderMode();
      }, 480);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const mt = multiTouchRef.current;

    if (mt.maxTouches > 1) {
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        const init = mt.initialPositions.get(t.identifier);
        if (init) {
          const dx = Math.abs(t.clientX - init.x);
          const dy = Math.abs(t.clientY - init.y);
          if (dx > 30 || dy > 30) {
            mt.movedTooFar = true;
          }
        }
      }
      return;
    }

    if (!touchStartRef.current || e.touches.length !== 1) return;
    const dx = Math.abs(e.touches[0].clientX - touchStartRef.current.x);
    const dy = Math.abs(e.touches[0].clientY - touchStartRef.current.y);
    if (dx > 12 || dy > 12) {
      clearLongPress();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    clearLongPress();
    if ((e.target as HTMLElement | null)?.closest('button')) {
      if (e.touches.length === 0) resetMultiTouch();
      return;
    }

    const mt = multiTouchRef.current;

    // Wait until all fingers have lifted before finalizing multi-finger gestures
    if (e.touches.length > 0) {
      return;
    }

    const { maxTouches, startedAt, movedTooFar } = mt;
    resetMultiTouch();

    if (maxTouches === 2 || maxTouches === 3) {
      suppressClickUntilRef.current = Date.now() + 450;
      touchStartRef.current = null;
      if (!movedTooFar && Date.now() - startedAt < 650) {
        goPrevLine();
      }
      return;
    }

    if (maxTouches >= 4) {
      suppressClickUntilRef.current = Date.now() + 350;
      touchStartRef.current = null;
      return;
    }

    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // Suppress trailing synthetic mobile click since touch is handled immediately here
    suppressClickUntilRef.current = Date.now() + 450;

    if (absX > 45 && absX > absY) {
      if (dx < 0) goNextLine();
      else goPrevLine();
    } else if (absY > 55 && absY > absX) {
      if (dy < 0) goNextLine();
      else goPrevLine();
    } else {
      // Clean 1-finger tap -> next line (or split-rtl) immediately with zero click delay
      triggerSingleTapAt(touch.clientX, e.currentTarget);
    }
  };

  const handleTouchCancel = () => {
    clearLongPress();
    touchStartRef.current = null;
    resetMultiTouch();
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (!isReaderMode || e.button !== 0) return;
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      suppressClickUntilRef.current = Date.now() + 450;
      exitReaderMode();
    }, 480);
  };

  const handleMouseUpOrLeave = () => {
    clearLongPress();
  };

  const handleStageClick = (e: React.MouseEvent<HTMLElement>) => {
    if (Date.now() < suppressClickUntilRef.current) {
      suppressClickUntilRef.current = 0;
      return;
    }
    triggerSingleTapAt(e.clientX, e.currentTarget);
  };

  const handleSelectSurah = (surahId: number) => {
    const nextSurah = getSurahMeta(surahId);
    const nextPath = getSurahBookmarkPath(surahId);
    setActivePanel('none');

    // In a regular browser tab on production, do a clean navigation to /surah/{id}
    // so Brave/Chrome/Safari freshly loads that Surah's manifest & numbered Home Screen icon!
    if (import.meta.env.PROD && !pwa.isStandalone) {
      window.location.assign(nextPath);
      return;
    }

    setPosition({
      surahId,
      ayahNumber: nextSurah.bismillahPre ? 0 : 1,
      wordIndex: 0,
    });

    // Update URL cleanly (avoid leaving scope if installed as a single-Surah standalone shortcut)
    const lockedToSingleSurahShortcut =
      pwa.isStandalone && currentRoute.isSurahShortcutPage;
    if (!lockedToSingleSurahShortcut) {
      window.history.pushState(null, '', nextPath);
      setCurrentRoute(parseReadingUrl());
    }
  };

  const handleSelectAyah = (ayahNumber: number) => {
    setPosition({
      surahId: position.surahId,
      ayahNumber,
      wordIndex: 0,
    });
    setActivePanel('none');
  };

  const showGuide = settings.showFrameGuide || activePanel === 'settings';
  const progressPercent =
    lines.length > 1 ? Math.round((currentLineIndex / (lines.length - 1)) * 100) : 100;

  const ayahLabel = currentLine
    ? currentLine.isBismillah
      ? 'Bismillah'
      : `Ayah ${currentLine.ayahNumber} / ${surah.versesCount}`
    : `Ayah ${Math.max(1, position.ayahNumber)} / ${surah.versesCount}`;

  const lineSubLabel =
    currentLine && currentLine.totalLinesInAyah > 1
      ? `Line ${currentLine.lineInAyah} of ${currentLine.totalLinesInAyah}`
      : currentLine
      ? 'Single line'
      : '';

  return (
    <div
      className={`app-shell ${isReaderMode ? 'is-reader-mode' : ''} ${
        viewport.isLandscape ? 'is-landscape' : 'is-portrait'
      }`}
    >
      {/* Top Bar (completely hidden in Reader Mode) */}
      {!isReaderMode && (
        <>
          <header className="top-bar">
            <button
              type="button"
              className="picker-btn surah-picker-btn"
              onClick={() => setActivePanel('surah')}
              aria-label={`Current Surah ${surah.id} ${surah.nameSimple}. Tap to change Surah.`}
            >
              <span className="picker-kicker">SURAH {surah.id}</span>
              <span className="picker-main">{surah.nameSimple}</span>
            </button>

            <button
              type="button"
              className="picker-btn ayah-picker-btn"
              onClick={() => setActivePanel('ayah')}
              aria-label={`${ayahLabel}. Tap to jump to another Ayah.`}
            >
              <span className="picker-kicker">AYAH</span>
              <span className="picker-main">
                {currentLine?.isBismillah
                  ? 'Start'
                  : `${currentLine?.ayahNumber ?? Math.max(1, position.ayahNumber)}/${
                      surah.versesCount
                    }`}
              </span>
            </button>

            <button
              type="button"
              className={`picker-btn settings-open-btn ${
                activePanel === 'settings' ? 'is-active' : ''
              }`}
              onClick={() =>
                setActivePanel((p) => (p === 'settings' ? 'none' : 'settings'))
              }
              aria-label="Open Display and Control Settings"
              aria-expanded={activePanel === 'settings'}
            >
              <span className="picker-kicker">DISPLAY</span>
              <span className="picker-main">Aa</span>
            </button>

            <button
              type="button"
              className="picker-btn reader-mode-btn"
              onClick={enterReaderMode}
              aria-label="Enter full-screen Reader Mode (hides all top and bottom bars)"
            >
              <span className="picker-kicker">READER</span>
              <span className="picker-main">⛶</span>
            </button>
          </header>

          {/* Subtle thin progress bar */}
          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>
        </>
      )}

      {/* Main Single-Line Reading Stage */}
      <main
        ref={stageRef}
        className={`reading-stage pos-${settings.verticalPosition} ${
          activePanel === 'settings' ? 'stage-with-dock' : ''
        }`}
        onClick={handleStageClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        aria-live="polite"
        aria-atomic="true"
      >
        {/* Prominent centered exit button in Reader Mode (easy to spot and tap) */}
        {isReaderMode && (
          <button
            type="button"
            className="reader-exit-handle"
            onClick={(e) => {
              e.stopPropagation();
              exitReaderMode();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            aria-label="Exit Reader Mode and show navigation bars"
          >
            <span className="reader-exit-pill">
              <svg
                className="reader-exit-icon"
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="4 14 10 14 10 20" />
                <polyline points="20 10 14 10 14 4" />
                <line x1="14" y1="10" x2="21" y2="3" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
              <span>Exit Reader</span>
            </span>
          </button>
        )}

        <div
          className={`reading-frame ${showGuide ? 'show-guide' : ''}`}
          style={{ width: `${effectiveReadingWidth}px` }}
        >
          {loading ? (
            <div className="stage-status">Loading Surah {surah.nameSimple}…</div>
          ) : error ? (
            <div className="stage-error" onClick={(e) => e.stopPropagation()}>
              <p>{error}</p>
              <button
                type="button"
                className="btn-primary-action"
                onClick={() => setRetryTick((t) => t + 1)}
              >
                Retry
              </button>
            </div>
          ) : currentLine ? (
            <>
              {!isReaderMode && (
                <div className="line-meta-bar">
                  <span>{ayahLabel}</span>
                  {lineSubLabel && <span>• {lineSubLabel}</span>}
                  {!pwa.isOnline && <span>• Offline</span>}
                  {pwa.isOnline && offlineFallback && <span>• Offline copy</span>}
                </div>
              )}

              <div
                className="arabic-single-line"
                dir="rtl"
                lang="ar"
                style={{
                  fontFamily: FONT_FAMILIES[settings.fontFamily].css,
                  fontSize: `${Math.round(settings.fontSize * currentLine.scaleFactor)}px`,
                  fontWeight: settings.fontWeight,
                  wordSpacing: `${settings.wordSpacing}px`,
                }}
              >
                {currentLine.text}
              </div>

              {settings.showTranslation && currentLine.translation && (
                <p className="translation-line">{currentLine.translation}</p>
              )}

              {showGuide && (
                <div className="width-badge" aria-hidden="true">
                  {viewport.isLandscape ? 'Landscape' : 'Portrait'}:{' '}
                  {effectiveReadingWidth}px • Size: {settings.fontSize}px
                </div>
              )}
            </>
          ) : null}

          {mediaSessionNotice && (
            <div className="stage-notice" role="status">
              {mediaSessionNotice}
            </div>
          )}
        </div>

        {/* Brief auto-fading toast when entering Reader Mode */}
        {isReaderMode && showReaderHint && (
          <div className="reader-hint-toast" role="status">
            Reader Mode • 1-finger = Next • 2/3-finger = Prev • Hold to exit
          </div>
        )}
      </main>

      {/* Bottom Thumb Navigation Bar (completely hidden in Reader Mode or while Settings Dock is open) */}
      {!isReaderMode && activePanel !== 'settings' && (
        <nav className="bottom-nav" aria-label="Line navigation">
          <button
            type="button"
            className="nav-btn nav-btn-prev"
            onClick={goPrevLine}
            disabled={isAtStartOfSurah && position.surahId === 1}
            aria-label={
              isAtStartOfSurah && position.surahId > 1
                ? 'Previous Surah'
                : 'Previous Line'
            }
          >
            <span className="nav-btn-arrow" aria-hidden="true">
              ↑
            </span>
            <span className="nav-btn-label">
              {isAtStartOfSurah && position.surahId > 1 ? 'Prev Surah' : 'Prev'}
            </span>
          </button>

          <button
            type="button"
            className="nav-btn nav-btn-next"
            onClick={goNextLine}
            disabled={isAtEndOfSurah && position.surahId === 114}
            aria-label={
              isAtEndOfSurah && position.surahId < 114
                ? `Next Surah: ${getSurahMeta(position.surahId + 1).nameSimple}`
                : 'Next Line'
            }
          >
            <span className="nav-btn-label">
              {isAtEndOfSurah && position.surahId < 114
                ? `Next Surah (${position.surahId + 1})`
                : isAtEndOfSurah && position.surahId === 114
                ? 'End of Quran'
                : 'Next Line'}
            </span>
            <span className="nav-btn-arrow" aria-hidden="true">
              ↓
            </span>
          </button>
        </nav>
      )}

      {/* Modals & Live Settings Dock */}
      {activePanel === 'surah' && (
        <SurahPicker
          currentSurahId={position.surahId}
          isOnline={pwa.isOnline}
          offlineSurahIds={offlineSurahIds}
          onSelect={handleSelectSurah}
          onOpenSurahBookmarkPage={handleOpenSurahBookmarkPage}
          onClose={() => setActivePanel('none')}
        />
      )}

      {activePanel === 'ayah' && (
        <AyahPicker
          surah={surah}
          currentAyah={currentLine?.ayahNumber ?? position.ayahNumber}
          onSelect={handleSelectAyah}
          onClose={() => setActivePanel('none')}
        />
      )}

      {activePanel === 'settings' && (
        <SettingsDrawer
          settings={settings}
          surah={surah}
          currentAyah={currentLine?.ayahNumber ?? position.ayahNumber}
          isOnCurrentSurahBookmarkPage={isOnCurrentSurahBookmarkPage}
          activeTextColor={palette.text}
          activeBgColor={palette.bg}
          maxViewportWidth={maxAllowedWidth}
          isLandscape={viewport.isLandscape}
          mediaSessionSupported={mediaSessionSupported}
          isOnline={pwa.isOnline}
          isStandalone={pwa.isStandalone}
          isIos={pwa.isIos}
          canInstall={pwa.canInstall}
          offlineSurahCount={offlineSurahIds.size}
          offlineDownloading={offlineDownloading}
          offlineProgressText={offlineProgressText}
          offlineProgressPct={offlineProgressPct}
          onDownloadAllOffline={handleDownloadAllOffline}
          onClearOffline={handleClearOffline}
          onForceRefreshApp={handleForceRefreshApp}
          onPromptInstall={pwa.promptInstall}
          onOpenSurahBookmarkPage={handleOpenSurahBookmarkPage}
          onUpdate={updateSetting}
          onUpdateMany={updateSettings}
          onToggleMediaSession={handleToggleMediaSession}
          onReset={resetSettings}
          onClose={() => setActivePanel('none')}
        />
      )}
    </div>
  );
}

export default App;
