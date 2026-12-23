'use server';

import { db, schema } from '@/db';
import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { INTERVIEW_AWAITING_INTERVIEW } from '@/lib/stages';
import { switchStage } from '@/lib/services/stages';
import { getApplicantById } from '@/lib/services/applicants';
import { getTranslations } from 'next-intl/server';

export type ApproveInterviewState = {
  message: string;
  success?: boolean;
};

export async function approveInterview(
  prevState: ApproveInterviewState,
  formData: FormData
) {
  const t = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { message: t('unauthorized'), success: false };
  }
  const { user } = session;

  const applicantId = formData.get('applicantId') as string;
  const interviewId = formData.get('interviewId') as string;
  const interviewerIds = formData.getAll('interviewerIds') as string[];

  if (!applicantId || !interviewId) {
    return {
      message: t('invalidApplicantOrInterviewData'),
      success: false,
    };
  }

  if (interviewerIds.length === 0) {
    return {
      message: t('atLeastOneInterviewerIsRequired'),
      success: false,
    };
  }

  try {
    const applicant = await getApplicantById(applicantId);
    if (!applicant) return { message: t('applicantNotFound'), success: false };

    const { abilityForUserInSession } = await import('@/lib/abilities/server');
    const ability = await abilityForUserInSession(
      user.id,
      applicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return { message: t('forbidden'), success: false };
    }

    await db.transaction(async (tx) => {
      await tx
        .update(schema.interview)
        .set({
          confirmed: true,
        })
        .where(eq(schema.interview.id, interviewId));

      await tx.insert(schema.usersToInterviews).values(
        interviewerIds.map((userId) => ({
          userId,
          interviewId,
        }))
      );
    });

    await switchStage(
      applicantId,
      INTERVIEW_AWAITING_INTERVIEW,
      false,
      user.id
    );

    revalidatePath('/dashboard/[rid]/candidates');

    return { message: t('interviewApprovedSuccessfully'), success: true };
  } catch (error) {
    console.error('Error approving interview:', error);
    return { message: t('failedToApproveInterview'), success: false };
  }
}
