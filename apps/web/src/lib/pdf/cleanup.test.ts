import { describe, expect, it } from 'vitest';

import { removeRunningHeaders } from './cleanup';

function page(number: number, body: string): string {
  return [
    'Umowa ramowa nr 14/2026 — Nordwave Logistics POUFNE',
    body,
    `Wersja 1.3 · 12.03.2026 Strona ${String(number)} z 4`,
  ].join('\n');
}

describe('removeRunningHeaders', () => {
  it('removes headers and footers repeated on most pages, including page numbers', () => {
    const pages = [
      page(1, '§ 1. Definicje'),
      page(2, '§ 2. Przedmiot'),
      page(3, '§ 3. Okres'),
      page(4, '§ 4. Harmonogram'),
    ];
    expect(removeRunningHeaders(pages)).toEqual([
      '§ 1. Definicje',
      '§ 2. Przedmiot',
      '§ 3. Okres',
      '§ 4. Harmonogram',
    ]);
  });

  it('keeps pages without text in place', () => {
    const pages = [page(1, 'A'), '', page(3, 'C'), page(4, 'D')];
    expect(removeRunningHeaders(pages)).toEqual(['A', '', 'C', 'D']);
  });

  it('leaves short documents untouched', () => {
    const pages = [page(1, 'A'), page(2, 'B')];
    expect(removeRunningHeaders(pages)).toEqual(pages);
  });

  it('does not remove repeated lines from the middle of a page', () => {
    const body = ['Wstęp', 'x', 'y', 'Ta sama linia', 'z', 'w', 'Koniec'].join('\n');
    const pages = [body, body, body];
    // Edge lines repeat too, so they go; the middle line stays.
    expect(removeRunningHeaders(pages)[0]).toBe('Ta sama linia');
  });
});
