import { foldText } from './text';

/**
 * Deterministic language detection from function words. It gives the model an explicit
 * target language for the summary (brief: "w języku dokumentu") and is preferred over the
 * model's own answer when it is confident, so a Polish contract with an English appendix
 * is still reported as "pl".
 */
// prettier-ignore
const FUNCTION_WORDS: Record<string, readonly string[]> = {
  pl: ['i', 'w', 'z', 'na', 'do', 'nie', 'sie', 'jest', 'oraz', 'od', 'za', 'przez', 'dla', 'ze', 'po', 'lub', 'jak', 'to', 'o', 'a', 'co', 'tym', 'tej', 'ktory', 'ktora', 'jego', 'ich', 'przy', 'umowy', 'dni', 'oferta', 'oferty', 'oferuje', 'dostawy', 'wynosi'],
  en: ['the', 'and', 'of', 'to', 'in', 'is', 'for', 'on', 'with', 'by', 'that', 'this', 'are', 'be', 'as', 'at', 'from', 'or', 'an', 'will', 'shall', 'which', 'it', 'not', 'has', 'have'],
  de: ['der', 'die', 'und', 'das', 'ist', 'nicht', 'mit', 'den', 'von', 'zu', 'auf', 'fur', 'ein', 'eine', 'dem', 'des', 'im', 'sich', 'auch', 'werden', 'wird', 'oder', 'bei', 'nach'],
  fr: ['le', 'la', 'les', 'et', 'des', 'est', 'une', 'un', 'du', 'que', 'pour', 'dans', 'qui', 'sur', 'par', 'pas', 'au', 'avec', 'sont', 'ce', 'aux', 'ou', 'ne', 'sera'],
  es: ['el', 'la', 'los', 'las', 'de', 'y', 'que', 'en', 'del', 'por', 'con', 'para', 'una', 'es', 'al', 'lo', 'como', 'mas', 'pero', 'sus', 'se', 'este', 'esta'],
  it: ['il', 'di', 'che', 'la', 'e', 'per', 'un', 'una', 'del', 'della', 'non', 'sono', 'con', 'gli', 'le', 'dei', 'nel', 'alla', 'come', 'anche', 'questo', 'essere'],
  pt: ['o', 'a', 'os', 'as', 'de', 'do', 'da', 'que', 'e', 'em', 'para', 'com', 'nao', 'uma', 'um', 'por', 'dos', 'das', 'se', 'ao', 'mais', 'como'],
  nl: ['de', 'het', 'een', 'en', 'van', 'is', 'dat', 'op', 'te', 'zijn', 'met', 'voor', 'niet', 'aan', 'er', 'ook', 'als', 'bij', 'door', 'wordt', 'worden'],
  cs: ['a', 'je', 'na', 'se', 'v', 'z', 'do', 'ze', 'pro', 'jako', 'nebo', 'ktery', 'ktera', 'ale', 'jsou', 'byl', 'bude', 'tak', 'jeho', 'podle', 'pri', 'smlouvy'],
  sk: ['a', 'je', 'na', 'sa', 'v', 'z', 'do', 'pre', 'ako', 'alebo', 'ktory', 'ktora', 'ale', 'su', 'bol', 'bude', 'tak', 'jeho', 'podla', 'pri', 'zmluvy'],
  tr: ['ve', 'bir', 'bu', 'ile', 'icin', 'da', 'de', 'olarak', 'olan', 'gibi', 'daha', 'veya', 'her', 'ise', 'kadar', 'sonra', 'tarafindan', 'olup', 'ait', 'uzere'],
  uk: ['i', 'в', 'на', 'з', 'що', 'не', 'до', 'та', 'за', 'як', 'це', 'від', 'по', 'або', 'є', 'для', 'його', 'якщо', 'договору'],
  ru: ['и', 'в', 'на', 'с', 'что', 'не', 'по', 'к', 'как', 'это', 'от', 'для', 'или', 'за', 'из', 'его', 'при', 'если', 'договора'],
};

/** Letters that occur in only one of the candidate languages give a strong extra signal. */
const DISTINCTIVE_LETTERS: Record<string, RegExp> = {
  pl: /[ąęłśźżćń]/g,
  cs: /[ěřůť]/g,
  sk: /[ľĺŕô]/g,
  de: /[ß]/g,
  tr: /[ğış]/g,
  uk: /[іїєґ]/g,
  ru: /[ыэъё]/g,
};

const MIN_EVIDENCE = 12;
const MIN_SHARE = 0.55;

export interface LanguageGuess {
  /** ISO 639-1 code of the most likely language, or null when there is too little text. */
  readonly code: string | null;
  /** True when the evidence clearly favours one language. */
  readonly confident: boolean;
}

export function detectLanguage(text: string): LanguageGuess {
  const words = foldText(text).match(/\p{L}+/gu) ?? [];
  const scores = new Map<string, number>();

  const wordCounts = new Map<string, number>();
  for (const word of words) {
    wordCounts.set(word, (wordCounts.get(word) ?? 0) + 1);
  }
  for (const [language, functionWords] of Object.entries(FUNCTION_WORDS)) {
    let score = 0;
    for (const word of functionWords) {
      score += wordCounts.get(word) ?? 0;
    }
    scores.set(language, score);
  }

  const lower = text.toLowerCase();
  for (const [language, letters] of Object.entries(DISTINCTIVE_LETTERS)) {
    const count = lower.match(letters)?.length ?? 0;
    scores.set(language, (scores.get(language) ?? 0) + count * 2);
  }

  const ranked = [...scores].sort((a, b) => b[1] - a[1]);
  const [best, second] = ranked;
  if (best === undefined || best[1] < MIN_EVIDENCE) {
    return { code: null, confident: false };
  }
  const share = best[1] / (best[1] + (second?.[1] ?? 0));
  return { code: best[0], confident: share >= MIN_SHARE };
}

const LANGUAGE_NAMES: Record<string, string> = {
  pl: 'Polish',
  en: 'English',
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  it: 'Italian',
  pt: 'Portuguese',
  nl: 'Dutch',
  cs: 'Czech',
  sk: 'Slovak',
  tr: 'Turkish',
  uk: 'Ukrainian',
  ru: 'Russian',
};

export function languageName(code: string): string {
  return LANGUAGE_NAMES[code] ?? code;
}
