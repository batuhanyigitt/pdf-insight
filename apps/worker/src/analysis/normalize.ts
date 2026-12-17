import { DOCUMENT_TYPES, LIMITS } from '@pdf-insight/shared';

/**
 * Deterministic clean-up of the model's JSON before validation: only changes that cannot
 * alter meaning (whitespace, duplicates, letter case, unambiguous currency symbols and date
 * formats). Anything else that is wrong is left for validation, which triggers the retry.
 */

type JsonRecord = Record<string, unknown>;

const CURRENCY_ALIASES: Record<string, string> = {
  ZŁ: 'PLN',
  ZL: 'PLN',
  PLZ: 'PLN',
  '€': 'EUR',
  EURO: 'EUR',
  US$: 'USD',
  '£': 'GBP',
  KČ: 'CZK',
};

const TYPE_ALIASES: Record<string, string> = {
  invoice: 'faktura',
  contract: 'umowa',
  agreement: 'umowa',
  offer: 'oferta',
  quote: 'oferta',
  quotation: 'oferta',
  report: 'raport',
  other: 'inne',
};

const LIST_LIMITS: Record<string, number> = {
  organizations: LIMITS.maxListItems,
  people: LIMITS.maxListItems,
  amounts: LIMITS.maxListItems,
  dates: LIMITS.maxListItems,
  keywords: LIMITS.maxKeywords,
  keyPoints: LIMITS.keyPoints.max,
};

export function normalizeExtraction(raw: unknown): unknown {
  if (!isRecord(raw)) {
    return raw;
  }
  const result: JsonRecord = { ...raw };

  for (const key of ['language', 'title', 'date']) {
    result[key] = emptyToNull(trimString(result[key]));
  }
  if (typeof result['language'] === 'string') {
    result['language'] = result['language'].toLowerCase();
  }
  if (typeof result['date'] === 'string') {
    result['date'] = normalizeDate(result['date']);
  }
  if (typeof result['type'] === 'string') {
    const type = result['type'].trim().toLowerCase();
    result['type'] = (DOCUMENT_TYPES as readonly string[]).includes(type)
      ? type
      : (TYPE_ALIASES[type] ?? type);
  }

  for (const key of ['summarySentences', 'keyPoints', 'organizations', 'people', 'keywords']) {
    if (Array.isArray(result[key])) {
      result[key] = uniqueStrings(result[key], LIST_LIMITS[key]);
    }
  }
  if (Array.isArray(result['summarySentences'])) {
    const sentences: unknown[] = result['summarySentences'];
    result['summarySentences'] = sentences.map((sentence) =>
      typeof sentence === 'string' && !/[.!?…]$/u.test(sentence) ? `${sentence}.` : sentence,
    );
  }
  if (Array.isArray(result['amounts'])) {
    result['amounts'] = result['amounts'].map(normalizeAmount).slice(0, LIST_LIMITS['amounts']);
  }
  if (Array.isArray(result['dates'])) {
    result['dates'] = result['dates'].map(normalizeDateEntry).slice(0, LIST_LIMITS['dates']);
  }
  return result;
}

/** "12.03.2026" → "2026-03-12", "2026-03-12T00:00:00Z" → "2026-03-12"; other strings unchanged. */
export function normalizeDate(value: string): string {
  const trimmed = value.trim();
  const polish = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(trimmed);
  if (polish !== null) {
    const [, day = '', month = '', year = ''] = polish;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  const withTime = /^(\d{4}-\d{2}-\d{2})T[\d:.]+(Z|[+-]\d{2}:?\d{2})?$/.exec(trimmed);
  return withTime?.[1] ?? trimmed;
}

function normalizeAmount(entry: unknown): unknown {
  if (!isRecord(entry)) {
    return entry;
  }
  const amount: JsonRecord = { ...entry, context: trimString(entry['context']) };
  if (typeof entry['value'] === 'string') {
    const parsed = parseLocaleNumber(entry['value']);
    amount['value'] = parsed ?? entry['value'];
  }
  const currency = emptyToNull(trimString(entry['currency']));
  if (typeof currency === 'string') {
    const upper = currency.toUpperCase();
    amount['currency'] = CURRENCY_ALIASES[upper] ?? upper;
  } else {
    amount['currency'] = currency;
  }
  return amount;
}

function normalizeDateEntry(entry: unknown): unknown {
  if (!isRecord(entry)) {
    return entry;
  }
  const date = trimString(entry['date']);
  return {
    ...entry,
    date: typeof date === 'string' ? normalizeDate(date) : date,
    context: trimString(entry['context']),
  };
}

/** Parses "12 500,00", "12.500,00", "12,500.00" and "12500" as numbers. */
export function parseLocaleNumber(value: string): number | null {
  const compact = value.replace(/[\s\u00a0\u202f]/g, '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(compact)) {
    return null;
  }
  const lastComma = compact.lastIndexOf(',');
  const lastDot = compact.lastIndexOf('.');
  const decimalSeparator = lastComma > lastDot ? ',' : '.';
  const otherSeparator = decimalSeparator === ',' ? '.' : ',';
  const decimalIndex = Math.max(lastComma, lastDot);
  const fraction = decimalIndex === -1 ? '' : compact.slice(decimalIndex + 1);

  // "12,500" or "12.500" (three digits after a single separator) is a thousands group.
  const looksLikeThousands =
    fraction.length === 3 &&
    compact.split(decimalSeparator).length === 2 &&
    !compact.includes(otherSeparator);
  const normalized = looksLikeThousands
    ? compact.replace(/[.,]/g, '')
    : compact.split(otherSeparator).join('').replace(decimalSeparator, '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function uniqueStrings(values: readonly unknown[], limit = Number.POSITIVE_INFINITY): unknown[] {
  const seen = new Set<string>();
  const result: unknown[] = [];
  for (const value of values) {
    if (typeof value !== 'string') {
      result.push(value);
      continue;
    }
    const trimmed = value.trim().replace(/\s+/g, ' ');
    const key = trimmed.toLowerCase();
    if (trimmed.length > 0 && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result.slice(0, limit);
}

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;
}

function emptyToNull(value: unknown): unknown {
  return value === '' ? null : value;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
