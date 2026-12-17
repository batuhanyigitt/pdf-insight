import { analysisResultSchema, SCHEMA_VERSION, type AnalysisResult } from '@pdf-insight/shared';

import type { Extraction } from './extraction-schema';
import {
  collectAmountCandidates,
  collectDateMentions,
  DATE_GROUNDING_LANGUAGES,
  isAmountGrounded,
  isDateGrounded,
} from './grounding';
import type { LanguageGuess } from './language';

export interface AssemblyContext {
  readonly fileName: string;
  readonly pageCount: number;
  /** Text the model saw (after redaction), used for grounding checks. */
  readonly sourceText: string;
  readonly languageGuess: LanguageGuess;
  readonly unreadablePages: readonly number[];
  readonly ocrPages: readonly number[];
  readonly flaggedPages: readonly number[];
  readonly model: string;
  readonly chunks: number;
  readonly generatedAt: Date;
}

/**
 * Builds the public result from the model's extraction. Values that do not come from the
 * model (file name, page count, pages without text, OCR pages) are taken from the request;
 * amounts and dates are kept only when they occur in the document text.
 */
export function assembleResult(extraction: Extraction, context: AssemblyContext): AnalysisResult {
  const language = context.languageGuess.confident
    ? context.languageGuess.code
    : (extraction.language ?? context.languageGuess.code);

  const amountCandidates = collectAmountCandidates(context.sourceText);
  const amounts = dedupeBy(
    extraction.amounts.filter((amount) => isAmountGrounded(amount.value, amountCandidates)),
    (amount) => `${String(amount.value)}|${amount.currency ?? ''}|${amount.context.toLowerCase()}`,
  );

  const mentions = collectDateMentions(context.sourceText);
  const checkDates = language !== null && DATE_GROUNDING_LANGUAGES.has(language);
  const dates = dedupeBy(
    extraction.dates.filter((entry) => !checkDates || isDateGrounded(entry.date, mentions)),
    (entry) => `${entry.date}|${entry.context.toLowerCase()}`,
  );
  const documentDate =
    extraction.date !== null && checkDates && !isDateGrounded(extraction.date, mentions)
      ? null
      : extraction.date;

  const type = confirmedHeadingType(extraction.title, context.sourceText) ?? extraction.type;

  return analysisResultSchema.parse({
    document: {
      fileName: context.fileName,
      pages: context.pageCount,
      language,
      type,
      title: extraction.title,
      date: documentDate,
    },
    summary: extraction.summarySentences.join(' '),
    keyPoints: extraction.keyPoints,
    entities: {
      organizations: extraction.organizations,
      people: extraction.people,
    },
    amounts,
    dates,
    keywords: extraction.keywords,
    meta: {
      schemaVersion: SCHEMA_VERSION,
      generatedAt: context.generatedAt.toISOString(),
      model: context.model,
      pagesWithoutText: [...context.unreadablePages],
      truncated: false,
      ocrPages: [...context.ocrPages],
      promptInjection: {
        detected: context.flaggedPages.length > 0 || extraction.instructionsDetected,
        pages: [...context.flaggedPages],
      },
      chunks: context.chunks,
    },
  });
}

function dedupeBy<T>(items: readonly T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const value = key(item);
    if (seen.has(value)) {
      return false;
    }
    seen.add(value);
    return true;
  });
}

// Accept a classification hint only when the extracted title matches an opening line.
// Check report titles before invoices so "Invoice status report" stays a report.
function confirmedHeadingType(title: string | null, source: string): Extraction['type'] | null {
  const heading = title?.trim().toLowerCase();
  if (
    !heading ||
    !source
      .slice(0, 500)
      .split('\n')
      .some((line) => line.trim().toLowerCase() === heading)
  ) {
    return null;
  }
  if (/\breport(?:\s+\d{4})?$|^raport\b/u.test(heading)) return 'raport';
  if (/^(?:umowa|contract|agreement)\b|\b(?:agreement|contract)$/u.test(heading)) return 'umowa';
  if (
    /^(?:tax invoice|invoice|faktura)(?:\s+vat)?(?:\s*(?:no\.?|nr|#|:)?\s*\d[\w./-]*)?$/u.test(
      heading,
    )
  )
    return 'faktura';
  if (/^oferta(?:\s+handlowa)?(?:\s+nr\s+\S+)?$/u.test(heading)) return 'oferta';
  return null;
}
