import { describe, expect, it } from 'vitest';
import { MAX_PDF_SIZE_BYTES, validatePdf } from './pdf';

const messages = {
  tooLarge: 'The CV must be a PDF of at most 10 MB',
  invalidPdf: 'The CV must be a valid PDF of at most 10 MB',
};

describe('validatePdf', () => {
  it('accepts a valid PDF file within the size limit', async () => {
    const file = new File(['%PDF-1.7\n1 0 obj\n<<>>\nendobj'], 'cv.pdf', {
      type: 'application/pdf',
    });

    const result = await validatePdf(file, messages);

    expect(result.isOk()).toBe(true);
  });

  it('accepts a valid PDF of exactly 10 MB', async () => {
    const data = new Uint8Array(MAX_PDF_SIZE_BYTES);
    data.set([0x25, 0x50, 0x44, 0x46, 0x2d], 0);
    const file = new File([data], 'exact.pdf', { type: 'application/pdf' });

    const result = await validatePdf(file, messages);

    expect(result.isOk()).toBe(true);
  });

  it('rejects a PDF larger than 10 MB', async () => {
    const data = new Uint8Array(MAX_PDF_SIZE_BYTES + 1);
    data.set([0x25, 0x50, 0x44, 0x46, 0x2d], 0);
    const file = new File([data], 'large.pdf', { type: 'application/pdf' });

    const result = await validatePdf(file, messages);

    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error).toEqual({
        reason: 'too_large',
        message: 'The CV must be a PDF of at most 10 MB',
      });
    }
  });

  it('rejects a text file renamed to .pdf even with application/pdf MIME type', async () => {
    const file = new File(['Hello, I am not a PDF'], 'notes.pdf', {
      type: 'application/pdf',
    });

    const result = await validatePdf(file, {
      ...messages,
      invalidPdf: 'The study plan must be a valid PDF of at most 10 MB',
    });

    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error).toEqual({
        reason: 'invalid_pdf',
        message: 'The study plan must be a valid PDF of at most 10 MB',
      });
    }
  });

  it('rejects an empty file or a truncated %PDF header without hyphen', async () => {
    const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' });
    const truncatedHeaderFile = new File(
      [new Uint8Array([0x25, 0x50, 0x44, 0x46])],
      'truncated.pdf',
      { type: 'application/pdf' }
    );

    const emptyResult = await validatePdf(emptyFile, messages);
    const truncatedResult = await validatePdf(truncatedHeaderFile, messages);

    expect(emptyResult.isErr()).toBe(true);
    expect(truncatedResult.isErr()).toBe(true);
  });
});
