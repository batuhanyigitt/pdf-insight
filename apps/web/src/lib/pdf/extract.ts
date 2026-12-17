import { LIMITS, type PageText } from '@pdf-insight/shared';
import type { PDFDocumentProxy } from 'pdfjs-dist';

import { DocumentError } from '../errors';
import type { ExtractedDocument } from '../workflow';
import { removeRunningHeaders } from './cleanup';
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
  const pages: PageText[] = texts.map((text, index) => ({ pageNumber: index + 1, text }));
  return {
    pageCount: pdf.numPages,
    pages,
    pagesWithoutText: pages.filter((page) => page.text.length === 0).map((page) => page.pageNumber),
    characterCount: texts.reduce((sum, text) => sum + text.length, 0),
  };
}
