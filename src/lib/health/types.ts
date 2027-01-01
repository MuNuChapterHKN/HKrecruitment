export type HealthCheckId = 'database';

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
};
