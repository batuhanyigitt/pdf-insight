import { LIMITS } from '@pdf-insight/shared';

import type { AppErrorCode } from './errors';
import type { ExtractedDocument } from './workflow';

/**
 * Checks run before calling the API: they give an immediate, specific message and save
 * a request that the API would reject anyway.
 */
export function checkExtractedDocument(document: ExtractedDocument): AppErrorCode | null {
  if (document.pagesWithoutText.length === document.pageCount) {
    return 'PDF_NO_TEXT';
  }
  if (document.characterCount < LIMITS.minTextChars) {
    return 'TEXT_TOO_SHORT';
  }
  if (document.characterCount > LIMITS.maxTextChars) {
    return 'TEXT_TOO_LONG';
  }
  return null;
}
