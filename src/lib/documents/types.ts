export type DocumentKind = 'cv' | 'sp';

export type AnalysisState =
  | 'idle'
  | 'loading'
  | 'complete'
  | 'error'
  | 'cancelled';

export type AnalysisError = 'access' | 'processing';

export type CheckUpdate = { updatedAt: Date; updatedBy: string };
