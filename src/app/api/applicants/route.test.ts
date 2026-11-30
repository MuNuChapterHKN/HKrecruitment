import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from 'neverthrow';
import { POST } from './route';
import { findLatest } from '@/lib/services/recruitmentSessions';
import { createFolder, getFolderByName } from '@/lib/google/drive/folders';
import { shareFileWithGroup, uploadFile } from '@/lib/google/drive/files';
import { db } from '@/db';
import { emitStageChangedEventForStageStatus } from '@/lib/automation/stageEvents';
import { MAX_PDF_SIZE_BYTES } from '@/lib/validation/pdf';

vi.mock('@/db', async () => {
  const schema = await vi.importActual('@/db/schema');
  return {
    schema,
    db: {
      transaction: vi.fn(),
    },
  };
});

vi.mock('@/lib/services/recruitmentSessions', () => ({
  findLatest: vi.fn(),
}));

vi.mock('@/lib/google/drive/folders', () => ({
  getFolderByName: vi.fn(),
  createFolder: vi.fn(),
}));

vi.mock('@/lib/google/drive/files', () => ({
  uploadFile: vi.fn(),
  shareFileWithGroup: vi.fn(),
}));

vi.mock('@/lib/automation/stageEvents', () => ({
  emitStageChangedEventForStageStatus: vi.fn(),
}));

vi.mock('@/lib/automation/email', () => ({
  recordEmailDispatchFailure: vi.fn(),
}));

describe('POST /api/applicants', () => {
  const activeSession = {
    id: 'session-1',
    year: 2026,
    semester: 1,
    start_date: new Date('2020-01-01T00:00:00.000Z'),
    end_date: new Date('2099-12-31T23:59:59.000Z'),
    createdAt: new Date('2020-01-01T00:00:00.000Z'),
  };

  const makeValidPdf = (name: string) =>
    new File(['%PDF-1.7\nvalid pdf content'], name, {
      type: 'application/pdf',
    });

  const makeApplicationFormData = (overrides?: {
    cvFile?: File;
    spFile?: File;
  }) => {
    const form = new FormData();
    form.set('name', 'Mario');
    form.set('surname', 'Rossi');
    form.set('email', 'mario.rossi@studenti.polito.it');
    form.set('gpa', '28.5');
    form.set('degreeLevel', 'msc');
    form.set('course', 'Computer Engineering');
    form.set('courseArea', 'AI');
    form.set('italianLevel', 'native');
    form.set('cvFile', overrides?.cvFile ?? makeValidPdf('cv.pdf'));
    form.set('spFile', overrides?.spFile ?? makeValidPdf('sp.pdf'));
    return form;
  };

  const makeRequest = (body: FormData) =>
    new Request('http://localhost:3000/recruitment/api/applicants', {
      method: 'POST',
      body,
    });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(findLatest).mockResolvedValue(
      activeSession as Awaited<ReturnType<typeof findLatest>>
    );
  });

  it('rejects with 422 before Drive calls when CV is a .txt renamed to .pdf', async () => {
    const fakeCv = new File(['plain text cv'], 'cv.pdf', {
      type: 'application/pdf',
    });

    const response = await POST(
      makeRequest(makeApplicationFormData({ cvFile: fakeCv }))
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: 'The CV must be a valid PDF of at most 10 MB',
    });
    expect(getFolderByName).not.toHaveBeenCalled();
    expect(createFolder).not.toHaveBeenCalled();
    expect(uploadFile).not.toHaveBeenCalled();
  });

  it('rejects with 422 before Drive calls when study plan exceeds 10 MB', async () => {
    const largeBytes = new Uint8Array(MAX_PDF_SIZE_BYTES + 1);
    largeBytes.set([0x25, 0x50, 0x44, 0x46, 0x2d], 0);
    const largeSp = new File([largeBytes], 'studypath.pdf', {
      type: 'application/pdf',
    });

    const response = await POST(
      makeRequest(makeApplicationFormData({ spFile: largeSp }))
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: 'The study plan must be a PDF of at most 10 MB',
    });
    expect(getFolderByName).not.toHaveBeenCalled();
    expect(createFolder).not.toHaveBeenCalled();
    expect(uploadFile).not.toHaveBeenCalled();
  });

  it('accepts valid PDFs and proceeds to upload and save the applicant', async () => {
    vi.mocked(getFolderByName).mockResolvedValue(ok(null));
    vi.mocked(createFolder).mockResolvedValue(
      ok({
        id: 'folder-1',
        name: 'Rossi Mario',
        mimeType: 'application/vnd.google-apps.folder',
      })
    );
    vi.mocked(uploadFile)
      .mockResolvedValueOnce(
        ok({
          id: 'cv-id',
          name: 'curriculum.pdf',
          parents: ['folder-1'],
          mimeType: 'application/pdf',
        })
      )
      .mockResolvedValueOnce(
        ok({
          id: 'sp-id',
          name: 'studypath.pdf',
          parents: ['folder-1'],
          mimeType: 'application/pdf',
        })
      )
      .mockResolvedValueOnce(
        ok({
          id: 'info-id',
          name: 'info.txt',
          parents: ['folder-1'],
          mimeType: 'text/plain',
        })
      );
    vi.mocked(shareFileWithGroup).mockResolvedValue(ok(undefined));
    vi.mocked(db.transaction).mockResolvedValue({
      applicant: {
        id: 'app-1',
        email: 'mario.rossi@studenti.polito.it',
      },
      stageStatus: {
        id: 'status-1',
        applicantId: 'app-1',
        stage: 'a',
        processed: false,
      },
    } as never);
    vi.mocked(emitStageChangedEventForStageStatus).mockResolvedValue(undefined);

    const response = await POST(makeRequest(makeApplicationFormData()));

    expect(response.status).toBe(201);
    expect(createFolder).toHaveBeenCalledOnce();
    expect(uploadFile).toHaveBeenCalledTimes(3);
  });
});
