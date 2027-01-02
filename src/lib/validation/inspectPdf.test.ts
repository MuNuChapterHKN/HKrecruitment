import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDocument } from 'pdfjs-dist';
import { inspectPdf } from './inspectPdf';

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {
    workerSrc: '',
  },
  getDocument: vi.fn(),
}));

function createFile() {
  return new File(['%PDF-1.7'], 'test.pdf', {
    type: 'application/pdf',
  });
}

function createLoadingTask() {
  const { promise, resolve, reject } = Promise.withResolvers<{
    numPages: number;
  }>();

  const task = {
    promise,
    onPassword: undefined as (() => void) | undefined,
    destroy: vi.fn(async () => {
      reject(new Error('Loading task destroyed'));
    }),
  };

  vi.mocked(getDocument).mockReturnValue(
    task as unknown as ReturnType<typeof getDocument>
  );

  return { task, resolve, reject };
}

describe('inspectPdf', () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.useRealTimers();
  });

  it('returns the page count of a readable PDF', async () => {
    const { task, resolve } = createLoadingTask();
    resolve({ numPages: 3 });

    const result = await inspectPdf(createFile(), new AbortController().signal);

    expect(result).toEqual({ status: 'readable', pageCount: 3 });
    expect(task.destroy).toHaveBeenCalledTimes(1);
  });

  it('reports a document with no pages as unreadable', async () => {
    const { task, resolve } = createLoadingTask();
    resolve({ numPages: 0 });

    const result = await inspectPdf(createFile(), new AbortController().signal);

    expect(result).toEqual({ status: 'unreadable' });
    expect(task.destroy).toHaveBeenCalledTimes(1);
  });

  it('reports a PDF parsing failure as unreadable', async () => {
    const { task, reject } = createLoadingTask();

    const result = inspectPdf(createFile(), new AbortController().signal);

    await vi.waitFor(() => {
      expect(task.onPassword).toBeTypeOf('function');
    });

    reject(new Error('Invalid PDF structure'));

    await expect(result).resolves.toEqual({ status: 'unreadable' });
    expect(task.destroy).toHaveBeenCalledTimes(1);
  });

  it('detects a password-protected PDF', async () => {
    const { task } = createLoadingTask();

    const result = inspectPdf(createFile(), new AbortController().signal);

    await vi.waitFor(() => {
      expect(task.onPassword).toBeTypeOf('function');
    });

    task.onPassword?.();

    await expect(result).resolves.toEqual({
      status: 'password_protected',
    });

    expect(task.destroy).toHaveBeenCalledTimes(1);
  });

  it('rejects an inspection that was already aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      inspectPdf(createFile(), controller.signal)
    ).rejects.toMatchObject({ name: 'AbortError' });

    expect(getDocument).not.toHaveBeenCalled();
  });

  it('cancels an inspection in progress', async () => {
    const { task } = createLoadingTask();
    const controller = new AbortController();

    const result = inspectPdf(createFile(), controller.signal);
    const assertion = expect(result).rejects.toMatchObject({
      name: 'AbortError',
    });

    await vi.waitFor(() => {
      expect(task.onPassword).toBeTypeOf('function');
    });

    controller.abort();

    await assertion;
    expect(task.destroy).toHaveBeenCalledTimes(1);
  });

  it('reports an inspection timeout as unavailable', async () => {
    vi.useFakeTimers();

    const { task } = createLoadingTask();

    const result = inspectPdf(createFile(), new AbortController().signal);

    await vi.waitFor(() => {
      expect(task.onPassword).toBeTypeOf('function');
    });

    await vi.advanceTimersByTimeAsync(10000);

    await expect(result).resolves.toEqual({
      status: 'unavailable',
    });

    expect(task.destroy).toHaveBeenCalledTimes(1);
  });

  it('preserves the result if task cleanup fails', async () => {
    const { task, resolve } = createLoadingTask();

    task.destroy.mockRejectedValueOnce(new Error('Cleanup failed'));
    resolve({ numPages: 1 });

    const result = await inspectPdf(createFile(), new AbortController().signal);

    expect(result).toEqual({ status: 'readable', pageCount: 1 });
    expect(task.destroy).toHaveBeenCalledTimes(1);
  });
});
