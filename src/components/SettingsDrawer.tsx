import React, { useEffect, useRef, useState } from 'react';
import {
  FONT_FAMILIES,
  FontFamilyId,
  ReaderSettings,
  ScriptType,
  SurahMeta,
  THEMES,
  TapMode,
  ThemeId,
  VerticalPosition,
} from '../types';
import { getContrastRatio } from '../utils/colorUtils';
import { getSurahBookmarkPath, getSurahBookmarkUrl } from '../utils/urlRoute';
import { ColorPicker } from './ColorPicker';

interface SettingsDrawerProps {
  settings: ReaderSettings;
  surah: SurahMeta;
  currentAyah: number;
  isOnCurrentSurahBookmarkPage: boolean;
  activeTextColor: string;
  activeBgColor: string;
  maxViewportWidth: number;
  isLandscape: boolean;
  mediaSessionSupported: boolean;
  isOnline: boolean;
  isStandalone: boolean;
  isIos: boolean;
  canInstall: boolean;
  offlineSurahCount: number;
  offlineDownloading: boolean;
  offlineProgressText: string | null;
  offlineProgressPct: number;
  onDownloadAllOffline: () => void;
  onClearOffline: () => void;
  onForceRefreshApp: () => void;
  onPromptInstall: () => void;
  onOpenSurahBookmarkPage: (surahId: number) => void;
  onUpdate: <K extends keyof ReaderSettings>(key: K, value: ReaderSettings[K]) => void;
  onUpdateMany: (patch: Partial<ReaderSettings>) => void;
  onToggleMediaSession: (enabled: boolean) => void;
  onReset: () => void;
  onClose: () => void;
}

