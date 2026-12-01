import { err, ok, type Result } from 'neverthrow';

export const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024;

const PDF_MAGIC_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;

export type PdfValidationErrorReason = 'too_large' | 'invalid_pdf';

export interface PdfValidationError {
  reason: PdfValidationErrorReason;
  message: string;
}

export async function validatePdf(
  file: File,
  label = 'The file'
): Promise<Result<void, PdfValidationError>> {
  if (file.size > MAX_PDF_SIZE_BYTES) {
    return err({
      reason: 'too_large',
      message: `${label} must be a PDF of at most 10 MB`,
    });
  }

  const header = new Uint8Array(
    await file.slice(0, PDF_MAGIC_BYTES.length).arrayBuffer()
  );

  const hasPdfMagicBytes =
    header.length === PDF_MAGIC_BYTES.length &&
    PDF_MAGIC_BYTES.every((byte, index) => header[index] === byte);

  if (!hasPdfMagicBytes) {
    return err({
      reason: 'invalid_pdf',
      message: `${label} must be a valid PDF of at most 10 MB`,
    });
  }

  return ok(undefined);
}
