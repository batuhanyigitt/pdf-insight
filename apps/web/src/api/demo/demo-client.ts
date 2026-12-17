import {
  analysisResultSchema,
  apiErrorCodeSchema,
  type AnalysisResult,
  type AnalyzeRequest,
} from '@pdf-insight/shared';

import { AnalysisError } from '../errors';
import { DEMO_RESULT } from './demo-result';

const DEMO_DELAY_MS = 2400;

/**
 * Demo-mode stand-in for the API. Add `?demoError=RATE_LIMITED` (or any API error code)
 * to the URL to preview error states.
 */
export async function analyzeWithDemo(
  request: AnalyzeRequest,
  signal?: AbortSignal,
): Promise<AnalysisResult> {
  await wait(DEMO_DELAY_MS, signal);

  const requestedError = apiErrorCodeSchema.safeParse(
    new URLSearchParams(window.location.search).get('demoError'),
  );
  if (requestedError.success) {
    throw new AnalysisError(requestedError.data, { retryable: true });
  }

  return analysisResultSchema.parse({
    ...DEMO_RESULT,
    document: { ...DEMO_RESULT.document, fileName: request.fileName, pages: request.pageCount },
    meta: {
      ...DEMO_RESULT.meta,
      generatedAt: new Date().toISOString(),
      pagesWithoutText: request.pages
        .filter((page) => page.text.trim().length === 0)
        .map((page) => page.pageNumber),
      ocrPages: request.ocrPages ?? [],
    },
  });
}

function wait(milliseconds: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new AnalysisError('ABORTED', { retryable: true }));
      return;
    }
    const timer = window.setTimeout(resolve, milliseconds);
    signal?.addEventListener('abort', () => {
      window.clearTimeout(timer);
      reject(new AnalysisError('ABORTED', { retryable: true }));
    });
  });
}
