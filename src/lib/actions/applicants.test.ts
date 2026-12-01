import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { rejectCandidate, undoRejection } from './applicants';
import { auth } from '@/lib/server/auth';
import { AuthUserRole } from '@/lib/auth';
import { getApplicantById } from '@/lib/services/applicants';
import { findUserRoleForSession } from '@/lib/services/recruitmentSessions';
import { switchStage } from '@/lib/services/stages';
import { INTERVIEW_DONE_STAGE, REJECTED_STAGE } from '@/lib/stages';
import type { Applicant, ApplicationStage } from '@/db/types';

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/server/auth', () => ({
  auth: {
    api: {
      getSession: vi.fn(),
    },
  },
}));

vi.mock('@/lib/services/applicants', () => ({
  getApplicantById: vi.fn(),
  setApplicantArchived: vi.fn(),
}));

vi.mock('@/lib/services/recruitmentSessions', () => ({
  findUserRoleForSession: vi.fn(),
}));

vi.mock('@/lib/services/stages', () => ({
  switchStage: vi.fn(),
  switchToLimbo: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    update: vi.fn(),
  },
  schema: {},
}));

describe('candidate rejection actions', () => {
  const applicantId = 'app-1';
  const recruitingSessionId = 'session-1';
  const userId = 'user-1';

  const mockSession = {
    user: { id: userId },
  } as unknown as Awaited<ReturnType<typeof auth.api.getSession>>;

  const makeApplicant = (stage: ApplicationStage): Applicant => ({
    id: applicantId,
    recruitingSessionId,
    name: 'Mario',
    surname: 'Rossi',
    email: 'mario.rossi@studenti.polito.it',
    gpa: '28.5',
    degreeLevel: 'msc',
    course: 'Computer Engineering',
    courseArea: 'ICT',
    italianLevel: 'native',
    stage,
    cvFileId: 'cv-id',
    spFileId: 'sp-id',
    interviewId: null,
    token: null,
    chosenArea: null,
    accepted: null,
    archived: false,
    createdAt: new Date('2026-11-01T10:00:00.000Z'),
    updatedAt: new Date('2026-11-01T10:00:00.000Z'),
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('rejectCandidate', () => {
    it('fails when there is no session', async () => {
      vi.mocked(auth.api.getSession).mockResolvedValue(null);

      const result = await rejectCandidate(applicantId, 'Not a good fit');

      expect(result).toEqual({ success: false, error: 'Unauthorized' });
      expect(getApplicantById).not.toHaveBeenCalled();
      expect(switchStage).not.toHaveBeenCalled();
    });

    it('fails when the applicant does not exist', async () => {
      vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
      vi.mocked(getApplicantById).mockResolvedValue(null);

      const result = await rejectCandidate('missing-id', 'Not a good fit');

      expect(result).toEqual({ success: false, error: 'Applicant not found' });
      expect(findUserRoleForSession).not.toHaveBeenCalled();
      expect(switchStage).not.toHaveBeenCalled();
    });

    for (const [roleName, roleValue] of [
      ['guest', AuthUserRole.Guest],
      ['member', AuthUserRole.Member],
    ] as const) {
      it(`fails with Forbidden when the user is a ${roleName}`, async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
        vi.mocked(getApplicantById).mockResolvedValue(
          makeApplicant(INTERVIEW_DONE_STAGE)
        );
        vi.mocked(findUserRoleForSession).mockResolvedValue(roleValue);

        const result = await rejectCandidate(applicantId, 'Not a good fit');

        expect(result).toEqual({ success: false, error: 'Forbidden' });
        expect(findUserRoleForSession).toHaveBeenCalledWith(
          userId,
          recruitingSessionId
        );
        expect(switchStage).not.toHaveBeenCalled();
      });
    }

    it.each(['', '   ', '\n\t'])(
      'fails when the reason is empty (%j)',
      async (emptyReason) => {
        vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
        vi.mocked(getApplicantById).mockResolvedValue(
          makeApplicant(INTERVIEW_DONE_STAGE)
        );
        vi.mocked(findUserRoleForSession).mockResolvedValue(AuthUserRole.Clerk);

        const result = await rejectCandidate(applicantId, emptyReason);

        expect(result).toEqual({
          success: false,
          error: 'Rejection reason is required',
        });
        expect(switchStage).not.toHaveBeenCalled();
      }
    );

    it.each(['a', 'b', 'c', 'd', 'f', 'z', 'r', 's'] as const)(
      'fails when the candidate is in stage %s instead of stage e',
      async (wrongStage) => {
        vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
        vi.mocked(getApplicantById).mockResolvedValue(
          makeApplicant(wrongStage)
        );
        vi.mocked(findUserRoleForSession).mockResolvedValue(AuthUserRole.Clerk);

        const result = await rejectCandidate(applicantId, 'Not a good fit');

        expect(result).toEqual({
          success: false,
          error:
            'Candidate can only be rejected from Choosing Area or Rejection stage',
        });
        expect(switchStage).not.toHaveBeenCalled();
      }
    );

    for (const [roleName, roleValue] of [
      ['clerk', AuthUserRole.Clerk],
      ['admin', AuthUserRole.Admin],
    ] as const) {
      it(`moves the candidate from stage e to Rejected with the reason when user is ${roleName}`, async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
        vi.mocked(getApplicantById).mockResolvedValue(
          makeApplicant(INTERVIEW_DONE_STAGE)
        );
        vi.mocked(findUserRoleForSession).mockResolvedValue(roleValue);

        const result = await rejectCandidate(
          applicantId,
          '  Insufficient availability  '
        );

        expect(result).toEqual({ success: true });
        expect(switchStage).toHaveBeenCalledWith(
          applicantId,
          REJECTED_STAGE,
          false,
          userId,
          'Insufficient availability'
        );
        expect(revalidatePath).toHaveBeenCalledWith(
          `/dashboard/${recruitingSessionId}`,
          'layout'
        );
      });
    }
  });

  describe('undoRejection', () => {
    it('fails when there is no session', async () => {
      vi.mocked(auth.api.getSession).mockResolvedValue(null);

      const result = await undoRejection(applicantId, 'Rejected by mistake');

      expect(result).toEqual({ success: false, error: 'Unauthorized' });
      expect(getApplicantById).not.toHaveBeenCalled();
      expect(switchStage).not.toHaveBeenCalled();
    });

    it('fails when the applicant does not exist', async () => {
      vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
      vi.mocked(getApplicantById).mockResolvedValue(null);

      const result = await undoRejection('missing-id', 'Rejected by mistake');

      expect(result).toEqual({ success: false, error: 'Applicant not found' });
      expect(findUserRoleForSession).not.toHaveBeenCalled();
      expect(switchStage).not.toHaveBeenCalled();
    });

    for (const [roleName, roleValue] of [
      ['guest', AuthUserRole.Guest],
      ['member', AuthUserRole.Member],
    ] as const) {
      it(`fails with Forbidden when the user is a ${roleName}`, async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
        vi.mocked(getApplicantById).mockResolvedValue(
          makeApplicant(REJECTED_STAGE)
        );
        vi.mocked(findUserRoleForSession).mockResolvedValue(roleValue);

        const result = await undoRejection(applicantId, 'Rejected by mistake');

        expect(result).toEqual({ success: false, error: 'Forbidden' });
        expect(findUserRoleForSession).toHaveBeenCalledWith(
          userId,
          recruitingSessionId
        );
        expect(switchStage).not.toHaveBeenCalled();
      });
    }

    it.each(['', '   ', '\n\t'])(
      'fails when the reason is empty (%j)',
      async (emptyReason) => {
        vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
        vi.mocked(getApplicantById).mockResolvedValue(
          makeApplicant(REJECTED_STAGE)
        );
        vi.mocked(findUserRoleForSession).mockResolvedValue(AuthUserRole.Clerk);

        const result = await undoRejection(applicantId, emptyReason);

        expect(result).toEqual({
          success: false,
          error: 'Reason is required',
        });
        expect(switchStage).not.toHaveBeenCalled();
      }
    );

    it.each(['a', 'b', 'c', 'd', 'e', 'f', 'z', 's'] as const)(
      'fails when the candidate is in stage %s instead of Rejected',
      async (wrongStage) => {
        vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
        vi.mocked(getApplicantById).mockResolvedValue(
          makeApplicant(wrongStage)
        );
        vi.mocked(findUserRoleForSession).mockResolvedValue(AuthUserRole.Clerk);

        const result = await undoRejection(applicantId, 'Rejected by mistake');

        expect(result).toEqual({
          success: false,
          error: 'Candidate is not in the Rejected stage',
        });
        expect(switchStage).not.toHaveBeenCalled();
      }
    );

    for (const [roleName, roleValue] of [
      ['clerk', AuthUserRole.Clerk],
      ['admin', AuthUserRole.Admin],
    ] as const) {
      it(`moves the candidate from Rejected back to stage e with the reason when user is ${roleName}`, async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(mockSession);
        vi.mocked(getApplicantById).mockResolvedValue(
          makeApplicant(REJECTED_STAGE)
        );
        vi.mocked(findUserRoleForSession).mockResolvedValue(roleValue);

        const result = await undoRejection(
          applicantId,
          '  Rejected by mistake  '
        );

        expect(result).toEqual({ success: true });
        expect(switchStage).toHaveBeenCalledWith(
          applicantId,
          INTERVIEW_DONE_STAGE,
          false,
          userId,
          'Rejected by mistake'
        );
        expect(revalidatePath).toHaveBeenCalledWith(
          `/dashboard/${recruitingSessionId}`,
          'layout'
        );
      });
    }
  });
});
