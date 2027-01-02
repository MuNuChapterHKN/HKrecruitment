export type PdfInspectionResult =
  | { status: 'readable'; pageCount: number }
  | { status: 'password_protected' }
  | { status: 'unreadable' }
  | { status: 'unavailable' };

export async function inspectPdf(
  file: File,
  signal: AbortSignal
): Promise<PdfInspectionResult> {
  const pdfjs = await import('pdfjs-dist');

  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  if (signal.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const data = new Uint8Array(await file.arrayBuffer());

  if (signal.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const loadingTask = pdfjs.getDocument({
    data,
  });

  let interrupted = false;
  let passwordProtected = false;
  let cleanup: Promise<void> | undefined;

  function destroyTask() {
    cleanup ??= loadingTask.destroy().catch(() => undefined);
    return cleanup;
  }

  const interrupt = () => {
    interrupted = true;
    void destroyTask();
  };

  signal.addEventListener('abort', interrupt, { once: true });

  const timeout = setTimeout(interrupt, 10000);

  loadingTask.onPassword = () => {
    passwordProtected = true;
    void destroyTask();
  };

  try {
    if (signal.aborted) interrupt();

    const pdf = await loadingTask.promise;

    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    if (pdf.numPages < 1) {
      return { status: 'unreadable' };
    }

    return {
      status: 'readable',
      pageCount: pdf.numPages,
    };
  } catch (error) {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    if (
      passwordProtected ||
      (error instanceof Error && error.name === 'PasswordException')
    ) {
      return { status: 'password_protected' };
    }

    if (interrupted) {
      return { status: 'unavailable' };
    }

    return { status: 'unreadable' };
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', interrupt);
    await destroyTask();
  }
}
