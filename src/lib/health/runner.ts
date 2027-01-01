import type {
  HealthCheckId,
  HealthCheckLevel,
  HealthCheckResult,
  HealthCheckStatus,
} from './types';

type CheckOutcome = {
  status: HealthCheckStatus;
  code: string;
  details?: HealthCheckResult['details'];
};

export async function runHealthCheck(
  id: HealthCheckId,
  level: HealthCheckLevel,
  check: () => Promise<CheckOutcome>
): Promise<HealthCheckResult> {
  const startedAt = performance.now();

  let outcome: CheckOutcome;

  try {
    outcome = await check();
  } catch {
    outcome = {
      status: 'unhealthy',
      code: 'unexpected_error',
    };
  }

  return {
    id,
    level,
    ...outcome,
    checkedAt: new Date().toISOString(),
    durationMs: Math.round(performance.now() - startedAt),
  };
}
