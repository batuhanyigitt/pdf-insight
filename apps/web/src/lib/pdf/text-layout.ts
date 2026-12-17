/**
 * Rebuilds readable text from the positioned fragments that PDF.js returns for a page.
 * Pure function: it knows nothing about PDF.js, so it is unit-tested without a browser.
 */
export interface PositionedText {
  readonly str: string;
  /** Left edge of the fragment in PDF user space. */
  readonly x: number;
  /** Baseline of the fragment in PDF user space (grows upwards). */
  readonly y: number;
  readonly width: number;
  /** Font size of the fragment; used as the unit for gaps and line changes. */
  readonly height: number;
  /** PDF.js marks the last fragment of a line. */
  readonly hasEOL: boolean;
}

/** Same baseline when the vertical shift is below this fraction of the font size. */
const SAME_LINE_TOLERANCE = 0.5;
/** A horizontal gap wider than this fraction of the font size is a word space. */
const WORD_GAP = 0.15;
/** A gap wider than this many font sizes separates table columns. */
const COLUMN_GAP = 2;

export function layoutPageText(items: readonly PositionedText[]): string {
  const lines: string[] = [];
  let line = '';
  let previous: PositionedText | null = null;

  for (const item of items) {
    if (previous !== null && item.str.length > 0) {
      const unit = Math.max(item.height, previous.height, 1);
      const startsNewLine =
        Math.abs(item.y - previous.y) > unit * SAME_LINE_TOLERANCE || item.x + unit < previous.x;
      if (startsNewLine) {
        lines.push(line);
        line = '';
      } else {
        line += separator(previous, item, unit, line);
      }
    }

    if (item.str.length > 0) {
      line += item.str;
      previous = item;
    }
    if (item.hasEOL) {
      lines.push(line);
      line = '';
      previous = null;
    }
  }
  lines.push(line);

  return normalizeLines(lines);
}

function separator(
  previous: PositionedText,
  item: PositionedText,
  unit: number,
  line: string,
): string {
  if (/\s$/u.test(line) || /^\s/u.test(item.str)) {
    return '';
  }
  const gap = item.x - (previous.x + previous.width);
  if (gap > unit * COLUMN_GAP) {
    return '\t';
  }
  return gap > unit * WORD_GAP ? ' ' : '';
}

/** Collapses spaces, joins words hyphenated across lines and limits blank lines to one. */
export function normalizeLines(lines: readonly string[]): string {
  const cleaned = lines.map((line) =>
    line
      .replace(/ {2,}/g, ' ')
      .replace(/ ?\t ?/g, '\t')
      .trim(),
  );

  const joined: string[] = [];
  for (const line of cleaned) {
    const last = joined.at(-1);
    if (last !== undefined && /\p{Ll}-$/u.test(last) && /^\p{Ll}/u.test(line)) {
      joined[joined.length - 1] = last.slice(0, -1) + line;
    } else if (line.length > 0 || (last !== undefined && last.length > 0)) {
      joined.push(line);
    }
  }

  return joined.join('\n').trim();
}
