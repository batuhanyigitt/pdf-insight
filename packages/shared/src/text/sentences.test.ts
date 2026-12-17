import { describe, expect, it } from 'vitest';

import { estimateSentenceCount, isSentenceCountWithin } from './sentences';

describe('estimateSentenceCount', () => {
  it('returns zero for empty text', () => {
    expect(estimateSentenceCount('   ')).toEqual({ min: 0, max: 0 });
  });

  it('counts plain sentences exactly', () => {
    const text =
      'Umowa została zawarta w Gdańsku. Obowiązuje przez dwa lata. Czy można ją wypowiedzieć? Tak!';
    expect(estimateSentenceCount(text)).toEqual({ min: 4, max: 4 });
  });

  it('counts a final sentence without terminal punctuation', () => {
    expect(estimateSentenceCount('Pierwsze zdanie. Drugie zdanie bez kropki')).toEqual({
      min: 2,
      max: 2,
    });
  });

  it('does not split on abbreviations followed by a lower-case word', () => {
    const text = 'Umowę zawarto z Przykład sp. z o.o. w dniu 12.03.2026 r. w Gdańsku.';
    expect(estimateSentenceCount(text)).toEqual({ min: 1, max: 1 });
  });

  it('treats an abbreviation before a capital letter as an uncertain boundary', () => {
    const text =
      'Siedziba mieści się przy ul. Portowa 18. Umowa obowiązuje od 1 kwietnia 2026 r. Strony są zgodne.';
    // "ul. Portowa", "18. Umowa" and "2026 r. Strony" are all uncertain boundaries.
    // The true count (3) lies inside the returned range.
    expect(estimateSentenceCount(text)).toEqual({ min: 1, max: 4 });
  });

  it('treats initials and company suffixes as uncertain', () => {
    const text =
      'Aneks podpisał A. Kowalczyk. Wykonawcą jest Kwadrat Software S.A. Umowa jest ważna.';
    // Certain: "Kowalczyk. Wykonawcą". Uncertain: "A. Kowalczyk" and "S.A. Umowa".
    expect(estimateSentenceCount(text)).toEqual({ min: 2, max: 4 });
  });

  it('handles closing quotes and English text', () => {
    const text =
      'The parties signed the "Framework Agreement." It runs for 24 months. Fees are paid in EUR.';
    expect(estimateSentenceCount(text)).toEqual({ min: 3, max: 3 });
  });
});

describe('isSentenceCountWithin', () => {
  it('accepts text whose possible range overlaps the allowed range', () => {
    const text = 'Umowa obowiązuje od 1 kwietnia 2026 r. Strony są zgodne. Płatność w PLN.';
    expect(isSentenceCountWithin(text, 3, 5)).toBe(true);
  });

  it('rejects text that is certainly too short', () => {
    expect(isSentenceCountWithin('Jedno zdanie. Drugie zdanie.', 3, 5)).toBe(false);
  });

  it('rejects text that is certainly too long', () => {
    const text = 'Raz. Dwa. Trzy. Cztery. Pięć. Sześć.';
    expect(isSentenceCountWithin(text, 3, 5)).toBe(false);
  });
});
