'use server';

import { headers } from 'next/headers';
import { auth } from '@/lib/server/auth';
import { requirePageAccess } from '@/lib/helpers/pageAuthorization';
import { getApplicantById } from '@/lib/services/applicants';
import { getApplicantEmailContent } from '@/lib/services/emails';

export async function getApplicantEmailContentAction(
  rid: string,
  applicantId: string,
  emailId: string
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { success: false } as const;
  }

  await requirePageAccess(session.user.id, rid, 'CandidateDetailsPage');

  const applicant = await getApplicantById(applicantId);

  if (!applicant || applicant.recruitingSessionId !== rid) {
    return { success: false } as const;
  }

  const email = await getApplicantEmailContent(applicantId, emailId);

  if (!email || !email.html.trim()) {
    return { success: false } as const;
  }

  return {
    success: true,
    html: email.html,
  } as const;
}
