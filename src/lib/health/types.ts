export type HealthCheckId =
  | 'database'
  | 'google-oauth'
  | 'google-drive'
  | 'google-docs'
  | 'google-calendar'
  | 'gmail';

export type DriveResourceCheck = {
  key: 'candidates' | 'interview-reports';
  id: string | null;
  name?: string;
  status: HealthCheckStatus;
  code: string;
  capabilities?: {
    canAddChildren: boolean | null;
    canShare: boolean | null;
    canTrashChildren: boolean | null;
  };
};

export type DocumentTemplateCheck = {
  key: 'application-receipt' | 'interview-booking' | 'interview-report';
  id: string | null;
  name?: string;
  status: HealthCheckStatus;
  code: string;
  canCopy?: boolean | null;
  exportBytes?: number;
};

export type CalendarResourceCheck = {
  id: string;
  name?: string;
  timeZone?: string;
  accessRole?: string;
  canWrite: boolean | null;
};

export type HealthCheckLevel = 'passive' | 'active';

export type HealthCheckStatus =
  | 'healthy'
  | 'degraded'
  | 'unhealthy'
  | 'skipped';

export type HealthCheckResult = {
  id: HealthCheckId;
  level: HealthCheckLevel;
  status: HealthCheckStatus;
  code: string;
  checkedAt: string;
  durationMs: number;
  details?: {
    requestedScopes?: string[];
    grantedScopes?: string[];
    missingScopes?: string[];
    expiresAt?: string;
    driveResources?: DriveResourceCheck[];
    documentTemplates?: DocumentTemplateCheck[];
    calendar?: CalendarResourceCheck;
  };
};
