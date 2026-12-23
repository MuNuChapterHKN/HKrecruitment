export type QrCodeResult = {
  page: number;
  content: string;
};

export type QrScanErrorCode =
  | 'document_access_failed'
  | 'document_processing_failed';

export class QrScanError extends Error {
  constructor(readonly code: QrScanErrorCode) {
    super(code);
    this.name = 'QrScanError';
  }
}

export async function scanPdfForQrCodes(
  url: string,
  signal: AbortSignal,
  onProgress: (page: number, total: number) => void
): Promise<QrCodeResult[]> {
  let response: Response;
  try {
    response = await fetch(url, { signal, cache: 'no-store' });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new QrScanError('document_access_failed');
  }
  if (!response.ok) throw new QrScanError('document_access_failed');

  const [pdfjs, { default: jsQR }] = await Promise.all([
    import('pdfjs-dist'),
    import('jsqr'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(await response.arrayBuffer()),
  });
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const results: QrCodeResult[] = [];

  try {
    if (!context) throw new QrScanError('document_processing_failed');
    const pdf = await loadingTask.promise;

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      onProgress(pageNumber, pdf.numPages);

      const page = await pdf.getPage(pageNumber);
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(
        2,
        2400 / Math.max(baseViewport.width, baseViewport.height)
      );
      const viewport = page.getViewport({ scale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      await page.render({ canvas, canvasContext: context, viewport }).promise;
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(image.data, image.width, image.height, {
        inversionAttempts: 'attemptBoth',
      });

      if (code && !results.some((result) => result.content === code.data)) {
        results.push({ page: pageNumber, content: code.data });
      }

      page.cleanup();
    }

    return results;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      throw error;
    if (error instanceof QrScanError) throw error;
    throw new QrScanError('document_processing_failed');
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    await loadingTask.destroy();
  }
}
