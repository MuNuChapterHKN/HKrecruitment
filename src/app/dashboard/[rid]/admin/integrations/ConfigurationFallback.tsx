'use client';

import type { ReactNode } from 'react';
import type { HealthCheckId } from '@/lib/health/types';
import { useHealthChecks } from './HealthCheckProvider';

export function ConfigurationFallback({
  checkId,
  children,
}: {
  checkId: HealthCheckId;
  children: ReactNode;
}) {
  const { results } = useHealthChecks();

  const details = results[checkId]?.details;

  const hasRemoteDetails =
    checkId === 'google-oauth'
      ? details?.grantedScopes !== undefined
      : Boolean(details);

  if (hasRemoteDetails) {
    return null;
  }

  return <>{children}</>;
}
