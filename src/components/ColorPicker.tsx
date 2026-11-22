import React, { useEffect, useRef, useState } from 'react';
import {
  clamp,
  hexToHsv,
  hexToRgb,
  hsvToHex,
  normalizeHex,
  rgbToHex,
  rgbToHsv,
} from '../utils/colorUtils';

interface ColorPickerProps {
  label: string;
  color: string;
  onChange: (hex: string) => void;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({ label, color, onChange }) => {
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [hexDraft, setHexDraft] = useState(color.toUpperCase());

  const svAreaRef = useRef<HTMLDivElement | null>(null);
  const hueBarRef = useRef<HTMLDivElement | null>(null);

  // Sync external color updates (e.g. clicking a preset pair or Swap button)
  // while preserving hue when saturation or value is 0 (pure white/black/gray)
  useEffect(() => {
    const norm = normalizeHex(color);
    if (!norm) return;
    setHexDraft(norm);
    const nextHsv = hexToHsv(norm);
    setHsv((prev) => ({
      h: nextHsv.s === 0 || nextHsv.v === 0 ? prev.h : nextHsv.h,
      s: nextHsv.s,
      v: nextHsv.v,
    }));
  }, [color]);

  const rgb = hexToRgb(color);
  const pureHueHex = hsvToHex({ h: hsv.h, s: 1, v: 1 });

  const updateSvFromClientPoint = (clientX: number, clientY: number) => {
    const el = svAreaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const s = clamp((clientX - rect.left) / rect.width, 0, 1);
    const v = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
    const next = { h: hsv.h, s, v };
    setHsv(next);
    const hex = hsvToHex(next);
    setHexDraft(hex);
    onChange(hex);
  };

  const updateHueFromClientPoint = (clientX: number) => {
    const el = hueBarRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const h = clamp(((clientX - rect.left) / rect.width) * 360, 0, 359.9);
    const next = { h, s: hsv.s, v: hsv.v };
    setHsv(next);
    const hex = hsvToHex(next);
    setHexDraft(hex);
    onChange(hex);
  };

  const handleSvPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSvFromClientPoint(e.clientX, e.clientY);
  };

  const handleSvPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    e.preventDefault();
    updateSvFromClientPoint(e.clientX, e.clientY);
  };

  const handleHuePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    updateHueFromClientPoint(e.clientX);
  };

  const handleHuePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    e.preventDefault();
    updateHueFromClientPoint(e.clientX);
  };

  const handleRgbChange = (channel: 'r' | 'g' | 'b', raw: string) => {
    const parsed = raw === '' ? 0 : parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    const nextRgb = { ...rgb, [channel]: clamp(parsed, 0, 255) };
    const nextHex = rgbToHex(nextRgb);
    const nextHsv = rgbToHsv(nextRgb);
    setHsv((prev) => ({
      h: nextHsv.s === 0 || nextHsv.v === 0 ? prev.h : nextHsv.h,
      s: nextHsv.s,
      v: nextHsv.v,
    }));
    setHexDraft(nextHex);
    onChange(nextHex);
  };

  const handleHexInputChange = (val: string) => {
    setHexDraft(val.toUpperCase());
    const norm = normalizeHex(val);
    if (norm) {
      const nextHsv = hexToHsv(norm);
      setHsv((prev) => ({
        h: nextHsv.s === 0 || nextHsv.v === 0 ? prev.h : nextHsv.h,
        s: nextHsv.s,
        v: nextHsv.v,
      }));
      onChange(norm);
    }
  };

  return (
    <div className="cp-container" aria-label={`${label} continuous color picker`}>
      {/* Continuous 2D Saturation / Brightness Spectrum Grid */}
      <div
        ref={svAreaRef}
        className="cp-sv-grid"
        style={{ backgroundColor: pureHueHex }}
        onPointerDown={handleSvPointerDown}
        onPointerMove={handleSvPointerMove}
        role="slider"
        aria-label={`${label} saturation and brightness`}
        aria-valuetext={color}
        tabIndex={0}
      >
        <div className="cp-sv-white" />
        <div className="cp-sv-black" />
        <div
          className="cp-sv-thumb"
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            backgroundColor: color,
          }}
        />
      </div>

      {/* Preview Swatch + Continuous Rainbow Hue Bar */}
      <div className="cp-hue-row">
        <span
          className="cp-preview-dot"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
        <div
          ref={hueBarRef}
          className="cp-hue-bar"
          onPointerDown={handleHuePointerDown}
          onPointerMove={handleHuePointerMove}
          role="slider"
          aria-label={`${label} hue`}
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={Math.round(hsv.h)}
          tabIndex={0}
        >
          <div
            className="cp-hue-thumb"
            style={{
              left: `${(hsv.h / 360) * 100}%`,
              backgroundColor: pureHueHex,
            }}
          />
        </div>
      </div>

      {/* R / G / B + Hex Numeric Inputs */}
      <div className="cp-inputs-row">
        <label className="cp-field">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={255}
            value={rgb.r}
            onChange={(e) => handleRgbChange('r', e.target.value)}
            className="cp-num-input"
            aria-label={`${label} Red`}
          />
          <span className="cp-field-tag">R</span>
        </label>

        <label className="cp-field">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={255}
            value={rgb.g}
            onChange={(e) => handleRgbChange('g', e.target.value)}
            className="cp-num-input"
            aria-label={`${label} Green`}
          />
          <span className="cp-field-tag">G</span>
        </label>

        <label className="cp-field">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={255}
            value={rgb.b}
            onChange={(e) => handleRgbChange('b', e.target.value)}
            className="cp-num-input"
            aria-label={`${label} Blue`}
          />
          <span className="cp-field-tag">B</span>
        </label>

        <label className="cp-field cp-field-hex">
          <input
            type="text"
            value={hexDraft}
            onChange={(e) => handleHexInputChange(e.target.value)}
            maxLength={7}
            spellCheck={false}
            className="cp-num-input cp-hex-input"
            aria-label={`${label} Hex`}
          />
          <span className="cp-field-tag">HEX</span>
        </label>
      </div>
    </div>
  );
};
