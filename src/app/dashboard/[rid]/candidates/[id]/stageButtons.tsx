import type { ApplicationStage, Applicant } from '@/db/types';
import type { useTranslations } from 'next-intl';
import { dismissModal, openModal } from '@/components/modals';

import {
  ApproveInterviewModal,
  AssignAreaModal,
  RejectModal,
  RemoveLimboModal,
  UndoRejectionModal,
} from '@/components/dashboard';
import {
  acceptApplication,
  submitInterviewReport,
  moveToLimbo,
} from '@/lib/actions/applicants';

export interface StageButton {
  messageKey: Parameters<
    ReturnType<typeof useTranslations<'CandidateActions'>>
  >[0];
  className: string;
  callback: (
    applicant: Applicant,
    t: ReturnType<typeof useTranslations<'CandidateActions'>>
  ) => void;
}

const limboButton: StageButton = {
  messageKey: 'moveToLimbo',
  className: 'bg-yellow-600 hover:bg-yellow-700',
  callback: async (applicant: Applicant, t) => {
    if (
      !confirm(
        t('confirmMovingApplicantToLimbo', {
          name: applicant.name,
          surname: applicant.surname,
        })
      )
    ) {
      return;
    }
    const result = await moveToLimbo(applicant.id);
    if (!result.success) {
      alert(result.error || t('failedToMoveToLimbo'));
    }
  },
};

export const stageButtons: Record<ApplicationStage, StageButton[]> = {
  a: [
    {
      messageKey: 'acceptApplication',
      className: 'bg-green-600 hover:bg-green-700',
      callback: async (applicant, t) => {
        if (
          !confirm(
            t('confirmAcceptingApplicationFromApplicant', {
              name: applicant.name,
              surname: applicant.surname,
            })
          )
        ) {
          return;
        }
        const result = await acceptApplication(applicant.id);
        if (!result.success) {
          alert(result.error || t('failedToAcceptApplication'));
        }
      },
    },
    limboButton,
  ],
  b: [limboButton],
  c: [
    {
      messageKey: 'approveInterview',
      className: 'bg-blue-600 hover:bg-blue-700',
      callback: (applicant) =>
        openModal(
          <ApproveInterviewModal
            onClose={() => dismissModal()}
            applicant={applicant}
          />
        ),
    },
    limboButton,
  ],
  d: [
    {
      messageKey: 'submitInterviewReport',
      className: 'bg-purple-600 hover:bg-purple-700',
      callback: async (applicant, t) => {
        if (
          !confirm(
            t('confirmSubmittingInterviewReportForApplicant', {
              name: applicant.name,
              surname: applicant.surname,
            })
          )
        ) {
          return;
        }
        const result = await submitInterviewReport(applicant.id);
        if (!result.success) {
          alert(result.error || t('failedToSubmitInterviewReport'));
        }
      },
    },
    limboButton,
  ],
  e: [
    {
      messageKey: 'assignToArea',
      className: 'bg-green-600 hover:bg-green-700',
      callback: (applicant) =>
        openModal(
          <AssignAreaModal
            onClose={() => dismissModal()}
            applicant={applicant}
          />
        ),
    },
    {
      messageKey: 'reject',
      className: 'bg-red-600 hover:bg-red-700',
      callback: (applicant) =>
        openModal(
          <RejectModal onClose={() => dismissModal()} applicant={applicant} />
        ),
    },
    limboButton,
  ],
  f: [limboButton],
  z: [
    {
      messageKey: 'removeFromLimbo',
      className: 'bg-blue-600 hover:bg-blue-700',
      callback: (applicant) =>
        openModal(
          <RemoveLimboModal
            onClose={() => dismissModal()}
            applicant={applicant}
          />
        ),
    },
  ],
  r: [
    {
      messageKey: 'undoRejection',
      className: 'bg-blue-600 hover:bg-blue-700',
      callback: (applicant) =>
        openModal(
          <UndoRejectionModal
            onClose={() => dismissModal()}
            applicant={applicant}
          />
        ),
    },
  ],
  s: [],
};
