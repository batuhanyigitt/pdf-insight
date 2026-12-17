import { LIMITS } from '@pdf-insight/shared';
import { describe, expect, it } from 'vitest';

import { validatePdfFile } from './file-validation';

const PDF_HEADER = '%PDF-1.7\n%âãÏÓ\n';

function pdfFile(name = 'umowa.pdf', type = 'application/pdf', body = PDF_HEADER): File {
  return new File([body], name, { type });
}

describe('validatePdfFile', () => {
  it('accepts a PDF', async () => {
    expect(await validatePdfFile(pdfFile())).toBeNull();
  });

  it('accepts a PDF without a MIME type when the extension is .pdf', async () => {
    expect(await validatePdfFile(pdfFile('SKAN.PDF', ''))).toBeNull();
  });

  it('rejects an empty file', async () => {
    expect(await validatePdfFile(new File([], 'pusty.pdf', { type: 'application/pdf' }))).toBe(
      'FILE_EMPTY',
    );
  });

  it('rejects other file types', async () => {
    const file = new File(['PK...'], 'umowa.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    expect(await validatePdfFile(file)).toBe('FILE_NOT_PDF');
  });

  it('rejects a renamed file without the PDF signature', async () => {
    expect(
      await validatePdfFile(pdfFile('zdjecie.pdf', 'application/pdf', 'JFIF image data')),
    ).toBe('FILE_NOT_PDF');
  });

  it('rejects files larger than 10 MB', async () => {
    const body = PDF_HEADER + 'x'.repeat(LIMITS.maxFileSizeBytes - new Blob([PDF_HEADER]).size + 1);
    expect(await validatePdfFile(pdfFile('duzy.pdf', 'application/pdf', body))).toBe(
      'FILE_TOO_LARGE',
    );
  });

  it('accepts a file of exactly 10 MB', async () => {
    const body = PDF_HEADER + 'x'.repeat(LIMITS.maxFileSizeBytes - new Blob([PDF_HEADER]).size);
    const file = pdfFile('graniczny.pdf', 'application/pdf', body);
    expect(file.size).toBe(LIMITS.maxFileSizeBytes);
    expect(await validatePdfFile(file)).toBeNull();
  });
});
