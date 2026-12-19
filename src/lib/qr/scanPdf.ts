export type QrCodeResult = {
  page: number;
  content: string;
};

export async function scanPdfForQrCodes(
  url: string,
  signal: AbortSignal,
  onProgress: (page: number, total: number) => void
): Promise<QrCodeResult[]> {
  const response = await fetch(url, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Unable to access the document.');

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
    if (!context) throw new Error('Unable to process the document.');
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
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    await loadingTask.destroy();
  }
}
