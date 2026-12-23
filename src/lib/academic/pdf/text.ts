import type { PdfTextPage } from './types';

type PdfJs = typeof import('pdfjs-dist');

export async function extractPdfText(
  data: Uint8Array,
  pdfjs: PdfJs,
  signal?: AbortSignal
): Promise<PdfTextPage[]> {
  signal?.throwIfAborted();

  const task = pdfjs.getDocument({
    data,
    stopAtErrors: true,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });

  const pages: PdfTextPage[] = [];

  try {
    const pdf = await task.promise;

    for (let n = 1; n <= pdf.numPages; n++) {
      signal?.throwIfAborted();

      const page = await pdf.getPage(n);

      try {
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();

        signal?.throwIfAborted();

        const items = content.items.flatMap((item) => {
          if (!('str' in item) || !item.str.trim()) {
            return [];
          }

          return [
            {
              text: item.str.trim(),
              x: item.transform[4],
              y: item.transform[5],
              width: item.width,
              height: item.height,
            },
          ];
        });

        pages.push({
          page: n,
          width: viewport.width,
          height: viewport.height,
          items,
        });
      } finally {
        page.cleanup();
      }
    }

    return pages;
  } finally {
    await task.destroy();
  }
}
