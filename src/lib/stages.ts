import type { ApplicationStage } from '@/db/types';

export const INTERVIEW_BOOKING_STAGE = 'b';
export const INTERVIEW_STAGE = 'c';
export const INTERVIEW_AWAITING_INTERVIEW = 'd';
export const INTERVIEW_DONE_STAGE = 'e';
export const REJECTED_STAGE = 'r';

export const labelsStages: Record<string, ApplicationStage> = {
  'Pending Application Review': 'a',
  Awaiting: 'b',
  'Approving Interview Booking': 'c',
  'Awaiting Interview Result': 'd',
  'Choosing Area or Rejection': 'e',
  'Announce the Outcome': 'f',
  Limbo: 'z',
  'Approved Member': 's',
  Rejected: 'r',
};

export const stageLabels: Record<ApplicationStage, string> = {
  a: 'Pending Application Review',
  b: 'Awaiting',
  c: 'Approving Interview Booking',
  d: 'Awaiting Interview Result',
  e: 'Choosing Area or Rejection',
  f: 'Announce the Outcome',
  z: 'Limbo',
  s: 'Approved Member',
  r: 'Rejected',
};

export function getStageLabel(stage: ApplicationStage): string {
  return stageLabels[stage];
}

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
