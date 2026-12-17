import { LIMITS, PDF_MIME_TYPE } from '@pdf-insight/shared';

import type { DocumentErrorCode } from './errors';

/** Every PDF starts with this signature within the first kilobyte. */
const PDF_SIGNATURE = '%PDF-';
const SIGNATURE_WINDOW_BYTES = 1024;

/**
 * F-01: accepts only PDF files up to 10 MB. The extension and MIME type can lie,
 * so the file signature is checked as well.
 */
export async function validatePdfFile(file: File): Promise<DocumentErrorCode | null> {
  if (file.size === 0) {
    return 'FILE_EMPTY';
  }
  const looksLikePdf = file.type === PDF_MIME_TYPE || file.name.toLowerCase().endsWith('.pdf');
  if (!looksLikePdf) {
    return 'FILE_NOT_PDF';
  }
  if (file.size > LIMITS.maxFileSizeBytes) {
    return 'FILE_TOO_LARGE';
  }
  const head = await file.slice(0, SIGNATURE_WINDOW_BYTES).arrayBuffer();
  const text = new TextDecoder('latin1').decode(head);
  return text.includes(PDF_SIGNATURE) ? null : 'FILE_NOT_PDF';
}
