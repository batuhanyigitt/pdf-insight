import { foldText } from './text';

/**
 * Grounding checks: an amount or a date is kept only if the document actually mentions it.
 * This catches hallucinated values ("Model nie zgaduje") and values that an injection might
 * try to plant, independently of what the model claims.
 */

const MULTIPLIERS: readonly { readonly pattern: RegExp; readonly factor: number }[] = [
  { pattern: /^\s*(tys\.?|tysi\w*|thousand|k)\b/, factor: 1_000 },
  { pattern: /^\s*(mln|milion\w*|million\w*|m)\b/, factor: 1_000_000 },
  { pattern: /^\s*(mld|miliard\w*|billion\w*|bn)\b/, factor: 1_000_000_000 },
];

const NUMBER_TOKEN = /\d{1,3}(?:[ \u00a0\u202f.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d+)?/g;

/** Currency words and symbols (folded text) that mark a number as money. */
const CURRENCY_AFTER =
  /^\s*(?:[a-z]{0,6}\s+)?(zl|pln|eur|euro|€|usd|\$|gbp|£|chf|czk|kc|ron|huf|sek|nok|dkk|uah|try|jpy|cny|cad|aud)(?![a-z])/;
const CURRENCY_BEFORE = /(pln|eur|€|usd|\$|gbp|£|chf)\s*$/;
/** Decimal part or thousands groups: "12 730,50", "8,600.00", "184 500". */
const MONEY_FORMAT = /[.,]\d{2}$|\d[ \u00a0\u202f.,]\d{3}/;

/**
 * Numeric values the document states as money, in cents. A bare small integer ("od 1 kwietnia",
 * "§ 5") does not count: a number must be next to a currency or multiplier word, or be written
 * like an amount (decimal part or thousands grouping).
 */
export function collectAmountCandidates(text: string): Set<number> {
  const candidates = new Set<number>();
  const folded = foldText(text);
  addAmountCandidates(folded, candidates);
  // A line break can split an amount ("12\n300,00 PLN" in OCR text or a wrapped line);
  // the joined reading is added next to the original one.
  const joined = folded.replace(WRAPPED_NUMBER, '$1 $2');
  if (joined !== folded) {
    addAmountCandidates(joined, candidates);
  }
  return candidates;
}

/** A 1–3 digit group at the end of a line followed by a 3-digit group at the start of the next. */
const WRAPPED_NUMBER =
  /(\b\d{1,3})[ \t]*\n[ \t]*(\d{3}(?:[ \u00a0\u202f.,]\d{3})*(?:[.,]\d{1,2})?\b)/g;

function addAmountCandidates(folded: string, candidates: Set<number>): void {
  for (const match of folded.matchAll(NUMBER_TOKEN)) {
    const token = match[0];
    const after = folded.slice(match.index + token.length, match.index + token.length + 24);
    const before = folded.slice(Math.max(0, match.index - 6), match.index);
    const multiplier = MULTIPLIERS.find(({ pattern }) => pattern.test(after));
    const isMoney =
      CURRENCY_AFTER.test(after) ||
      CURRENCY_BEFORE.test(before) ||
      MONEY_FORMAT.test(token) ||
      multiplier !== undefined;
    if (!isMoney) {
      continue;
    }
    for (const value of interpretNumber(token)) {
      candidates.add(toCents(value));
      if (multiplier !== undefined) {
        candidates.add(toCents(value * multiplier.factor));
      }
    }
  }
}

export function isAmountGrounded(value: number, candidates: ReadonlySet<number>): boolean {
  return candidates.has(toCents(Math.abs(value)));
}

function interpretNumber(token: string): number[] {
  const compact = token.replace(/[ \u00a0\u202f]/g, '');
  const values = new Set<number>();
  // Comma as decimal separator, dots as thousands (Polish, German).
  values.add(Number(compact.replace(/\./g, '').replace(',', '.')));
  // Dot as decimal separator, commas as thousands (English).
  values.add(Number(compact.replace(/,/g, '')));
  // Every separator as a thousands separator ("12.500" or "12,500").
  values.add(Number(compact.replace(/[.,]/g, '')));
  return [...values].filter((value) => Number.isFinite(value));
}

function toCents(value: number): number {
  return Math.round(value * 100);
}

// Month names (folded, without diacritics) and their numbers; Polish forms and English.
const MONTHS: readonly (readonly [RegExp, number])[] = [
  [/^(styczn|styczen|january|jan\b)/, 1],
  [/^(lut|february|feb\b)/, 2],
  [/^(marc|marzec|march|mar\b)/, 3],
  [/^(kwietn|kwiecien|april|apr\b)/, 4],
  [/^(maj|may\b)/, 5],
  [/^(czerwc|czerwiec|june|jun\b)/, 6],
  [/^(lipc|lipiec|july|jul\b)/, 7],
  [/^(sierpn|sierpien|august|aug\b)/, 8],
  [/^(wrzesn|wrzesien|september|sept?\b)/, 9],
  [/^(pazdziernik|october|oct\b)/, 10],
  [/^(listopad|november|nov\b)/, 11],
  [/^(grudni|grudzien|december|dec\b)/, 12],
];

export interface DateMentions {
  readonly days: ReadonlySet<string>;
  readonly months: ReadonlySet<string>;
  readonly years: ReadonlySet<string>;
}

export function collectDateMentions(text: string): DateMentions {
  const folded = foldText(text);
  const days = new Set<string>();
  const months = new Set<string>();
  const years = new Set<string>();

  const addDay = (year: number, month: number, day: number) => {
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      days.add(`${String(year)}-${pad(month)}-${pad(day)}`);
      months.add(`${String(year)}-${pad(month)}`);
      years.add(String(year));
    }
  };

  for (const match of folded.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/g)) {
    addDay(Number(match[3]), Number(match[2]), Number(match[1]));
  }
  for (const match of folded.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    addDay(Number(match[1]), Number(match[2]), Number(match[3]));
  }
  for (const match of folded.matchAll(/\b(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})\b/g)) {
    const month = monthNumber(match[2] ?? '');
    if (month !== null) {
      addDay(Number(match[3]), month, Number(match[1]));
    }
  }
  for (const match of folded.matchAll(/\b([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})\b/g)) {
    const month = monthNumber(match[1] ?? '');
    if (month !== null) {
      addDay(Number(match[3]), month, Number(match[2]));
    }
  }
  for (const match of folded.matchAll(/\b([a-z]+)\s+(\d{4})\b/g)) {
    const month = monthNumber(match[1] ?? '');
    if (month !== null) {
      months.add(`${match[2] ?? ''}-${pad(month)}`);
      years.add(match[2] ?? '');
    }
  }
  for (const match of folded.matchAll(/\b(1[89]\d{2}|2\d{3})\b/g)) {
    years.add(match[1] ?? '');
  }

  return { days, months, years };
}

export function isDateGrounded(isoDate: string, mentions: DateMentions): boolean {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return mentions.days.has(isoDate);
  }
  if (/^\d{4}-\d{2}$/.test(isoDate)) {
    return mentions.months.has(isoDate);
  }
  return mentions.years.has(isoDate);
}

/** Month names are recognised for these languages; for others dates are not filtered. */
export const DATE_GROUNDING_LANGUAGES: ReadonlySet<string> = new Set(['pl', 'en']);

function monthNumber(word: string): number | null {
  for (const [pattern, month] of MONTHS) {
    if (pattern.test(word)) {
      return month;
    }
  }
  return null;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}
