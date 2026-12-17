import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

/*
 * PDF.js runs its parser in a Web Worker. The worker file and the font/CMap assets are
 * served from this app's own origin and resolved against the Vite base path, which is
 * what makes them work under /<repo>/ on GitHub Pages.
 */
GlobalWorkerOptions.workerSrc = workerUrl;

const assetBase = `${import.meta.env.BASE_URL}pdfjs/`;

export function openPdfDocument(data: Uint8Array): Promise<PDFDocumentProxy> {
  return getDocument({
    data,
    cMapUrl: `${assetBase}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${assetBase}standard_fonts/`,
    wasmUrl: `${assetBase}wasm/`,
    iccUrl: `${assetBase}iccs/`,
    // A PDF is untrusted input: no XFA forms. (PDF.js 6 no longer evaluates font code,
    // and document scripting is never enabled by this app.)
    enableXfa: false,
  }).promise;
}
