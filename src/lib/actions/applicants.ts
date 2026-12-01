'use server';

import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import {
  INTERVIEW_BOOKING_STAGE,
  INTERVIEW_DONE_STAGE,
  REJECTED_STAGE,
} from '@/lib/stages';
import { setApplicantArchived } from '@/lib/services/applicants';
import { switchStage, switchToLimbo } from '@/lib/services/stages';
import { getApplicantById } from '@/lib/services/applicants';
import { abilityForUserInSession } from '@/lib/abilities/server';
import type { ApplicationStage } from '@/db/types';
import { db, schema } from '@/db';
import { AREAS } from '@/db/schema';
import { eq } from 'drizzle-orm';
import type { Area } from '@/state/applicantsFiltersAtoms';

function isArea(value: string): value is Area {
  return (AREAS as readonly string[]).includes(value);
}

export async function acceptApplication(applicantId: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: 'Unauthorized' };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found' };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: 'Forbidden' };
    }

    await switchStage(applicantId, INTERVIEW_BOOKING_STAGE, false, user.id);

    revalidatePath('/dashboard/[rid]/candidates');

    return { success: true };
  } catch (error) {
    console.error('Error accepting application:', error);
    return { success: false, error: 'Failed to accept application' };
  }
}

export async function submitInterviewReport(applicantId: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: 'Unauthorized' };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found' };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: 'Forbidden' };
    }

    await switchStage(applicantId, INTERVIEW_DONE_STAGE, false, user.id);

    revalidatePath('/dashboard/[rid]/candidates');

    return { success: true };
  } catch (error) {
    console.error('Error submitting interview report:', error);
    return { success: false, error: 'Failed to submit interview report' };
  }
}

export async function moveToLimbo(applicantId: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: 'Unauthorized' };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found' };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: 'Forbidden' };
    }

    await switchToLimbo(applicantId, user.id);

    revalidatePath('/dashboard/[rid]/candidates');

    return { success: true };
  } catch (error) {
    console.error('Error moving to limbo:', error);
    return { success: false, error: 'Failed to move to limbo' };
  }
}

export async function removeFromLimbo(
  applicantId: string,
  targetStage: string,
  notes: string
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: 'Unauthorized' };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found' };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: 'Forbidden' };
    }

    await switchStage(
      applicantId,
      targetStage.toLowerCase() as ApplicationStage,
      false,
      user.id,
      notes
    );

    revalidatePath('/dashboard/[rid]/candidates');

    return { success: true };
  } catch (error) {
    console.error('Error removing from limbo:', error);
    return { success: false, error: 'Failed to remove from limbo' };
  }
}

export async function assignArea(applicantId: string, area: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: 'Unauthorized' };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found' };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: 'Forbidden' };
    }

    if (!isArea(area)) {
      return { success: false, error: 'Invalid area' };
    }

    await db
      .update(schema.applicant)
      .set({ chosenArea: area })
      .where(eq(schema.applicant.id, applicantId));

    revalidatePath(
      `/dashboard/${applicant.recruitingSessionId}/candidates`,
      'layout'
    );

    return { success: true };
  } catch (error) {
    console.error('Error assigning area:', error);
    return { success: false, error: 'Failed to assign area' };
  }
}

export async function rejectCandidate(applicantId: string, reason: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: 'Unauthorized' };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found' };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: 'Forbidden' };
    }

    const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
    if (!trimmedReason) {
      return { success: false, error: 'Rejection reason is required' };
    }

    if (applicant.stage !== INTERVIEW_DONE_STAGE) {
      return {
        success: false,
        error:
          'Candidate can only be rejected from Choosing Area or Rejection stage',
      };
    }

    await switchStage(
      applicantId,
      REJECTED_STAGE,
      false,
      user.id,
      trimmedReason
    );

    revalidatePath(`/dashboard/${applicant.recruitingSessionId}`, 'layout');

    return { success: true };
  } catch (error) {
    console.error('Error rejecting candidate:', error);
    return { success: false, error: 'Failed to reject candidate' };
  }
}

export async function undoRejection(applicantId: string, reason: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: 'Unauthorized' };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found' };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: 'Forbidden' };
    }

    const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
    if (!trimmedReason) {
      return { success: false, error: 'Reason is required' };
    }

    if (applicant.stage !== REJECTED_STAGE) {
      return {
        success: false,
        error: 'Candidate is not in the Rejected stage',
      };
    }

    await switchStage(
      applicantId,
      INTERVIEW_DONE_STAGE,
      false,
      user.id,
      trimmedReason
    );

    revalidatePath(`/dashboard/${applicant.recruitingSessionId}`, 'layout');

    return { success: true };
  } catch (error) {
    console.error('Error undoing rejection:', error);
    return { success: false, error: 'Failed to undo rejection' };
  }
}

export async function archiveApplicantAction(rid: string, applicantId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { success: false, error: 'Unauthorized' };

  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found' };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );

    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: 'Forbidden' };
    }

    await setApplicantArchived(rid, applicantId, true);
    revalidatePath(`/dashboard/${rid}/candidates`);
    return { success: true };
  } catch (error) {
    console.error('Error archiving applicant:', error);
    return { success: false, error: 'Failed to archive applicant' };
  }
}

export async function unarchiveApplicantAction(
  rid: string,
  applicantId: string
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { success: false, error: 'Unauthorized' };

  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found' };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );

    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: 'Forbidden' };
    }

    await setApplicantArchived(rid, applicantId, false);
    revalidatePath(`/dashboard/${rid}/candidates`);
    return { success: true };
  } catch (error) {
    console.error('Error unarchiving applicant:', error);
    return { success: false, error: 'Failed to unarchive applicant' };
  }
}
