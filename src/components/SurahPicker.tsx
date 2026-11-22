import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SURAHS } from '../data/surahs';
import { SurahMeta } from '../types';

interface SurahPickerProps {
  currentSurahId: number;
  isOnline: boolean;
  offlineSurahIds: Set<number>;
  onSelect: (surahId: number) => void;
  onOpenSurahBookmarkPage: (surahId: number) => void;
  onClose: () => void;
}

export const SurahPicker: React.FC<SurahPickerProps> = ({
  currentSurahId,
  isOnline,
  offlineSurahIds,
  onSelect,
  onOpenSurahBookmarkPage,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const activeItemRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'center' });
  }, []);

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SURAHS;
    return SURAHS.filter((s: SurahMeta) => {
      return (
        String(s.id) === q ||
        String(s.id).startsWith(q) ||
        s.nameSimple.toLowerCase().includes(q) ||
        s.englishMeaning.toLowerCase().includes(q) ||
        s.nameArabic.includes(query.trim())
      );
    });
  }, [query]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Select Surah"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet modal-sheet-tall">
        <div className="modal-header">
          <h2 className="modal-title">Select Surah (1–114)</h2>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            aria-label="Close Surah Picker"
          >
            ✕ Close
          </button>
        </div>

        <div className="search-wrap">
          <input
            ref={inputRef}
            type="search"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Surah # or name..."
            aria-label="Search Surahs"
          />
          {query && (
            <button
              type="button"
              className="btn-clear-search"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
            >
              Clear
            </button>
          )}
        </div>

        <div className="surah-pin-bar">
          <button
            type="button"
            className="surah-pin-bar-btn"
            onClick={() => onOpenSurahBookmarkPage(currentSurahId)}
          >
            Pin Surah {currentSurahId} to Home Screen (/surah/{currentSurahId})
          </button>
        </div>

        <div className="surah-list" role="listbox" aria-label="Surahs">
          {filtered.length === 0 ? (
            <div className="empty-state">No Surahs match "{query}".</div>
          ) : (
            filtered.map((surah) => {
              const isSelected = surah.id === currentSurahId;
              return (
                <button
                  key={surah.id}
                  ref={isSelected ? activeItemRef : null}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`surah-row ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelect(surah.id)}
                >
                  <span className="surah-num">{surah.id}</span>
                  <span className="surah-meta">
                    <span className="surah-name-en">{surah.nameSimple}</span>
                    <span className="surah-sub">
                      {surah.englishMeaning} • {surah.versesCount} Ayahs
                      {!isOnline &&
                        (offlineSurahIds.has(surah.id) ? ' • Offline ✓' : ' • Needs internet')}
                    </span>
                  </span>
                  <span className="surah-name-ar" dir="rtl" lang="ar">
                    {surah.nameArabic}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
