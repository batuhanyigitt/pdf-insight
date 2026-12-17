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

  // An invoice attached to a contract can mislead the classifier. Require independent
  // confirmation from both the title and an opening heading before overriding the type.
  const title = extraction.title?.trim().toLowerCase();
  const contractHeading =
    extraction.type === 'faktura' &&
    title !== undefined &&
    /^(umowa|contract|agreement)\s/u.test(title) &&
    context.sourceText
      .slice(0, 500)
      .split('\n')
      .some((line) => line.trim().toLowerCase() === title);

  return analysisResultSchema.parse({
    document: {
      fileName: context.fileName,
      pages: context.pageCount,
      language,
      type: contractHeading ? 'umowa' : extraction.type,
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
