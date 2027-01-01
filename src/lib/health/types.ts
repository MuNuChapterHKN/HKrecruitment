export type HealthCheckId =
  | 'database'
  | 'google-oauth'
  | 'google-drive'
  | 'google-docs'
  | 'google-calendar'
  | 'gmail'
  | 'telegram'
  | 'inngest';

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

export type TelegramChatCheck = {
  channel: 'hr' | 'it' | 'verbose';
  configuredId: string | null;
  resolvedId?: string;
  title?: string;
  chatType?: string;
  memberStatus?: string;
  canSendMessages?: boolean | null;
  status: HealthCheckStatus;
  code: string;
};

export type TelegramResourceCheck = {
  botUsername?: string;
  botName?: string;
  chats: TelegramChatCheck[];
  overlappingChannels: boolean;
  verboseOverlapsOperational: boolean;
};

export type InngestResourceCheck = {
  mode: string;
  apiOrigin?: string;
  eventOrigin?: string;
  functionCount: number;
  serverReachable: boolean | null;
  eventKeyConfigured: boolean;
  signingKeyConfigured: boolean;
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
    telegram?: TelegramResourceCheck;
    inngest?: InngestResourceCheck;
  };
};
