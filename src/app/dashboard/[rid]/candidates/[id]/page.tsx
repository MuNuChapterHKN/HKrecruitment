import { getApplicantById } from '@/lib/services/applicants';
import ActionButtons from './ActionButtons';
import { Button } from '@/components/ui';
import { InterviewCard } from '@/components/dashboard';
import {
  findOne,
  findInterviewers,
  bookInterview,
  deleteInterview,
} from '@/lib/services/interviews';
import { getStageHistory } from '@/lib/services/stages';
import { getApplicantEmails } from '@/lib/services/emails';
import { CandidateCorrespondence } from './CandidateCorrespondence';
import { CandidateTabs } from './CandidateTabs';
import { StageHistory } from './StageHistory';
import { StageBadge } from './StageBadge';
import { getTranslations } from 'next-intl/server';
import { getFileViewUrl } from '@/lib/google/drive/files';
import { findOne as findRecruitmentSession } from '@/lib/services/recruitmentSessions';
import { Mail, ExternalLink } from 'lucide-react';
import { ManualBookingClient } from './ManualBookingClient';
import { DeleteInterviewButton } from './DeleteInterviewButton';
import { findAvailableForBooking } from '@/lib/services/timeslots';
import { revalidatePath } from 'next/cache';
import { INTERVIEW_BOOKING_STAGE } from '@/lib/stages';
import { UpdateFileDialog } from './UpdateFileDialog';
import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { requirePageAccess } from '@/lib/helpers/pageAuthorization';
import { abilityForUserInSession } from '@/lib/abilities/server';
import { notFound } from 'next/navigation';
import { CandidateDocuments } from './CandidateDocuments';
import { formatDate } from '@/lib/date';

