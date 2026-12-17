import type { PDFDocumentProxy } from 'pdfjs-dist';

import { normalizeLines } from './text-layout';

/**
 * F-10: text recognition for pages without a text layer (scans), entirely in the browser.
 * Tesseract and the Polish language data are served from the app's own origin and loaded
 * only when a scanned page is found.
 */
const OCR_BASE = `${import.meta.env.BASE_URL}ocr/`;

/** At most this many scanned pages are recognised, to keep the analysis responsive. */
export const MAX_OCR_PAGES = 8;
/** Render scale for recognition: 3 × 72 dpi ≈ 216 dpi. */
const RENDER_SCALE = 3;
/** Below this mean confidence (0–100) the recognised text is treated as noise. */
const MIN_CONFIDENCE = 40;

export async function recognizePages(
  pdf: PDFDocumentProxy,
  pageNumbers: readonly number[],
  onProgress: (current: number, total: number) => void,
): Promise<Map<number, string>> {
  const { createWorker, OEM } = await import('tesseract.js');
  const worker = await createWorker('pol', OEM.LSTM_ONLY, {
    workerPath: `${OCR_BASE}worker.min.js`,
    corePath: `${OCR_BASE}core`,
    langPath: `${OCR_BASE}lang`,
    gzip: true,
  });

  const texts = new Map<number, string>();
  try {
    for (const [index, pageNumber] of pageNumbers.entries()) {
      onProgress(index, pageNumbers.length);
      const canvas = await renderPage(pdf, pageNumber);
      const { data } = await worker.recognize(canvas);
      const text = cleanOcrText(data.text);
      if (data.confidence >= MIN_CONFIDENCE && text.length > 0) {
        texts.set(pageNumber, text);
      }
      canvas.width = 0;
      canvas.height = 0;
    }
    onProgress(pageNumbers.length, pageNumbers.length);
  } finally {
    await worker.terminate();
  }
  return texts;
}

/**
 * Tidies recognised text: the layout normalisation used for text layers, plus a fix for the
 * section sign. Tesseract reads "§ 5" as "$ 5", which would turn paragraph numbers into dollar
 * amounts. A dollar sign followed by a space and a bare whole number is treated as "§"; real
 * dollar amounts are written "$5", "$ 1,200.00" or "5 USD" and are left as they are.
 */
export function cleanOcrText(text: string): string {
  return normalizeLines(text.split('\n')).replace(/\$ (?=\d{1,3}\b(?![.,]\d))/g, '§ ');
}

async function renderPage(pdf: PDFDocumentProxy, pageNumber: number): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: RENDER_SCALE });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  await page.render({ canvas, viewport }).promise;
  page.cleanup();
  return canvas;
}
