import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auth } from '@/lib/server/auth';
import { requirePageAccess } from '@/lib/helpers/pageAuthorization';
import { getApplicantById } from '@/lib/services/applicants';
import { getApplicantEmailContent } from '@/lib/services/emails';
import { getApplicantEmailContentAction } from './emails';
import type { Applicant } from '@/db/types';

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock('@/lib/server/auth', () => ({
  auth: {
    api: {
      getSession: vi.fn(),
    },
  },
}));

vi.mock('@/lib/helpers/pageAuthorization', () => ({
  requirePageAccess: vi.fn(),
}));

vi.mock('@/lib/services/applicants', () => ({
  getApplicantById: vi.fn(),
}));

vi.mock('@/lib/services/emails', () => ({
  getApplicantEmailContent: vi.fn(),
}));

describe('email content action', () => {
  const rid = 'session-1';
  const applicantId = 'applicant-1';
  const emailId = 'email-1';
  const userId = 'user-1';

  const session = {
    user: { id: userId },
  } as unknown as Awaited<ReturnType<typeof auth.api.getSession>>;

  const applicant = {
    id: applicantId,
    recruitingSessionId: rid,
  } as Applicant;

  beforeEach(() => {
    vi.resetAllMocks();

    vi.mocked(auth.api.getSession).mockResolvedValue(session);
    vi.mocked(requirePageAccess).mockResolvedValue(undefined);
    vi.mocked(getApplicantById).mockResolvedValue(applicant);

    vi.mocked(getApplicantEmailContent).mockResolvedValue({
      html: '<p>Test email</p>',
    });
  });

  it('rejects unauthenticated requests', async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null);

    expect(
      await getApplicantEmailContentAction(rid, applicantId, emailId)
    ).toEqual({ success: false });

    expect(requirePageAccess).not.toHaveBeenCalled();
    expect(getApplicantById).not.toHaveBeenCalled();
    expect(getApplicantEmailContent).not.toHaveBeenCalled();
  });

  it('rejects requests without page access', async () => {
    vi.mocked(requirePageAccess).mockRejectedValue(new Error('Forbidden'));

    await expect(
      getApplicantEmailContentAction(rid, applicantId, emailId)
    ).rejects.toThrow('Forbidden');

    expect(getApplicantById).not.toHaveBeenCalled();
    expect(getApplicantEmailContent).not.toHaveBeenCalled();
  });

  it('rejects requests for missing applicants', async () => {
    vi.mocked(getApplicantById).mockResolvedValue(null);

    expect(
      await getApplicantEmailContentAction(rid, applicantId, emailId)
    ).toEqual({ success: false });

    expect(getApplicantEmailContent).not.toHaveBeenCalled();
  });

  it('rejects applicants from another recruitment session', async () => {
    vi.mocked(getApplicantById).mockResolvedValue({
      ...applicant,
      recruitingSessionId: 'session-2',
    });

    expect(
      await getApplicantEmailContentAction(rid, applicantId, emailId)
    ).toEqual({ success: false });

    expect(getApplicantEmailContent).not.toHaveBeenCalled();
  });

  it('rejects emails not found within the requested applicant', async () => {
    vi.mocked(getApplicantEmailContent).mockResolvedValue(null);

    expect(
      await getApplicantEmailContentAction(rid, applicantId, emailId)
    ).toEqual({ success: false });

    expect(getApplicantEmailContent).toHaveBeenCalledWith(applicantId, emailId);
  });

  it('rejects empty email content', async () => {
    vi.mocked(getApplicantEmailContent).mockResolvedValue({
      html: '   ',
    });

    expect(
      await getApplicantEmailContentAction(rid, applicantId, emailId)
    ).toEqual({ success: false });
  });

  it('returns content for an authorized request', async () => {
    expect(
      await getApplicantEmailContentAction(rid, applicantId, emailId)
    ).toEqual({
      success: true,
      html: '<p>Test email</p>',
    });

    expect(requirePageAccess).toHaveBeenCalledWith(
      userId,
      rid,
      'CandidateDetailsPage'
    );

    expect(getApplicantById).toHaveBeenCalledWith(applicantId);

    expect(getApplicantEmailContent).toHaveBeenCalledWith(applicantId, emailId);
  });
});
