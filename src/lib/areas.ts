import type { Area } from '@/state/applicantsFiltersAtoms';

export const areaKeys: Area[] = [
  'it',
  'hr',
  'tutoring',
  'comms',
  'training',
  'events',
];

export const areaLabelKeys = {
  it: 'it',
  hr: 'hr',
  tutoring: 'tutoring',
  comms: 'communications',
  training: 'training',
  events: 'events',
} as const satisfies Record<Area, string>;
