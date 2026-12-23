'use server';

import { getTranslations } from 'next-intl/server';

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
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: tErrors('unauthorized') };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant)
      return {
        success: false,
        error: tErrors('actionApplicantNotFound'),
      };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: tErrors('forbidden') };
    }

    await switchStage(applicantId, INTERVIEW_BOOKING_STAGE, false, user.id);

    revalidatePath('/dashboard/[rid]/candidates');

    return { success: true };
  } catch (error) {
    console.error('Error accepting application:', error);
    return {
      success: false,
      error: tErrors('actionFailedToAcceptApplication'),
    };
  }
}

export async function submitInterviewReport(applicantId: string) {
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: tErrors('unauthorized') };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant)
      return {
        success: false,
        error: tErrors('actionApplicantNotFound'),
      };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: tErrors('forbidden') };
    }

    await switchStage(applicantId, INTERVIEW_DONE_STAGE, false, user.id);

    revalidatePath('/dashboard/[rid]/candidates');

    return { success: true };
  } catch (error) {
    console.error('Error submitting interview report:', error);
    return {
      success: false,
      error: tErrors('actionFailedToSubmitInterviewReport'),
    };
  }
}

export async function moveToLimbo(applicantId: string) {
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: tErrors('unauthorized') };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant)
      return {
        success: false,
        error: tErrors('actionApplicantNotFound'),
      };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: tErrors('forbidden') };
    }

    await switchToLimbo(applicantId, user.id);

    revalidatePath('/dashboard/[rid]/candidates');

    return { success: true };
  } catch (error) {
    console.error('Error moving to limbo:', error);
    return {
      success: false,
      error: tErrors('actionFailedToMoveToLimbo'),
    };
  }
}

export async function removeFromLimbo(
  applicantId: string,
  targetStage: string,
  notes: string
) {
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: tErrors('unauthorized') };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant)
      return {
        success: false,
        error: tErrors('actionApplicantNotFound'),
      };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: tErrors('forbidden') };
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
    return {
      success: false,
      error: tErrors('actionFailedToRemoveFromLimbo'),
    };
  }
}

export async function assignArea(applicantId: string, area: string) {
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: tErrors('unauthorized') };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant)
      return {
        success: false,
        error: tErrors('actionApplicantNotFound'),
      };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: tErrors('forbidden') };
    }

    if (!isArea(area)) {
      return { success: false, error: tErrors('actionInvalidArea') };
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
    return {
      success: false,
      error: tErrors('actionFailedToAssignArea'),
    };
  }
}

export async function rejectCandidate(applicantId: string, reason: string) {
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: tErrors('unauthorized') };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant)
      return {
        success: false,
        error: tErrors('actionApplicantNotFound'),
      };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: tErrors('forbidden') };
    }

    const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
    if (!trimmedReason) {
      return {
        success: false,
        error: tErrors('actionRejectionReasonIsRequired'),
      };
    }

    if (applicant.stage !== INTERVIEW_DONE_STAGE) {
      return {
        success: false,
        error: tErrors('candidateCannotBeRejectedFromCurrentStage'),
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
    return {
      success: false,
      error: tErrors('actionFailedToRejectCandidate'),
    };
  }
}

export async function undoRejection(applicantId: string, reason: string) {
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: tErrors('unauthorized') };
  }
  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant)
      return {
        success: false,
        error: tErrors('actionApplicantNotFound'),
      };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: tErrors('forbidden') };
    }

    const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
    if (!trimmedReason) {
      return {
        success: false,
        error: tErrors('actionReasonIsRequired'),
      };
    }

    if (applicant.stage !== REJECTED_STAGE) {
      return {
        success: false,
        error: tErrors('actionCandidateIsNotInTheRejectedStage'),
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
    return {
      success: false,
      error: tErrors('actionFailedToUndoRejection'),
    };
  }
}

export async function archiveApplicantAction(rid: string, applicantId: string) {
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { success: false, error: tErrors('unauthorized') };

  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant)
      return {
        success: false,
        error: tErrors('actionApplicantNotFound'),
      };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );

    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: tErrors('forbidden') };
    }

    await setApplicantArchived(rid, applicantId, true);
    revalidatePath(`/dashboard/${rid}/candidates`);
    return { success: true };
  } catch (error) {
    console.error('Error archiving applicant:', error);
    return {
      success: false,
      error: tErrors('actionFailedToArchiveApplicant'),
    };
  }
}

export async function unarchiveApplicantAction(
  rid: string,
  applicantId: string
) {
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { success: false, error: tErrors('unauthorized') };

  const { user } = session;

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant)
      return {
        success: false,
        error: tErrors('actionApplicantNotFound'),
      };

    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );

    if (!ability.can('manage', 'CandidatesActions')) {
      return { success: false, error: tErrors('forbidden') };
    }

    await setApplicantArchived(rid, applicantId, false);
    revalidatePath(`/dashboard/${rid}/candidates`);
    return { success: true };
  } catch (error) {
    console.error('Error unarchiving applicant:', error);
    return {
      success: false,
      error: tErrors('actionFailedToUnarchiveApplicant'),
    };
  }
}