type TabId = 'display' | 'controls';
type ActiveColorPicker = 'none' | 'text' | 'bg';

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  settings,
  surah,
  currentAyah,
  isOnCurrentSurahBookmarkPage,
  activeTextColor,
  activeBgColor,
  maxViewportWidth,
  isLandscape,
  mediaSessionSupported,
  isOnline,
  isStandalone,
  isIos,
  canInstall,
  offlineSurahCount,
  offlineDownloading,
  offlineProgressText,
  offlineProgressPct,
  onDownloadAllOffline,
  onClearOffline,
  onForceRefreshApp,
  onPromptInstall,
  onOpenSurahBookmarkPage,
  onUpdate,
  onUpdateMany,
  onToggleMediaSession,
  onReset,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('display');
  const [openColorPicker, setOpenColorPicker] = useState<ActiveColorPicker>('none');
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const copyBookmark = async (includeAyah: boolean) => {
    const url = getSurahBookmarkUrl(
      surah.id,
      includeAyah ? Math.max(1, currentAyah) : undefined
    );
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMsg(includeAyah ? `Copied Ayah ${Math.max(1, currentAyah)} link!` : `Copied /surah/${surah.id} link!`);
      window.setTimeout(() => setCopiedMsg(null), 2400);
    } catch {
      setCopiedMsg(url);
    }
  };

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const widthKey = isLandscape ? 'readingWidthLandscape' : 'readingWidth';
  const savedWidth = settings[widthKey];
  const maxWidthAllowed = Math.max(220, Math.min(isLandscape ? 1200 : 960, maxViewportWidth));
  const clampedWidth = Math.min(savedWidth, maxWidthAllowed);
  const widthPercent = Math.round((clampedWidth / Math.max(1, maxViewportWidth)) * 100);

  const stepFontSize = (delta: number) => {
    const next = Math.min(120, Math.max(28, settings.fontSize + delta));
    onUpdate('fontSize', next);
  };

  const stepWidth = (delta: number) => {
    const next = Math.min(maxWidthAllowed, Math.max(180, clampedWidth + delta));
    onUpdate(widthKey, next);
  };

  const widthPresets = isLandscape
    ? [320, 480, 640, Math.min(800, maxWidthAllowed), maxWidthAllowed]
    : [220, 280, 340, Math.min(460, maxWidthAllowed), maxWidthAllowed];

  const stepWordSpacing = (delta: number) => {
    const next = Math.min(24, Math.max(0, settings.wordSpacing + delta));
    onUpdate('wordSpacing', next);
  };

  return (
    <aside
      className="settings-dock"
      role="dialog"
      aria-modal="false"
      aria-label="Display and Control Settings"
    >
      <div className="settings-header">
        <div className="settings-tabs" role="tablist" aria-label="Settings sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'display'}
            className={`tab-btn ${activeTab === 'display' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('display')}
          >
            Display
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'controls'}
            className={`tab-btn ${activeTab === 'controls' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('controls')}
          >
            Controls
          </button>
        </div>

        <button
          type="button"
          className="btn-close"
          onClick={onClose}
          aria-label="Done adjusting settings"
        >
          Done
        </button>
      </div>

      <div className="settings-body" ref={bodyRef}>
        {activeTab === 'display' ? (
          <div className="settings-stack">
            {/* Font Size */}
            <div className="control-card">
              <div className="control-row-head">
                <label htmlFor="font-size-slider" className="control-label">
                  Font Size
                </label>
                <span className="control-value">{settings.fontSize}px</span>
              </div>
              <div className="stepper-slider-row">
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => stepFontSize(-4)}
                  aria-label="Decrease font size"
                >
                  A−
                </button>
                <input
                  id="font-size-slider"
                  type="range"
                  min={28}
                  max={120}
                  step={2}
                  value={settings.fontSize}
                  onChange={(e) => onUpdate('fontSize', Number(e.target.value))}
                  className="hc-slider"
                />
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => stepFontSize(4)}
                  aria-label="Increase font size"
                >
                  A+
                </button>
              </div>
            </div>

            {/* Reading Field Width */}
            <div className="control-card">
              <div className="control-row-head">
                <label htmlFor="width-slider" className="control-label">
                  Reading Width ({isLandscape ? 'Landscape' : 'Portrait'})
                </label>
                <span className="control-value">
                  {clampedWidth}px ({widthPercent}%)
                </span>
              </div>
              <div className="stepper-slider-row">
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => stepWidth(-20)}
                  aria-label="Narrow reading width"
                >
                  ←→−
                </button>
                <input
                  id="width-slider"
                  type="range"
                  min={180}
                  max={maxWidthAllowed}
                  step={10}
                  value={clampedWidth}
                  onChange={(e) => onUpdate(widthKey, Number(e.target.value))}
                  className="hc-slider"
                />
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => stepWidth(20)}
                  aria-label="Widen reading width"
                >
                  ←→+
                </button>
              </div>
              <div className="preset-row">
                {widthPresets
                  .filter((v, idx, arr) => v >= 180 && v <= maxWidthAllowed && arr.indexOf(v) === idx)
                  .map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`chip-btn ${Math.abs(clampedWidth - preset) <= 10 ? 'is-active' : ''}`}
                      onClick={() => onUpdate(widthKey, preset)}
                    >
                      {preset === maxWidthAllowed ? 'Full' : `${preset}px`}
                    </button>
                  ))}
              </div>
              <p className="helper-note">
                Portrait and Landscape save separate widths and reflow automatically when you rotate your device.
              </p>
            </div>

            {/* Independent Custom Font & Background Color Picker */}
            <div className="control-card">
              <div className="control-row-head">
                <span className="control-label">Custom Font &amp; Background</span>
                <span className="control-value">
                  {(() => {
                    const ratio = getContrastRatio(activeTextColor, activeBgColor);
                    const grade =
                      ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'Low';
                    return `${ratio.toFixed(1)}:1 ${grade}`;
                  })()}
                </span>
              </div>

              <div className="custom-color-bar-row">
                <button
                  type="button"
                  className={`color-trigger-btn ${openColorPicker === 'text' ? 'is-open' : ''}`}
                  onClick={() =>
                    setOpenColorPicker((cur) => (cur === 'text' ? 'none' : 'text'))
                  }
                  aria-expanded={openColorPicker === 'text'}
                >
                  <span className="color-trigger-label">TEXT COLOR</span>
                  <span
                    className="color-trigger-swatch"
                    style={{ backgroundColor: activeTextColor }}
                  />
                  <span className="color-trigger-hex">{activeTextColor}</span>
                </button>

                <button
                  type="button"
                  className={`color-trigger-btn ${openColorPicker === 'bg' ? 'is-open' : ''}`}
                  onClick={() =>
                    setOpenColorPicker((cur) => (cur === 'bg' ? 'none' : 'bg'))
                  }
                  aria-expanded={openColorPicker === 'bg'}
                >
                  <span className="color-trigger-label">BACKGROUND</span>
                  <span
                    className="color-trigger-swatch"
                    style={{ backgroundColor: activeBgColor }}
                  />
                  <span className="color-trigger-hex">{activeBgColor}</span>
                </button>

                <button
                  type="button"
                  className="color-swap-btn"
                  onClick={() =>
                    onUpdateMany({
                      customTextColor: activeBgColor,
                      customBgColor: activeTextColor,
                    })
                  }
                  aria-label="Swap text and background colors"
                  title="Swap text and background colors"
                >
                  ⇄
                </button>
              </div>

              {openColorPicker !== 'none' && (
                <div className="cp-drawer-wrap">
                  <ColorPicker
                    label={openColorPicker === 'text' ? 'Text Color' : 'Background Color'}
                    color={openColorPicker === 'text' ? activeTextColor : activeBgColor}
                    onChange={(hex) => {
                      if (openColorPicker === 'text') {
                        onUpdateMany({
                          customTextColor: hex,
                          customBgColor: activeBgColor,
                        });
                      } else {
                        onUpdateMany({
                          customTextColor: activeTextColor,
                          customBgColor: hex,
                        });
                      }
                    }}
                  />
                </div>
              )}
            </div>

            {/* High-Contrast Theme Pairs */}
            <div className="control-card">
              <div className="control-row-head">
                <span className="control-label">High-Contrast Color Pairs</span>
                <span className="control-value">
                  {settings.customTextColor || settings.customBgColor
                    ? 'Custom'
                    : THEMES[settings.theme].label}
                </span>
              </div>
              <div className="theme-grid">
                {(Object.keys(THEMES) as ThemeId[]).map((themeId) => {
                  const palette = THEMES[themeId];
                  const isCustom = Boolean(
                    settings.customTextColor || settings.customBgColor
                  );
                  const isActive = !isCustom && settings.theme === themeId;
                  return (
                    <button
                      key={themeId}
                      type="button"
                      className={`theme-swatch ${isActive ? 'is-active' : ''}`}
                      style={{
                        backgroundColor: palette.bg,
                        color: palette.text,
                        borderColor: isActive ? palette.text : palette.border,
                      }}
                      onClick={() =>
                        onUpdateMany({
                          theme: themeId,
                          customTextColor: null,
                          customBgColor: null,
                        })
                      }
                      aria-pressed={isActive}
                    >
                      <span className="swatch-top">
                        <span className="swatch-sample">Aa</span>
                        <span className="swatch-sample-ar" dir="rtl" lang="ar">
                          بِسْمِ
                        </span>
                      </span>
                      <span className="swatch-name">{palette.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Script & Font */}
            <div className="control-card">
              <div className="control-row-head">
                <span className="control-label">Quran Script</span>
              </div>
              <div className="segmented-row">
                {(['uthmani', 'indopak'] as ScriptType[]).map((script) => (
                  <button
                    key={script}
                    type="button"
                    className={`seg-btn ${settings.script === script ? 'is-active' : ''}`}
                    onClick={() => onUpdate('script', script)}
                    aria-pressed={settings.script === script}
                  >
                    {script === 'uthmani' ? 'Uthmani (Madani)' : 'IndoPak'}
                  </button>
                ))}
              </div>

              <div className="control-row-head" style={{ marginTop: 14 }}>
                <span className="control-label">Arabic Font</span>
              </div>
              <div className="segmented-col">
                {(Object.keys(FONT_FAMILIES) as FontFamilyId[]).map((fontId) => (
                  <button
                    key={fontId}
                    type="button"
                    className={`seg-btn ${settings.fontFamily === fontId ? 'is-active' : ''}`}
                    onClick={() => onUpdate('fontFamily', fontId)}
                    aria-pressed={settings.fontFamily === fontId}
                  >
                    {FONT_FAMILIES[fontId].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Word Spacing & Vertical Position */}
            <div className="control-card">
              <div className="control-row-head">
                <label htmlFor="word-spacing-slider" className="control-label">
                  Word Spacing
                </label>
                <span className="control-value">{settings.wordSpacing}px</span>
              </div>
              <div className="stepper-slider-row">
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => stepWordSpacing(-2)}
                  aria-label="Decrease word spacing"
                >
                  −
                </button>
                <input
                  id="word-spacing-slider"
                  type="range"
                  min={0}
                  max={24}
                  step={2}
                  value={settings.wordSpacing}
                  onChange={(e) => onUpdate('wordSpacing', Number(e.target.value))}
                  className="hc-slider"
                />
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => stepWordSpacing(2)}
                  aria-label="Increase word spacing"
                >
                  +
                </button>
              </div>

              <div className="control-row-head" style={{ marginTop: 14 }}>
                <span className="control-label">Line Vertical Position</span>
              </div>
              <div className="segmented-row">
                {(['upper', 'center', 'lower'] as VerticalPosition[]).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    className={`seg-btn ${settings.verticalPosition === pos ? 'is-active' : ''}`}
                    onClick={() => onUpdate('verticalPosition', pos)}
                    aria-pressed={settings.verticalPosition === pos}
                  >
                    {pos === 'upper' ? 'Upper' : pos === 'center' ? 'Center' : 'Lower'}
                  </button>
                ))}
              </div>
            </div>

            {/* Display Toggles */}
            <div className="control-card">
              <label className="toggle-row">
                <span className="toggle-text">
                  <strong>Bold Arabic Strokes</strong>
                  <small>Thicker letters for easier recognition</small>
                </span>
                <input
                  type="checkbox"
                  checked={settings.fontWeight === 700}
                  onChange={(e) => onUpdate('fontWeight', e.target.checked ? 700 : 400)}
                  className="hc-checkbox"
                />
              </label>

              <label className="toggle-row">
                <span className="toggle-text">
                  <strong>Always Show Width Guide</strong>
                  <small>Subtle vertical frame showing your visual field</small>
                </span>
                <input
                  type="checkbox"
                  checked={settings.showFrameGuide}
                  onChange={(e) => onUpdate('showFrameGuide', e.target.checked)}
                  className="hc-checkbox"
                />
              </label>

              <label className="toggle-row">
                <span className="toggle-text">
                  <strong>Show Ayah End Marker</strong>
                  <small>Display ﴿١﴾ at the end of each Ayah</small>
                </span>
                <input
                  type="checkbox"
                  checked={settings.showAyahEndMarker}
                  onChange={(e) => onUpdate('showAyahEndMarker', e.target.checked)}
                  className="hc-checkbox"
                />
              </label>

              <label className="toggle-row">
                <span className="toggle-text">
                  <strong>Show English Translation</strong>
                  <small>The Clear Quran below the active line</small>
                </span>
                <input
                  type="checkbox"
                  checked={settings.showTranslation}
                  onChange={(e) => onUpdate('showTranslation', e.target.checked)}
                  className="hc-checkbox"
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="settings-stack">
            {/* Surah Bookmarkable URL & Numbered Home Screen Shortcut */}
            <div className="control-card">
              <div className="control-row-head">
                <span className="control-label">Surah Home Screen Icon</span>
                <span className="control-value">{getSurahBookmarkPath(surah.id)}</span>
              </div>

              <div className="surah-pin-preview">
                <span className="surah-pin-badge" aria-hidden="true">
                  {surah.id}
                </span>
                <div className="surah-pin-info">
                  <strong>
                    {surah.id}. {surah.nameSimple}
                  </strong>
                  <small>
                    {isOnCurrentSurahBookmarkPage
                      ? `Ready to save to Home Screen with "${surah.id}" icon`
                      : `Open /surah/${surah.id} to save with "${surah.id}" Home Screen icon`}
                  </small>
                </div>
              </div>

              {!isOnCurrentSurahBookmarkPage ? (
                <button
                  type="button"
                  className="btn-offline-download"
                  onClick={() => onOpenSurahBookmarkPage(surah.id)}
                >
                  Open Bookmark Page for Surah {surah.id} (/surah/{surah.id})
                </button>
              ) : (
                <>
                  {canInstall ? (
                    <button
                      type="button"
                      className="btn-offline-download"
                      onClick={onPromptInstall}
                    >
                      Install &ldquo;{surah.id} {surah.nameSimple}&rdquo; Icon to Home Screen
                    </button>
                  ) : (
                    <p className="helper-note">
                      <strong>Ready!</strong>{' '}
                      {isIos
                        ? `Tap Share → Add to Home Screen to pin icon "${surah.id}".`
                        : `Open browser menu (⋮) → Install app / Add to Home screen to pin icon "${surah.id}".`}
                    </p>
                  )}
                </>
              )}

              <div className="pin-copy-row">
                <button
                  type="button"
                  className="btn-clear-offline"
                  onClick={() => void copyBookmark(false)}
                >
                  Copy Surah {surah.id} URL
                </button>
                <button
                  type="button"
                  className="btn-clear-offline"
                  onClick={() => void copyBookmark(true)}
                >
                  Copy Ayah {Math.max(1, currentAyah)} URL
                </button>
              </div>
              {copiedMsg && <p className="helper-note">{copiedMsg}</p>}
            </div>

            {/* Offline PWA & Full Quran Download */}
            <div className="control-card">
              <div className="control-row-head">
                <span className="control-label">Offline App &amp; Full Quran</span>
                <span className="control-value">
                  {isOnline ? 'Online' : 'Offline'} • {offlineSurahCount}/114
                </span>
              </div>

              <button
                type="button"
                className="btn-offline-download"
                onClick={onDownloadAllOffline}
                disabled={offlineDownloading || (!isOnline && offlineSurahCount < 114)}
              >
                {offlineDownloading
                  ? offlineProgressText ?? 'Downloading…'
                  : offlineSurahCount >= 114
                  ? `✓ All 114 Surahs Ready Offline (${
                      settings.script === 'uthmani' ? 'Uthmani' : 'IndoPak'
                    })`
                  : `Download Full Quran Offline (${
                      settings.script === 'uthmani' ? 'Uthmani' : 'IndoPak'
                    })`}
              </button>

              {offlineDownloading && (
                <div className="offline-bar-track" aria-hidden="true">
                  <div
                    className="offline-bar-fill"
                    style={{ width: `${Math.max(8, offlineProgressPct)}%` }}
                  />
                </div>
              )}

              {offlineProgressText && !offlineDownloading && (
                <p className="helper-note">{offlineProgressText}</p>
              )}

              {canInstall && (
                <button
                  type="button"
                  className="btn-install-pwa"
                  onClick={onPromptInstall}
                >
                  Install Noor Line to Home Screen
                </button>
              )}

              {!isStandalone && !canInstall && (
                <p className="helper-note">
                  {isIos
                    ? 'Tip: In Safari, tap Share → Add to Home Screen for full-screen offline mode.'
                    : 'Tip: Use your browser menu → Add to Home Screen / Install App for full-screen offline mode.'}
                </p>
              )}

              <button
                type="button"
                className="btn-clear-offline"
                onClick={onForceRefreshApp}
              >
                Force Refresh / Check for App Updates
              </button>

              {offlineSurahCount > 4 && !offlineDownloading && (
                <button
                  type="button"
                  className="btn-clear-offline"
                  onClick={onClearOffline}
                >
                  Clear Downloaded Surahs
                </button>
              )}
            </div>

            {/* Tap Navigation Mode */}
            <div className="control-card">
              <div className="control-row-head">
                <span className="control-label">Screen Tap Mode</span>
              </div>
              <div className="segmented-col">
                {(
                  [
                    {
                      id: 'anywhere-next',
                      label: 'Tap Anywhere → Next Line (Recommended)',
                    },
                    {
                      id: 'split-rtl',
                      label: 'Tap Left → Next • Tap Right → Previous (RTL)',
                    },
                    {
                      id: 'buttons-only',
                      label: 'Bottom Buttons & Swipes Only',
                    },
                  ] as { id: TapMode; label: string }[]
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    className={`seg-btn ${settings.tapMode === mode.id ? 'is-active' : ''}`}
                    onClick={() => onUpdate('tapMode', mode.id)}
                    aria-pressed={settings.tapMode === mode.id}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
              <p className="helper-note">
                <strong>2- or 3-finger tap</strong> anywhere goes to the previous line. Swiping left
                or up goes to the next line; swiping right or down goes back.
              </p>
            </div>

            {/* Hardware / Volume / Remote Keys */}
            <div className="control-card">
              <div className="control-row-head">
                <span className="control-label">Volume Buttons & External Remotes</span>
              </div>
              <p className="helper-note">
                <strong>Mobile Web Limitation:</strong> iOS Safari and Android Chrome block
                websites from intercepting the phone&apos;s built-in volume rocker. However, this
                app listens for <strong>VolumeUp / VolumeDown</strong> keyboard events (supported by
                many Bluetooth page-turners, shutter clickers, and external keyboards), plus{' '}
                <strong>Space, Enter, Arrow Keys, and PageUp/PageDown</strong>.
              </p>

              <label className="toggle-row" style={{ marginTop: 10 }}>
                <span className="toggle-text">
                  <strong>Swap Volume Up / Down</strong>
                  <small>
                    Currently: {settings.invertVolumeKeys ? 'Vol Up = Next' : 'Vol Down = Next'}
                  </small>
                </span>
                <input
                  type="checkbox"
                  checked={settings.invertVolumeKeys}
                  onChange={(e) => onUpdate('invertVolumeKeys', e.target.checked)}
                  className="hc-checkbox"
                />
              </label>

              {mediaSessionSupported && (
                <label className="toggle-row">
                  <span className="toggle-text">
                    <strong>Bluetooth Media-Button Mode (Experimental)</strong>
                    <small>
                      Uses a silent audio session so headset Next/Prev track buttons step lines
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.mediaSessionRemote}
                    onChange={(e) => onToggleMediaSession(e.target.checked)}
                    className="hc-checkbox"
                  />
                </label>
              )}
            </div>

            {/* Ergonomics */}
            <div className="control-card">
              <label className="toggle-row">
                <span className="toggle-text">
                  <strong>Reader Mode (Hide All Bars)</strong>
                  <small>Hides top &amp; bottom bars — long-press screen or tap top handle to exit</small>
                </span>
                <input
                  type="checkbox"
                  checked={settings.readerMode}
                  onChange={(e) => {
                    onUpdate('readerMode', e.target.checked);
                    if (e.target.checked) onClose();
                  }}
                  className="hc-checkbox"
                />
              </label>

              <label className="toggle-row">
                <span className="toggle-text">
                  <strong>Haptic Vibration Feedback</strong>
                  <small>Gentle pulse on line step (stronger pulse on new Ayah)</small>
                </span>
                <input
                  type="checkbox"
                  checked={settings.haptics}
                  onChange={(e) => onUpdate('haptics', e.target.checked)}
                  className="hc-checkbox"
                />
              </label>

              <label className="toggle-row">
                <span className="toggle-text">
                  <strong>Keep Screen Awake</strong>
                  <small>Prevent dimming while reading</small>
                </span>
                <input
                  type="checkbox"
                  checked={settings.keepAwake}
                  onChange={(e) => onUpdate('keepAwake', e.target.checked)}
                  className="hc-checkbox"
                />
              </label>
            </div>

            <div className="reset-row">
              <button type="button" className="btn-reset" onClick={onReset}>
                Reset All Settings to RP Defaults
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
