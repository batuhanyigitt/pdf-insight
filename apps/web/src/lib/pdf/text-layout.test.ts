import { describe, expect, it } from 'vitest';

import { layoutPageText, normalizeLines, type PositionedText } from './text-layout';

function item(
  str: string,
  x: number,
  y: number,
  options: Partial<PositionedText> = {},
): PositionedText {
  return { str, x, y, width: str.length * 5, height: 10, hasEOL: false, ...options };
}

describe('layoutPageText', () => {
  it('joins fragments on one baseline and breaks lines when the baseline changes', () => {
    const text = layoutPageText([
      item('Umowa', 0, 700),
      item('ramowa', 35, 700),
      item('§ 1. Definicje', 0, 680),
    ]);
    expect(text).toBe('Umowa ramowa\n§ 1. Definicje');
  });

  it('does not insert a space between touching fragments', () => {
    expect(layoutPageText([item('Wyna', 0, 700), item('grodzenie', 20, 700)])).toBe(
      'Wynagrodzenie',
    );
  });

  it('honours end-of-line markers, including empty ones', () => {
    const text = layoutPageText([
      item('Pierwsza linia', 0, 700),
      item('', 70, 700, { hasEOL: true }),
      item('Druga linia', 0, 700),
    ]);
    expect(text).toBe('Pierwsza linia\nDruga linia');
  });

  it('separates distant table cells with a tab', () => {
    const text = layoutPageText([item('E1', 0, 500), item('27 675,00 zł', 300, 500)]);
    expect(text).toBe('E1\t27 675,00 zł');
  });

  it('starts a new line when text jumps back to the left on the same baseline', () => {
    const text = layoutPageText([item('Lewa kolumna', 300, 500), item('Prawa', 0, 500)]);
    expect(text).toBe('Lewa kolumna\nPrawa');
  });
});

describe('normalizeLines', () => {
  it('collapses repeated spaces and blank lines', () => {
    expect(normalizeLines(['  a   b ', '', '', 'c'])).toBe('a b\n\nc');
  });

  it('joins a word hyphenated across lines', () => {
    expect(normalizeLines(['przed-', 'wdrożeniowa analiza'])).toBe('przedwdrożeniowa analiza');
  });

  it('keeps hyphens that are not word breaks', () => {
    expect(normalizeLines(['PO-NW-2026-', '0311'])).toBe('PO-NW-2026-\n0311');
    expect(normalizeLines(['Go-', 'Live'])).toBe('Go-\nLive');
  });
});
