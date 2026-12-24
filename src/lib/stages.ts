import { STAGES, type ApplicationStage } from './stage-keys';

export const INTERVIEW_BOOKING_STAGE = 'b' satisfies ApplicationStage;
export const INTERVIEW_STAGE = 'c' satisfies ApplicationStage;
export const INTERVIEW_AWAITING_INTERVIEW = 'd' satisfies ApplicationStage;
export const INTERVIEW_DONE_STAGE = 'e' satisfies ApplicationStage;
export const REJECTED_STAGE = 'r' satisfies ApplicationStage;

export const stageResponsibilityKeys = [
  'recruiter',
  'candidate',
  'completed',
  'suspended',
] as const;

export type StageResponsibility = (typeof stageResponsibilityKeys)[number];

type StageMetadata = {
  label: string;
  color: string;
  responsibility: StageResponsibility;
  order: number | null;
};

export const stageMetadata = {
  a: {
    label: 'pendingApplicationReview',
    color: '#f43f5e',
    responsibility: 'recruiter',
    order: 100,
  },
  b: {
    label: 'awaiting',
    color: '#f97316',
    responsibility: 'candidate',
    order: 200,
  },
  c: {
    label: 'approvingInterviewBooking',
    color: '#eab308',
    responsibility: 'recruiter',
    order: 300,
  },
  d: {
    label: 'awaitingInterviewResult',
    color: '#8b5cf6',
    responsibility: 'recruiter',
    order: 400,
  },
  e: {
    label: 'choosingAreaOrRejection',
    color: '#06b6d4',
    responsibility: 'recruiter',
    order: 500,
  },
  f: {
    label: 'announceTheOutcome',
    color: '#3b82f6',
    responsibility: 'recruiter',
    order: 600,
  },
  z: {
    label: 'limbo',
    color: '#71717a',
    responsibility: 'suspended',
    order: null,
  },
  s: {
    label: 'approvedMember',
    color: '#10b981',
    responsibility: 'completed',
    order: 700,
  },
  r: {
    label: 'rejected',
    color: '#dc2626',
    responsibility: 'completed',
    order: null,
  },
} as const satisfies Record<ApplicationStage, StageMetadata>;

export const stageKeys: ApplicationStage[] = [...STAGES];

export const stageKeysLabel = Object.fromEntries(
  STAGES.map((stage) => [stage, stageMetadata[stage].label])
) as {
  [K in ApplicationStage]: (typeof stageMetadata)[K]['label'];
};

export const stageColors = Object.fromEntries(
  STAGES.map((stage) => [stage, stageMetadata[stage].color])
) as Record<ApplicationStage, string>;

export function getStageColor(stage: ApplicationStage): string {
  return stageMetadata[stage].color;
}

export function getStageResponsibility(
  stage: ApplicationStage
): StageResponsibility {
  return stageMetadata[stage].responsibility;
}

export function getStageOrder(stage: ApplicationStage): number | null {
  return stageMetadata[stage].order;
}

export function isStageAtOrAfter(
  stage: ApplicationStage,
  reference: ApplicationStage
): boolean {
  const order = getStageOrder(stage);
  const referenceOrder = getStageOrder(reference);

  return order !== null && referenceOrder !== null && order >= referenceOrder;
}
