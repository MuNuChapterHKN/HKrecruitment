import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from 'neverthrow';
import { GET } from './route';
import { auth } from '@/lib/server/auth';
import { abilityForUserInSession } from '@/lib/abilities/server';
import { getApplicantById } from '@/lib/services/applicants';
import { readFile } from '@/lib/google/drive/files';

vi.mock('@/lib/server/auth', () => ({
  auth: { api: { getSession: vi.fn() } },
}));

vi.mock('@/lib/abilities/server', () => ({
  abilityForUserInSession: vi.fn(),
}));

vi.mock('@/lib/services/applicants', () => ({
  getApplicantById: vi.fn(),
}));

vi.mock('@/lib/google/drive/files', () => ({
  readFile: vi.fn(),
}));

describe('GET /api/applicants/[id]/documents/[kind]', () => {
  const pdf = Buffer.from('%PDF-1.7\nprivate document');
  const applicant = {
    id: 'candidate-1',
    recruitingSessionId: 'session-1',
    cvFileId: 'private-cv-id',
    spFileId: 'private-sp-id',
  } as Awaited<ReturnType<typeof getApplicantById>>;
  const context = (kind = 'cv') => ({
    params: Promise.resolve({ id: 'candidate-1', kind }),
  });
  const request = (kind = 'cv', range?: string) =>
    new Request(
      `http://localhost:3000/recruitment/api/applicants/candidate-1/documents/${kind}`,
      { headers: range ? { Range: range } : undefined }
    );

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.api.getSession).mockResolvedValue({
      user: { id: 'reviewer-1' },
    } as Awaited<ReturnType<typeof auth.api.getSession>>);
    vi.mocked(getApplicantById).mockResolvedValue(applicant);
    vi.mocked(abilityForUserInSession).mockResolvedValue({
      can: () => true,
    } as unknown as Awaited<ReturnType<typeof abilityForUserInSession>>);
    vi.mocked(readFile).mockResolvedValue(ok(pdf));
  });

  it('rejects anonymous access before looking up the applicant', async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null);

    const response = await GET(request(), context());

    expect(response.status).toBe(401);
    expect(getApplicantById).not.toHaveBeenCalled();
    expect(readFile).not.toHaveBeenCalled();
  });

  it('rejects document types outside the CV and Study Path allowlist', async () => {
    const response = await GET(request('other'), context('other'));

    expect(response.status).toBe(404);
    expect(getApplicantById).not.toHaveBeenCalled();
    expect(readFile).not.toHaveBeenCalled();
  });

  it('rejects access without permission in the applicant session', async () => {
    vi.mocked(abilityForUserInSession).mockResolvedValue({
      can: () => false,
    } as unknown as Awaited<ReturnType<typeof abilityForUserInSession>>);

    const response = await GET(request(), context());

    expect(response.status).toBe(403);
    expect(abilityForUserInSession).toHaveBeenCalledWith(
      'reviewer-1',
      'session-1'
    );
    expect(readFile).not.toHaveBeenCalled();
  });

  it('serves only the requested applicant PDF with private inline headers', async () => {
    const response = await GET(request('sp'), context('sp'));

    expect(response.status).toBe(200);
    expect(readFile).toHaveBeenCalledWith('private-sp-id');
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('content-disposition')).toContain('inline');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(Buffer.from(await response.arrayBuffer())).toEqual(pdf);
  });

  it('supports byte ranges requested by the browser PDF viewer', async () => {
    const response = await GET(request('cv', 'bytes=0-4'), context());

    expect(response.status).toBe(206);
    expect(response.headers.get('content-range')).toBe(
      `bytes 0-4/${pdf.length}`
    );
    expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('%PDF-');
  });

  it('rejects an invalid range', async () => {
    const response = await GET(request('cv', 'bytes=999-'), context());

    expect(response.status).toBe(416);
    expect(response.headers.get('content-range')).toBe(`bytes */${pdf.length}`);
  });

  it('does not render a file that is not a PDF', async () => {
    vi.mocked(readFile).mockResolvedValue(
      ok(Buffer.from('<html>unsafe</html>'))
    );

    const response = await GET(request(), context());

    expect(response.status).toBe(422);
  });
});
