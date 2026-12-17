import { LIMITS, type PageText } from '@pdf-insight/shared';
import type { PDFDocumentProxy } from 'pdfjs-dist';

import { DocumentError } from '../errors';
import type { ExtractedDocument } from '../workflow';
import { removeRunningHeaders } from './cleanup';
import { MAX_OCR_PAGES, recognizePages } from './ocr';
import { openPdfDocument } from './pdfjs';
import { layoutPageText, type PositionedText } from './text-layout';

/**
 * F-02: reads the text layer of every page in the browser. The PDF itself is never
 * uploaded; only the extracted text is sent for analysis.
 */
export async function loadPdf(file: File): Promise<PDFDocumentProxy> {
  const data = new Uint8Array(await file.arrayBuffer());
  let pdf: PDFDocumentProxy;
  try {
    pdf = await openPdfDocument(data);
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    throw new DocumentError(name === 'PasswordException' ? 'PDF_ENCRYPTED' : 'PDF_INVALID', {
      cause: error,
    });
  }
  if (pdf.numPages > LIMITS.maxPages) {
    await pdf.loadingTask.destroy();
    throw new DocumentError('PDF_TOO_MANY_PAGES');
  }
  return pdf;
}

export async function extractDocument(
  pdf: PDFDocumentProxy,
  onProgress: (current: number, total: number) => void,
): Promise<ExtractedDocument> {
  const rawPages: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const items: PositionedText[] = [];
    for (const item of content.items) {
      if ('str' in item) {
        const [, , c = 0, d = 0, x = 0, y = 0] = item.transform as number[];
        items.push({
          str: item.str,
          x,
          y,
          width: item.width,
          height: item.height > 0 ? item.height : Math.hypot(c, d),
          hasEOL: item.hasEOL,
        });
      }
    }
    rawPages.push(layoutPageText(items));
    page.cleanup();
    onProgress(pageNumber, pdf.numPages);
  }

  const texts = removeRunningHeaders(rawPages);
  return buildDocument(
    pdf.numPages,
    texts.map((text, index) => ({ pageNumber: index + 1, text })),
    [],
  );
}

/**
 * F-10: recognises the text of pages without a text layer (up to MAX_OCR_PAGES) and returns
 * the document with that text filled in. If OCR fails, the document is returned unchanged:
 * the analysis still runs and the pages are reported as unread.
 */
export async function addOcrText(
  pdf: PDFDocumentProxy,
  document: ExtractedDocument,
  onProgress: (current: number, total: number) => void,
): Promise<ExtractedDocument> {
  const targets = document.pagesWithoutText.slice(0, MAX_OCR_PAGES);
  if (targets.length === 0) {
    return document;
  }
  let recognized: Map<number, string>;
  try {
    recognized = await recognizePages(pdf, targets, onProgress);
  } catch {
    return document;
  }
  const pages = document.pages.map((page) => {
    const text = recognized.get(page.pageNumber);
    return text === undefined ? page : { pageNumber: page.pageNumber, text };
  });
  return buildDocument(document.pageCount, pages, [...recognized.keys()]);
}

function buildDocument(
  pageCount: number,
  pages: PageText[],
  ocrPages: number[],
): ExtractedDocument {
  return {
    pageCount,
    pages,
    pagesWithoutText: pages.filter((page) => page.text.length === 0).map((page) => page.pageNumber),
    ocrPages,
    characterCount: pages.reduce((sum, page) => sum + page.text.length, 0),
  };
}
