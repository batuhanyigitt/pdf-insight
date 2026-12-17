import { describe, expect, it } from 'vitest';

import { detectLanguage } from './language';

const POLISH =
  'Umowa została zawarta w Gdańsku w dniu 12 marca 2026 r. pomiędzy Zamawiającym a Wykonawcą. ' +
  'Wykonawca zobowiązuje się do wdrożenia systemu oraz świadczenia usług utrzymania przez okres 24 miesięcy. ' +
  'Wynagrodzenie jest płatne w terminie 14 dni od dnia doręczenia faktury na rachunek bankowy.';

const ENGLISH =
  'This agreement is made between the Customer and the Contractor. The Contractor shall deliver the system ' +
  'and provide maintenance services for a period of 24 months. Fees are payable within 14 days of the invoice.';

const GERMAN =
  'Der Vertrag wird zwischen dem Auftraggeber und dem Auftragnehmer geschlossen. Der Auftragnehmer ist für die ' +
  'Einführung des Systems verantwortlich und die Zahlung erfolgt nach der Abnahme mit einer Frist von 14 Tagen.';

describe('detectLanguage', () => {
  it('identifies a short Polish offer without diacritics', () => {
    const text =
      'OFERTA HANDLOWA NR 17. Data oferty: 12.10.2026. Firma Atlas oferuje dostarczenie 10 biurek. Oferta jest skierowana do firmy Rondo i obejmuje transport oraz montaz. Cena za komplet to 6800 PLN netto. Termin dostawy wynosi 14 dni. Oferta jest wazna do 31.10.2026.';
    expect(detectLanguage(text).code).toBe('pl');
  });

  it('detects Polish', () => {
    expect(detectLanguage(POLISH)).toEqual({ code: 'pl', confident: true });
  });

  it('detects English', () => {
    expect(detectLanguage(ENGLISH)).toEqual({ code: 'en', confident: true });
  });

  it('detects German', () => {
    expect(detectLanguage(GERMAN).code).toBe('de');
  });

  it('keeps Polish for a Polish document with an English appendix', () => {
    const text = `${POLISH} ${POLISH} ${POLISH} Executive summary: ${ENGLISH}`;
    expect(detectLanguage(text)).toEqual({ code: 'pl', confident: true });
  });

  it('returns null for too little text', () => {
    expect(detectLanguage('Faktura 2026/03/007')).toEqual({ code: null, confident: false });
  });
});
