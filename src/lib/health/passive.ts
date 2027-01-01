import { checkDatabase } from './database';
import type { HealthCheckResult } from './types';

export async function runPassiveHealthChecks(): Promise<HealthCheckResult[]> {
  return Promise.all([checkDatabase()]);
}
