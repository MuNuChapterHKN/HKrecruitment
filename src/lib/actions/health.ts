'use server';

import { requirePlatformAdmin } from '@/lib/helpers/platformAuthorization';
import { runPassiveHealthChecks } from '@/lib/health/passive';

export async function runAllPassiveHealthChecks() {
  await requirePlatformAdmin();

  return runPassiveHealthChecks();
}
