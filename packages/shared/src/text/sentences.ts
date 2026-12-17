/**
 * Sentence counting for the `summary` rule (3–5 sentences).
 *
 * Splitting sentences in Polish is ambiguous: "sp. z o.o.", "ul. Portowa", "12 marca 2026 r."
 * or initials such as "A. Kowalczyk" all end with a period that may or may not end a sentence.
 * Instead of guessing, the estimator returns a range: `min` counts only certain boundaries,
 * `max` counts every possible one. Validation rejects a summary only when it is out of range
 * for sure, so a correct summary is never rejected because of an abbreviation.
 */
export interface SentenceCountEstimate {
  readonly min: number;
  readonly max: number;
}

/** Lower-case abbreviations (without the final period) that often precede a capital letter. */
// prettier-ignore
const ABBREVIATIONS: ReadonlySet<string> = new Set([
  // Polish
  'al', 'art', 'dot', 'dr', 'ds', 'gen', 'godz', 'gr', 'hab', 'im', 'inż', 'itd', 'itp', 'jw', 'mgr',
  'mld', 'mln', 'nr', 'np', 'ok', 'os', 'pkt', 'pl', 'poz', 'prof', 'r', 'red', 'sp', 'str', 'św',
  'tel', 'tj', 'tys', 'tzn', 'tzw', 'ul', 'ust', 'wg', 'ww', 'zał', 'zł', 'zob',
  // English
  'approx', 'ave', 'co', 'corp', 'dept', 'est', 'etc', 'fig', 'inc', 'jr', 'llc', 'ltd', 'mr', 'mrs',
  'ms', 'no', 'nos', 'plc', 'sr', 'st', 'vol', 'vs',
  // German
  'abs', 'bzw', 'ca', 'ggf', 'inkl', 'usw', 'zzgl',
]);

/** Terminal punctuation, optional closing quotes or brackets, whitespace, then a sentence start. */
const BOUNDARY_CANDIDATE = /([.!?…]+)["'”’»)\]]*\s+(?=["'„“«([]?[\p{Lu}\p{N}])/gu;
const LAST_TOKEN = /(\S+)$/u;
const WRAPPING_CHARACTERS = /^["'„“«([]+|["'”’»)\]]+$/gu;

export function estimateSentenceCount(text: string): SentenceCountEstimate {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { min: 0, max: 0 };
  }

  let certain = 0;
  let possible = 0;

  for (const match of trimmed.matchAll(BOUNDARY_CANDIDATE)) {
    const punctuation = match[1] ?? '';
    if (/[!?]/u.test(punctuation)) {
      certain += 1;
      continue;
    }
    const precedingToken = LAST_TOKEN.exec(trimmed.slice(0, match.index))?.[1] ?? '';
    if (isAmbiguousToken(precedingToken)) {
      possible += 1;
    } else {
      certain += 1;
    }
  }

  // The text after the last boundary is a sentence too, with or without final punctuation.
  return { min: certain + 1, max: certain + possible + 1 };
}

export function isSentenceCountWithin(text: string, min: number, max: number): boolean {
  const estimate = estimateSentenceCount(text);
  return estimate.min <= max && estimate.max >= min;
}

function isAmbiguousToken(token: string): boolean {
  const word = token.replace(WRAPPING_CHARACTERS, '');
  if (word.length === 0) {
    return true;
  }
  // "o.o", "S.A", "12.03.2026", "e.g": a period inside the token marks an abbreviation or a date.
  if (word.includes('.')) {
    return true;
  }
  // Initials ("A. Kowalczyk") and numbers ("punkt 3. Strony") are ambiguous.
  if (/^\p{L}$/u.test(word) || /^\p{N}+$/u.test(word)) {
    return true;
  }
  return ABBREVIATIONS.has(word.toLowerCase());
}
