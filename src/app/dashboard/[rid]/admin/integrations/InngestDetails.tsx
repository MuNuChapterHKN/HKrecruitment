'use client';

import { useTranslations } from 'next-intl';
import { useHealthChecks } from './HealthCheckProvider';
import { IntegrationRow } from './IntegrationRow';
import { IntegrationStatusIndicator } from './IntegrationSection';

export function InngestDetails() {
  const t = useTranslations('Admin');
  const { results } = useHealthChecks();

  const inngest = results.inngest?.details?.inngest;

  if (!inngest) return null;

  return (
    <div className="space-y-3">
      <IntegrationRow label={t('inngestExecutionMode')}>
        <span className="font-medium capitalize">{inngest.mode}</span>
      </IntegrationRow>

      <IntegrationRow label={t('inngestServerAvailability')}>
        <IntegrationStatusIndicator
          status={
            inngest.serverReachable === true
              ? 'healthy'
              : inngest.serverReachable === false
                ? 'unhealthy'
                : 'unknown'
          }
          label={
            inngest.serverReachable === true
              ? t('inngestReachable')
              : inngest.serverReachable === false
                ? t('inngestUnreachable')
                : t('statusUnknown')
          }
        />
      </IntegrationRow>

      <IntegrationRow label={t('inngestDeclaredFunctions')}>
        <span className="font-medium tabular-nums">
          {inngest.functionCount}
        </span>
      </IntegrationRow>

      {inngest.apiOrigin && (
        <IntegrationRow label={t('inngestApiOrigin')}>
          <code className="break-all text-xs">{inngest.apiOrigin}</code>
        </IntegrationRow>
      )}

      {inngest.eventOrigin && inngest.eventOrigin !== inngest.apiOrigin && (
        <IntegrationRow label={t('inngestEventOrigin')}>
          <code className="break-all text-xs">{inngest.eventOrigin}</code>
        </IntegrationRow>
      )}
    </div>
  );
}
