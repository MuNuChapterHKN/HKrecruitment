'use client';

import type { ReactNode } from 'react';
import { useTranslations, useFormatter } from 'next-intl';
import { LoaderCircle } from 'lucide-react';
import type { HealthCheckId } from '@/lib/health/types';
import {
  IntegrationSection,
  IntegrationStatusIndicator,
  type IntegrationStatus,
} from './IntegrationSection';
import { IntegrationRow } from './IntegrationRow';
import { useHealthChecks } from './HealthCheckProvider';

export function HealthCheckSection({
  checkId,
  title,
  icon,
  initialStatus,
  children,
}: {
  checkId: HealthCheckId;
  title: string;
  icon: ReactNode;
  initialStatus: IntegrationStatus;
  children: ReactNode;
}) {
  const t = useTranslations('Admin');
  const format = useFormatter();
  const { results, checking, requestFailed } = useHealthChecks();

  const result = results[checkId];

  const statusLabels: Record<IntegrationStatus, string> = {
    configured: t('statusConfigured'),
    'not-configured': t('statusNotConfigured'),
    healthy: t('statusHealthy'),
    degraded: t('statusDegraded'),
    unhealthy: t('statusUnhealthy'),
    unknown: t('statusUnknown'),
    simulated: t('statusSimulated'),
    disabled: t('statusDisabled'),
  };

  const resultMessages: Record<string, string> = {
    database_connected: t('checkDatabaseConnected'),
    database_connection_failed: t('checkDatabaseConnectionFailed'),
    unexpected_error: t('checkUnexpectedError'),
    gmail_scope_unverified: t('checkGmailScopeUnverified'),
    gmail_scope_missing: t('checkGmailScopeMissing'),
    gmail_send_scope_verified: t('checkGmailSendScopeVerified'),
    calendar_access_verified: t('checkCalendarAccessVerified'),
    calendar_write_access_unavailable: t('checkCalendarWriteAccessUnavailable'),
    calendar_access_failed: t('checkCalendarAccessFailed'),
    docs_templates_verified: t('checkDocsTemplatesVerified'),
    docs_templates_incomplete: t('checkDocsTemplatesIncomplete'),
    drive_local_storage: t('checkDriveLocalStorage'),
    google_oauth_dependency_unavailable: t(
      'checkGoogleOAuthDependencyUnavailable'
    ),
    drive_resources_verified: t('checkDriveResourcesVerified'),
    drive_resources_incomplete: t('checkDriveResourcesIncomplete'),
    google_credentials_missing: t('checkGoogleCredentialsMissing'),
    google_refresh_failed: t('checkGoogleRefreshFailed'),
    google_access_token_failed: t('checkGoogleAccessTokenFailed'),
    google_scopes_missing: t('checkGoogleScopesMissing'),
    google_oauth_verified: t('checkGoogleOAuthVerified'),
    google_token_inspection_failed: t('checkGoogleTokenInspectionFailed'),
  };

  const status: IntegrationStatus =
    checking || requestFailed
      ? 'unknown'
      : result
        ? result.status === 'skipped'
          ? 'unknown'
          : result.status
        : initialStatus;

  const verificationStatus = result || requestFailed ? status : 'unknown';

  return (
    <IntegrationSection
      title={title}
      icon={icon}
      status={status}
      statusLabel={
        checking
          ? t('checking')
          : result?.status === 'skipped'
            ? t('statusSkipped')
            : statusLabels[status]
      }
    >
      {children}

      <IntegrationRow label={t('remoteVerification')}>
        {checking ? (
          <span className="flex items-center gap-2 text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            {t('checking')}
          </span>
        ) : (
          <IntegrationStatusIndicator
            status={verificationStatus}
            label={
              result?.status === 'skipped'
                ? t('statusSkipped')
                : statusLabels[verificationStatus]
            }
          />
        )}
      </IntegrationRow>

      {result && (
        <>
          <IntegrationRow label={t('responseTime')}>
            {t('durationMilliseconds', {
              duration: result.durationMs,
            })}
          </IntegrationRow>

          <IntegrationRow label={t('lastChecked')}>
            {format.dateTime(new Date(result.checkedAt), {
              dateStyle: 'medium',
              timeStyle: 'medium',
            })}
          </IntegrationRow>

          <p className="text-sm text-muted-foreground">
            {resultMessages[result.code] ?? t('checkUnexpectedError')}
          </p>
        </>
      )}
    </IntegrationSection>
  );
}
