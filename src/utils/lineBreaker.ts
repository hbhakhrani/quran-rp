import { BISMILLAH_INDOPAK, BISMILLAH_UTHMANI } from '../data/fallbackSurahs';
import { FONT_FAMILIES, FontFamilyId, ReadingLine, ScriptType, SurahMeta, VerseData } from '../types';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicIndicDigits(num: number): string {
  return String(num)
    .split('')
    .map((ch) => {
      const digit = Number(ch);
      return Number.isNaN(digit) ? ch : ARABIC_DIGITS[digit];
    })
    .join('');
}

export function formatAyahMarker(ayahNumber: number): string {
  return `﴿${toArabicIndicDigits(ayahNumber)}﴾`;
}

// Standalone Quranic pause/waqf marks and small signs that should stay attached to the previous word
const STANDALONE_QURAN_MARKS = /^[\u06D6-\u06ED\u0615-\u061A\u06E9\u06DE]+$/;

/**
 * Splits an ayah into displayable word tokens while ensuring standalone waqf/pause marks
 * remain attached to the preceding word instead of appearing alone on a line.
 */
export function tokenizeAyahWords(text: string): string[] {
  const rawTokens = text.trim().split(/\s+/).filter(Boolean);
  const merged: string[] = [];

  for (const token of rawTokens) {
    if (merged.length > 0 && STANDALONE_QURAN_MARKS.test(token)) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${token}`;
    } else {
      merged.push(token);
    }
  }

  return merged;
}

export interface LineMeasureConfig {
  maxWidthPx: number;
  fontSizePx: number;
  fontFamily: FontFamilyId;
  fontWeight: 400 | 700;
  wordSpacingPx: number;
  showAyahEndMarker: boolean;
  script: ScriptType;
}

let cachedMeasurer: HTMLSpanElement | null = null;

function getDomMeasurer(): HTMLSpanElement {
  if (cachedMeasurer && document.body.contains(cachedMeasurer)) {
    return cachedMeasurer;
  }
  const span = document.createElement('span');
  span.setAttribute('aria-hidden', 'true');
  span.setAttribute('dir', 'rtl');
  span.setAttribute('lang', 'ar');
  span.style.position = 'fixed';
  span.style.top = '-9999px';
  span.style.left = '-9999px';
  span.style.visibility = 'hidden';
  span.style.pointerEvents = 'none';
  span.style.whiteSpace = 'nowrap';
  span.style.display = 'inline-block';
  span.style.padding = '0';
  span.style.margin = '0';
  document.body.appendChild(span);
  cachedMeasurer = span;
  return span;
}

function measureTextWidth(measurer: HTMLSpanElement, text: string): number {
  measurer.textContent = text;
  return measurer.getBoundingClientRect().width;
}

/**
 * Dynamically breaks every ayah of a Surah into single visual lines that strictly fit
 * inside the user's chosen reading width at the exact active font settings.
 */
export function buildReadingLines(
  surah: SurahMeta,
  verses: VerseData[],
  config: LineMeasureConfig
): ReadingLine[] {
  const measurer = getDomMeasurer();
  measurer.style.fontFamily = FONT_FAMILIES[config.fontFamily].css;
  measurer.style.fontSize = `${config.fontSizePx}px`;
  measurer.style.fontWeight = String(config.fontWeight);
  measurer.style.wordSpacing = `${config.wordSpacingPx}px`;

  // Safety margin so diacritics/ligatures never touch the edges or trigger wrapping
  const safeWidth = Math.max(120, config.maxWidthPx - 12);
  const allLines: ReadingLine[] = [];

  // Prepend Bismillah lines for Surahs with bismillahPre (all except Al-Fatihah & At-Tawbah)
  if (surah.bismillahPre) {
    const bismillahText =
      config.script === 'indopak' ? BISMILLAH_INDOPAK : BISMILLAH_UTHMANI;
    const bisTokens = tokenizeAyahWords(bismillahText);
    const bisChunks = packTokensIntoLines(bisTokens, safeWidth, measurer);
    bisChunks.forEach((chunk, idx) => {
      allLines.push({
        id: `${surah.id}:0:${idx}`,
        ayahNumber: 0,
        lineInAyah: idx + 1,
        totalLinesInAyah: bisChunks.length,
        startWordIndex: chunk.startWordIndex,
        text: chunk.text,
        isBismillah: true,
        endsAyah: idx === bisChunks.length - 1,
        translation: 'In the Name of Allah—the Most Compassionate, Most Merciful.',
        scaleFactor: chunk.scaleFactor,
      });
    });
  }

  for (const verse of verses) {
    const tokens = tokenizeAyahWords(verse.text);
    if (tokens.length === 0) continue;

    if (config.showAyahEndMarker) {
      const marker = formatAyahMarker(verse.ayahNumber);
      // Attach marker cleanly to the final token or keep as final unit
      tokens[tokens.length - 1] = `${tokens[tokens.length - 1]} ${marker}`;
    }

    const chunks = packTokensIntoLines(tokens, safeWidth, measurer);
    chunks.forEach((chunk, idx) => {
      allLines.push({
        id: `${surah.id}:${verse.ayahNumber}:${idx}`,
        ayahNumber: verse.ayahNumber,
        lineInAyah: idx + 1,
        totalLinesInAyah: chunks.length,
        startWordIndex: chunk.startWordIndex,
        text: chunk.text,
        isBismillah: false,
        endsAyah: idx === chunks.length - 1,
        translation: verse.translation,
        scaleFactor: chunk.scaleFactor,
      });
    });
  }

  return allLines;
}

interface PackedChunk {
  text: string;
  startWordIndex: number;
  scaleFactor: number;
}

function packTokensIntoLines(
  tokens: string[],
  safeWidth: number,
  measurer: HTMLSpanElement
): PackedChunk[] {
  const chunks: PackedChunk[] = [];
  let currentTokens: string[] = [];
  let startIdx = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (currentTokens.length === 0) {
      currentTokens = [token];
      startIdx = i;
      continue;
    }

    const candidate = [...currentTokens, token].join(' ');
    const width = measureTextWidth(measurer, candidate);

    if (width <= safeWidth) {
      currentTokens.push(token);
    } else {
      const finalized = currentTokens.join(' ');
      const finalWidth = measureTextWidth(measurer, finalized);
      chunks.push({
        text: finalized,
        startWordIndex: startIdx,
        scaleFactor: finalWidth > safeWidth ? Math.max(0.55, safeWidth / finalWidth) : 1,
      });
      currentTokens = [token];
      startIdx = i;
    }
  }

  if (currentTokens.length > 0) {
    const finalized = currentTokens.join(' ');
    const finalWidth = measureTextWidth(measurer, finalized);
    chunks.push({
      text: finalized,
      startWordIndex: startIdx,
      scaleFactor: finalWidth > safeWidth ? Math.max(0.55, safeWidth / finalWidth) : 1,
    });
  }

  return chunks;
}

/**
 * Finds the line index that contains the saved (ayahNumber, wordIndex), so changing
 * font size or reading width preserves the exact word the user was reading.
 */
export function findLineIndexForPosition(
  lines: ReadingLine[],
  ayahNumber: number,
  wordIndex: number
): number {
  if (lines.length === 0) return 0;

  const ayahLines = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.ayahNumber === ayahNumber);

  if (ayahLines.length === 0) {
    // If ayahNumber was 0 (Bismillah) on a surah without Bismillah, land on line 0
    const firstGte = lines.findIndex((l) => l.ayahNumber >= ayahNumber);
    return firstGte >= 0 ? firstGte : 0;
  }

  let bestIndex = ayahLines[0].index;
  for (const item of ayahLines) {
    if (item.line.startWordIndex <= wordIndex) {
      bestIndex = item.index;
    } else {
      break;
    }
  }

  return bestIndex;
}
