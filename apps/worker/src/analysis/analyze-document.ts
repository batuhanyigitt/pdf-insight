import type { AnalysisResult, AnalyzeRequest, PageText } from '@pdf-insight/shared';

import { generateValidated } from '../llm/generate';
import type { LlmProvider } from '../llm/types';
import { assembleResult } from './assemble';
import { describePageRange, mergeExtractions, splitIntoChunks } from './chunking';
import {
  EXTRACTION_JSON_SCHEMA,
  extractionSchema,
  SYNTHESIS_JSON_SCHEMA,
  synthesisSchema,
  type Extraction,
} from './extraction-schema';
import { redactInstructionsToAi } from './injection';
import { detectLanguage } from './language';
import { normalizeExtraction } from './normalize';
import {
  buildDocumentPrompt,
  buildSynthesisPrompt,
  createDelimiterId,
  SYSTEM_PROMPT,
} from './prompt';

const MAX_OUTPUT_TOKENS = 4096;
/** Upper bound for one model call, so a hanging provider cannot hold the request forever. */
const CALL_TIMEOUT_MS = 55_000;

export interface AnalysisDependencies {
  readonly provider: LlmProvider;
  readonly maxCharsPerCall: number;
  readonly now?: () => Date;
}

/**
 * The analysis pipeline:
 * 1. remove text addressed to an AI system (prompt injection),
 * 2. detect the document language,
 * 3. one model call, or one per part plus a synthesis for long documents (F-08),
 * 4. validation with exactly one retry per call,
 * 5. assembly with grounding checks against the document text.
 */
export async function analyzeDocument(
  request: AnalyzeRequest,
  { provider, maxCharsPerCall, now = () => new Date() }: AnalysisDependencies,
): Promise<AnalysisResult> {
  const { pages, flaggedPages } = redactInstructionsToAi(request.pages);
  const unreadablePages = pages
    .filter((page) => page.text.trim().length === 0)
    .map((page) => page.pageNumber);
  const readablePages = pages.filter((page) => page.text.trim().length > 0);
  const sourceText = readablePages.map((page) => page.text).join('\n');
  const languageGuess = detectLanguage(sourceText);
  const targetLanguage = languageGuess.code;
  const ocrPages = (request.ocrPages ?? []).filter((pageNumber) => pageNumber <= request.pageCount);

  const chunks = splitIntoChunks(readablePages, maxCharsPerCall);
  const extract = (chunkPages: readonly PageText[], part?: { index: number; total: number }) =>
    generateValidated(provider, {
      system: SYSTEM_PROMPT,
      user: buildDocumentPrompt(
        {
          fileName: request.fileName,
          pageCount: request.pageCount,
          pages: chunkPages,
          targetLanguage,
          unreadablePages,
          ocrPages,
          ...(part === undefined ? {} : { part }),
        },
        createDelimiterId(),
      ),
      schemaName: 'document_extraction',
      jsonSchema: EXTRACTION_JSON_SCHEMA,
      schema: extractionSchema,
      normalize: normalizeExtraction,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    }).then((result) => result.value);

  let extraction: Extraction;
  if (chunks.length <= 1) {
    extraction = await extract(chunks[0] ?? readablePages);
  } else {
    // Parts are analysed one after another to stay within provider rate limits.
    const parts: { extraction: Extraction; size: number; pages: string }[] = [];
    for (const [index, chunk] of chunks.entries()) {
      const partExtraction = await extract(chunk, { index: index + 1, total: chunks.length });
      parts.push({
        extraction: partExtraction,
        size: chunk.reduce((sum, page) => sum + page.text.length, 0),
        pages: describePageRange(chunk),
      });
    }
    const merged = mergeExtractions(parts);
    const synthesis = await generateValidated(provider, {
      system: SYSTEM_PROMPT,
      user: buildSynthesisPrompt(
        parts.map((part) => ({
          pages: part.pages,
          summarySentences: part.extraction.summarySentences,
          keyPoints: part.extraction.keyPoints,
        })),
        targetLanguage,
        createDelimiterId(),
      ),
      schemaName: 'document_synthesis',
      jsonSchema: SYNTHESIS_JSON_SCHEMA,
      schema: synthesisSchema,
      normalize: normalizeExtraction,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
    extraction = { ...merged, ...synthesis.value };
  }

  return assembleResult(extraction, {
    fileName: request.fileName,
    pageCount: request.pageCount,
    sourceText,
    languageGuess,
    unreadablePages,
    ocrPages,
    flaggedPages,
    model: `${provider.name}:${provider.model}`,
    chunks: Math.max(1, chunks.length),
    generatedAt: now(),
  });
}
