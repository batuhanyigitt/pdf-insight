import type { DocumentType } from '@pdf-insight/shared';

const LOCALE = 'pl-PL';

const numberFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const plainAmountFormat = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const dayFormat = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const monthFormat = new Intl.DateTimeFormat(LOCALE, {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const languageNames = new Intl.DisplayNames([LOCALE], { type: 'language' });

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  faktura: 'Faktura',
  umowa: 'Umowa',
  oferta: 'Oferta',
  raport: 'Raport',
  inne: 'Inny dokument',
};

/** Polish plural forms: 1 strona, 2–4 strony, 5+ stron (and 12–14 stron). */
export function pluralize(count: number, one: string, few: string, many: string): string {
  if (count === 1) {
    return one;
  }
  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) {
    return few;
  }
  return many;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${String(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${numberFormat.format(Math.round(bytes / 1024))} KB`;
  }
  return `${numberFormat.format(bytes / (1024 * 1024))} MB`;
}

/** "184 500,00 zł"; amounts without a known currency keep two decimals and no symbol. */
export function formatAmount(value: number, currency: string | null): string {
  if (currency === null) {
    return plainAmountFormat.format(value);
  }
  try {
    return new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).format(value);
  } catch {
    return `${plainAmountFormat.format(value)} ${currency}`;
  }
}

/** Formats YYYY-MM-DD, YYYY-MM and YYYY as Polish dates: "12 marca 2026", "kwiecień 2027", "2027". */
export function formatIsoDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  if (year === undefined || Number.isNaN(year)) {
    return value;
  }
  if (month === undefined) {
    return String(year);
  }
  if (day === undefined) {
    return monthFormat.format(Date.UTC(year, month - 1, 1));
  }
  return dayFormat.format(Date.UTC(year, month - 1, day));
}

export function formatLanguage(code: string | null): string | null {
  if (code === null) {
    return null;
  }
  const name = languageNames.of(code);
  return name === undefined || name === code ? code : name;
}

/** "11", "3 i 11", "1, 2 i 5" */
export function formatList(items: readonly (string | number)[]): string {
  const values = items.map(String);
  if (values.length <= 1) {
    return values.join('');
  }
  return `${values.slice(0, -1).join(', ')} i ${values.at(-1) ?? ''}`;
}

const savedAtFormat = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "17 gru 2026, 15:42" in the viewer's time zone: when a result was saved to the history. */
export function formatSavedAt(isoDateTime: string): string {
  return savedAtFormat.format(new Date(isoDateTime));
}