export default async function CandidateDetailsPage({
  params,
}: PageProps<'/dashboard/[rid]/candidates/[id]'>) {
  const tMessages = await getTranslations('CandidateDetails');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) return null;

  const { id, rid } = await params;

  await requirePageAccess(session.user.id, rid, 'CandidateDetailsPage');

  const applicant = await getApplicantById(id);

  if (!applicant || applicant.recruitingSessionId !== rid) notFound();

  const documentBaseUrl = `/recruitment/api/applicants/${encodeURIComponent(applicant.id)}/documents`;

  const recruitmentSession = await findRecruitmentSession(
    applicant.recruitingSessionId
  );

  let interview = null;
  let interviewers: Array<{ id: string; name: string; image: string | null }> =
    [];
  if (applicant.interviewId) {
    interview = await findOne(applicant.interviewId);
    interviewers = await findInterviewers(applicant.interviewId);
  }

  const [stageHistory, emails] = await Promise.all([
    getStageHistory(id),
    getApplicantEmails(id),
  ]);

  const availableTimeslots = await findAvailableForBooking(
    applicant.recruitingSessionId
  );

  const timeslots = availableTimeslots.map((ts) => ({
    id: ts.id,
    startingFrom: ts.startingFrom,
    active: false,
    locked: false,
  }));

  async function handleManualBooking(timeslotId: string) {
    'use server';

    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session) return;

    const currentApplicant = await getApplicantById(id);
    if (!currentApplicant) return;

    const ability = await abilityForUserInSession(
      session.user.id,
      currentApplicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) return;

    const tInterviewService = await getTranslations('InterviewService');

    await bookInterview(id, timeslotId, {
      messages: {
        applicantNotFound: tInterviewService('applicantNotFound'),
        invalidBookingToken: tInterviewService('invalidBookingToken'),
        applicantAlreadyBooked: tInterviewService('applicantAlreadyBooked'),
        timeslotNotFound: tInterviewService('timeslotNotFound'),
        wrongSession: tInterviewService('wrongSession'),
        timeslotUnavailable: tInterviewService('timeslotUnavailable'),
      },
    });
    revalidatePath(
      `/dashboard/${currentApplicant.recruitingSessionId}/candidates/${id}`
    );
  }

  async function handleDeleteInterview() {
    'use server';

    const currentApplicant = await getApplicantById(id);
    if (!currentApplicant) return;

    const tInterviewService = await getTranslations('InterviewService');

    await deleteInterview(id, tInterviewService('noInterviewToDelete'));
    revalidatePath(
      `/dashboard/${currentApplicant.recruitingSessionId}/candidates/${id}`
    );
  }

  const emailUrl = `https://mail.google.com/mail/u/?${new URLSearchParams({
    authuser: session.user.email,
    view: 'cm',
    fs: '1',
    to: applicant.email,
    su:
      `IEEE-HKN Recruitment ${recruitmentSession?.year ?? ''}`.trimEnd() + ': ',
    cc: 'board@hknpolito.org,hr@hknpolito.org',
  }).toString()}`;

  const tDegrees = await getTranslations('Degrees');

  const detailsContent = (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div key="quick-view">
        <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
          {tMessages('quickView')}{' '}
        </h2>
        <div className="bg-muted/30 rounded-lg border p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-semibold">{tMessages('email')}</span>{' '}
              {applicant.email}
            </div>
            <Button size="sm" variant="outline" asChild>
              <a
                href={emailUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={tMessages('composeInGmail')}
                aria-label={tMessages('composeInGmailOpensInANewTab')}
              >
                <Mail className="size-4" />
                {tMessages('compose')}{' '}
                <ExternalLink className="size-3 text-muted-foreground" />
              </a>
            </Button>
          </div>
          <div>
            <span className="font-semibold">{tMessages('degreeLevel')}</span>{' '}
            {tDegrees(applicant.degreeLevel)}
          </div>
          <div>
            <span className="font-semibold">{tMessages('course')}</span>{' '}
            {applicant.course}
          </div>
          <div>
            <span className="font-semibold">{tMessages('gpa')}</span>{' '}
            {applicant.gpa}
            /30{' '}
          </div>
          <div>
            <span className="font-semibold">{tMessages('italianLevel')}</span>{' '}
            {applicant.italianLevel.toUpperCase()}
          </div>
        </div>
      </div>

      <div key="quick-actions">
        <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
          {tMessages('quickActions')}{' '}
        </h2>
        <ActionButtons applicant={applicant} />
      </div>

      {interview && (
        <div key="interview-details">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {tMessages('interviewDetails')}{' '}
            </h2>
            <DeleteInterviewButton deleteAction={handleDeleteInterview} />
          </div>
          <InterviewCard
            interview={{
              startingFrom: interview.startingFrom,
              confirmed: interview.confirmed,
              meetingId: interview.meetingId,
            }}
            interviewers={interviewers}
            variant="compact"
          />
        </div>
      )}

      <div key="attachments">
        <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
          {tMessages('attachments')}{' '}
        </h2>
        <div className="flex gap-4">
          <div key="cv-file" className="relative">
            <a
              href={`${documentBaseUrl}/cv`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center space-y-2 opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <svg
                className="w-10 h-10 text-muted-foreground"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z"
                  clipRule="evenodd"
                />
              </svg>
              <p className="font-medium text-sm">{tMessages('cv')}</p>
            </a>
            <UpdateFileDialog
              applicantId={applicant.id}
              fileType="cv"
              fileLabel="CV"
            />
          </div>

          <div key="sp-file" className="relative">
            <a
              href={`${documentBaseUrl}/sp`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center space-y-2 opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <svg
                className="w-10 h-10 text-muted-foreground"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z"
                  clipRule="evenodd"
                />
              </svg>
              <p className="font-medium text-sm">{tMessages('studypath')}</p>
            </a>
            <UpdateFileDialog
              applicantId={applicant.id}
              fileType="sp"
              fileLabel="StudyPath"
            />
          </div>

          {interview?.reportDocId && (
            <a
              key="report-file"
              href={getFileViewUrl(interview.reportDocId)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center space-y-2 opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <svg
                className="w-10 h-10 text-muted-foreground"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z"
                  clipRule="evenodd"
                />
              </svg>
              <p className="font-medium text-sm">
                {tMessages('interviewReport')}
              </p>
            </a>
          )}
        </div>
      </div>
    </div>
  );

  const bookingContent =
    applicant.stage >= INTERVIEW_BOOKING_STAGE ? (
      <ManualBookingClient
        timeslots={timeslots}
        hasExistingInterview={!!applicant.interviewId}
        onSubmitAction={handleManualBooking}
      />
    ) : (
      <div className="rounded-lg border bg-muted/30 p-6">
        <h2 className="text-lg font-semibold mb-2">
          {tMessages('bookingNotAvailableYet')}{' '}
        </h2>
        <p className="text-sm text-muted-foreground">
          {tMessages('candidateNotReadyForBooking')}{' '}
        </p>
      </div>
    );

  return (
    <main className="px-6 py-4">
      <div className="space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {applicant.name} {applicant.surname}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {applicant.createdAt
                ? formatDate(new Date(applicant.createdAt))
                : ''}
            </p>
          </div>
          <StageBadge stage={applicant.stage} />
        </header>

        <CandidateTabs
          correspondenceContent={
            <CandidateCorrespondence
              emails={emails}
              rid={rid}
              applicantId={applicant.id}
            />
          }
          detailsContent={detailsContent}
          historyContent={
            <StageHistory
              history={stageHistory}
              currentStage={applicant.stage}
            />
          }
          bookingContent={bookingContent}
          documentsContent={
            <CandidateDocuments
              applicantId={applicant.id}
              currentUserName={session.user.name}
            />
          }
        />
      </div>
    </main>
  );
}
