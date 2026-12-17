/**
 * Version of the public JSON contract returned by the API (see `analysisResultSchema`).
 * Bump the major version whenever a field is removed or changes meaning.
 */
export const SCHEMA_VERSION = '1.1.0';

/** Allowed values of `document.type` (brief, section 04). */
export const DOCUMENT_TYPES = ['faktura', 'umowa', 'oferta', 'raport', 'inne'] as const;

export const PDF_MIME_TYPE = 'application/pdf';

export const LIMITS = {
  /** F-01: largest PDF the app accepts. */
  maxFileSizeBytes: 10 * 1024 * 1024,
  /** Sanity cap on the page count sent to the API. */
  maxPages: 1000,
  /** Largest amount of extracted text (all pages together) accepted in one request. */
  maxTextChars: 300_000,
  /** Below this there is not enough text to summarise without guessing. */
  minTextChars: 200,
  /** Hard cap on the request body the Worker reads (UTF-8 text plus JSON overhead). */
  maxRequestBytes: 2 * 1024 * 1024,
  /** F-03: summary length in sentences. */
  summarySentences: { min: 3, max: 5 },
  /** Brief, section 04: number of key points. */
  keyPoints: { min: 3, max: 7 },
  /** Upper bound for entities, amounts and dates lists. */
  maxListItems: 50,
  maxKeywords: 20,
} as const;

/** Maximum lengths of free-text fields, so a misbehaving model cannot flood the UI. */
export const TEXT_LIMITS = {
  fileName: 255,
  title: 300,
  summary: 2000,
  keyPoint: 400,
  entity: 200,
  context: 300,
  keyword: 80,
  model: 100,
} as const;
