import { z } from 'zod';

import { DOCUMENT_TYPES, LIMITS, SCHEMA_VERSION, TEXT_LIMITS } from '../constants';
import { isSentenceCountWithin } from '../text/sentences';
import {
  currencyCodeSchema,
  isoDateSchema,
  languageCodeSchema,
  textSchema,
  uniqueTextListSchema,
} from './primitives';

/**
 * Public result contract (brief, section 04). Field names stay in English, values stay in the
 * language of the document. Missing information is `null` or `[]`, never a guess.
 * Fields may be added to this contract but never removed.
 */

export const documentTypeSchema = z.enum(DOCUMENT_TYPES);

export const documentInfoSchema = z.object({
  fileName: textSchema(TEXT_LIMITS.fileName),
  pages: z.int().min(1).max(LIMITS.maxPages),
  /** ISO 639-1; null when the language cannot be determined. */
  language: languageCodeSchema.nullable(),
  type: documentTypeSchema,
  title: textSchema(TEXT_LIMITS.title).nullable(),
  /** ISO 8601 date of the document itself; null when the document has none. */
  date: isoDateSchema.nullable(),
});

const { min: minSentences, max: maxSentences } = LIMITS.summarySentences;

export const summarySchema = textSchema(TEXT_LIMITS.summary).refine(
  (summary) => isSentenceCountWithin(summary, minSentences, maxSentences),
  { error: `Summary must have ${String(minSentences)}-${String(maxSentences)} sentences` },
);

export const keyPointsSchema = z
  .array(textSchema(TEXT_LIMITS.keyPoint))
  .min(LIMITS.keyPoints.min)
  .max(LIMITS.keyPoints.max);

export const entitiesSchema = z.object({
  organizations: uniqueTextListSchema(TEXT_LIMITS.entity, LIMITS.maxListItems),
  people: uniqueTextListSchema(TEXT_LIMITS.entity, LIMITS.maxListItems),
});

export const amountSchema = z.object({
  /** Plain number in major units: "12 500,00 zł" becomes 12500. */
  value: z.number(),
  /** ISO 4217; null when the document gives an amount without a currency. */
  currency: currencyCodeSchema.nullable(),
  /** What the amount is, in the language of the document, e.g. "wynagrodzenie netto". */
  context: textSchema(TEXT_LIMITS.context),
});

export const dateEntrySchema = z.object({
  date: isoDateSchema,
  context: textSchema(TEXT_LIMITS.context),
});

/** Added on top of the brief's fields: how and when the result was produced. */
export const analysisMetaSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  /** ISO 8601 timestamp (UTC) of the analysis. */
  generatedAt: z.iso.datetime(),
  /** Identifier of the model that produced the result. */
  model: textSchema(TEXT_LIMITS.model),
  /** Pages without a text layer (e.g. scans); their content was not analysed. */
  pagesWithoutText: z.array(z.int().min(1)).max(LIMITS.maxPages),
  /** True when the text had to be shortened to fit the analysis limits. */
  truncated: z.boolean(),
  /** Since 1.1.0: pages whose text was recognised with OCR (scans); worth checking against the original. */
  ocrPages: z.array(z.int().min(1)).max(LIMITS.maxPages),
  /**
   * Since 1.1.0: text addressed to an AI system (prompt injection) found in the document.
   * Such text is removed before the analysis and never influences the result.
   */
  promptInjection: z.object({
    detected: z.boolean(),
    pages: z.array(z.int().min(1)).max(LIMITS.maxPages),
  }),
  /** Since 1.1.0: number of parts a long document was split into for the analysis (F-08). */
  chunks: z.int().min(1),
});

export const analysisResultSchema = z.object({
  document: documentInfoSchema,
  summary: summarySchema,
  keyPoints: keyPointsSchema,
  entities: entitiesSchema,
  amounts: z.array(amountSchema).max(LIMITS.maxListItems),
  dates: z.array(dateEntrySchema).max(LIMITS.maxListItems),
  keywords: uniqueTextListSchema(TEXT_LIMITS.keyword, LIMITS.maxKeywords),
  meta: analysisMetaSchema,
});

export type DocumentType = z.infer<typeof documentTypeSchema>;
export type DocumentInfo = z.infer<typeof documentInfoSchema>;
export type Entities = z.infer<typeof entitiesSchema>;
export type Amount = z.infer<typeof amountSchema>;
export type DateEntry = z.infer<typeof dateEntrySchema>;
export type AnalysisMeta = z.infer<typeof analysisMetaSchema>;
export type AnalysisResult = z.infer<typeof analysisResultSchema>;
