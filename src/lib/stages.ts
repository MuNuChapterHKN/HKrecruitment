import type { ApplicationStage } from '@/db/types';

export const INTERVIEW_BOOKING_STAGE = 'b';
export const INTERVIEW_STAGE = 'c';
export const INTERVIEW_AWAITING_INTERVIEW = 'd';
export const INTERVIEW_DONE_STAGE = 'e';
export const REJECTED_STAGE = 'r';

export const stageKeys: ApplicationStage[] = [
  'a',
  'b',
  'c',
  'd',
  'e',
  'f',
  'z',
  's',
  'r',
];

export const stageKeysLabel = {
  a: 'pendingApplicationReview',
  b: 'awaiting',
  c: 'approvingInterviewBooking',
  d: 'awaitingInterviewResult',
  e: 'choosingAreaOrRejection',
  f: 'announceTheOutcome',
  z: 'limbo',
  s: 'approvedMember',
  r: 'rejected',
} as const satisfies Record<ApplicationStage, string>;

export const stageColors: Record<ApplicationStage, string> = {
  a: '#f43f5e',
  b: '#f97316',
  c: '#eab308',
  d: '#8b5cf6',
  e: '#06b6d4',
  f: '#3b82f6',
  s: '#10b981',
  r: '#dc2626',
  z: '#71717a',
};

export function getStageColor(stage: ApplicationStage): string {
  return stageColors[stage];
}
