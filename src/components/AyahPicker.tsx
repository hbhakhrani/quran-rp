import React, { useEffect, useRef, useState } from 'react';
import { SurahMeta } from '../types';

interface AyahPickerProps {
  surah: SurahMeta;
  currentAyah: number;
  onSelect: (ayahNumber: number) => void;
  onClose: () => void;
}

export const AyahPicker: React.FC<AyahPickerProps> = ({
  surah,
  currentAyah,
  onSelect,
  onClose,
}) => {
  const [jumpInput, setJumpInput] = useState(String(Math.max(1, currentAyah)));
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'center' });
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

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(jumpInput, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.min(surah.versesCount, Math.max(1, parsed));
      onSelect(clamped);
    }
  };

  const ayahNumbers = Array.from({ length: surah.versesCount }, (_, i) => i + 1);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Select Ayah in ${surah.nameSimple}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet modal-sheet-tall">
        <div className="modal-header">
          <h2 className="modal-title">
            {surah.id}. {surah.nameSimple} — Ayah (1–{surah.versesCount})
          </h2>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            aria-label="Close Ayah Picker"
          >
            ✕ Close
          </button>
        </div>

        <form className="ayah-jump-form" onSubmit={handleJumpSubmit}>
          <label htmlFor="ayah-jump-input" className="ayah-jump-label">
            Jump to Ayah:
          </label>
          <div className="ayah-jump-controls">
            <input
              id="ayah-jump-input"
              type="number"
              inputMode="numeric"
              min={1}
              max={surah.versesCount}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              className="ayah-number-input"
            />
            <button type="submit" className="btn-primary-action">
              Go
            </button>
          </div>
        </form>

        {surah.bismillahPre && (
          <div className="bismillah-jump-wrap">
            <button
              type="button"
              className={`bismillah-jump-btn ${currentAyah === 0 ? 'is-selected' : ''}`}
              onClick={() => onSelect(0)}
            >
              Start at Bismillah (Beginning of Surah)
            </button>
          </div>
        )}

        <div className="ayah-grid" role="listbox" aria-label="Ayah numbers">
          {ayahNumbers.map((num) => {
            const isSelected = num === currentAyah;
            return (
              <button
                key={num}
                ref={isSelected ? activeRef : null}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`ayah-cell ${isSelected ? 'is-selected' : ''}`}
                onClick={() => onSelect(num)}
              >
                {num}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
