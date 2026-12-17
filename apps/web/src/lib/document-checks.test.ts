import { LIMITS } from '@pdf-insight/shared';
import { describe, expect, it } from 'vitest';

import { checkExtractedDocument } from './document-checks';
import type { ExtractedDocument } from './workflow';

function documentWith(texts: string[]): ExtractedDocument {
  const pages = texts.map((text, index) => ({ pageNumber: index + 1, text }));
  return {
    pageCount: pages.length,
    pages,
    pagesWithoutText: pages.filter((page) => page.text.length === 0).map((page) => page.pageNumber),
    ocrPages: [],
    characterCount: texts.reduce((sum, text) => sum + text.length, 0),
  };
}

describe('checkExtractedDocument', () => {
  it('accepts a document with enough text, even if some pages are scans', () => {
    expect(checkExtractedDocument(documentWith(['a'.repeat(LIMITS.minTextChars), '']))).toBeNull();
  });

  it('reports a PDF without any text layer', () => {
    expect(checkExtractedDocument(documentWith(['', '']))).toBe('PDF_NO_TEXT');
  });

  it('reports too little text', () => {
    expect(checkExtractedDocument(documentWith(['Krótko']))).toBe('TEXT_TOO_SHORT');
  });

  it('reports too much text', () => {
    expect(checkExtractedDocument(documentWith(['a'.repeat(LIMITS.maxTextChars + 1)]))).toBe(
      'TEXT_TOO_LONG',
    );
  });
});
