import type { DegreeLevel } from '@/db/types';

export type { DegreeLevel };

export const degreeLevels = [
  'bsc',
  'msc',
  'phd',
] as const satisfies readonly DegreeLevel[];
