'use client';

import type { ReactNode } from 'react';
import { useTranslations, useFormatter } from 'next-intl';
import { LoaderCircle } from 'lucide-react';
import type { HealthCheckId } from '@/lib/health/types';
import {
  IntegrationSection,
  type IntegrationStatus,
} from './IntegrationSection';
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
    inngest_cloud_unverified: t('checkInngestCloudUnverified'),
    inngest_credentials_missing: t('checkInngestCredentialsMissing'),
    inngest_server_reachable: t('checkInngestServerReachable'),
    inngest_server_unreachable: t('checkInngestServerUnreachable'),

    google_credentials_missing: t('checkGoogleCredentialsMissing'),
    google_refresh_failed: t('checkGoogleRefreshFailed'),
    google_access_token_failed: t('checkGoogleAccessTokenFailed'),
    google_scopes_missing: t('checkGoogleScopesMissing'),
    google_oauth_verified: t('checkGoogleOAuthVerified'),
    google_token_inspection_failed: t('checkGoogleTokenInspectionFailed'),
    google_oauth_dependency_unavailable: t(
      'checkGoogleOAuthDependencyUnavailable'
    ),

    drive_local_storage: t('checkDriveLocalStorage'),
    drive_resources_verified: t('checkDriveResourcesVerified'),
    drive_resources_incomplete: t('checkDriveResourcesIncomplete'),

    docs_templates_verified: t('checkDocsTemplatesVerified'),
    docs_templates_incomplete: t('checkDocsTemplatesIncomplete'),

    calendar_access_verified: t('checkCalendarAccessVerified'),
    calendar_write_access_unavailable: t('checkCalendarWriteAccessUnavailable'),
    calendar_access_failed: t('checkCalendarAccessFailed'),

    gmail_scope_unverified: t('checkGmailScopeUnverified'),
    gmail_scope_missing: t('checkGmailScopeMissing'),
    gmail_send_scope_verified: t('checkGmailSendScopeVerified'),

    telegram_token_missing: t('checkTelegramTokenMissing'),
    telegram_bot_access_failed: t('checkTelegramBotAccessFailed'),
    telegram_verified: t('checkTelegramVerified'),
    telegram_configuration_incomplete: t(
      'checkTelegramConfigurationIncomplete'
    ),
  };

  const status: IntegrationStatus =
    checking || requestFailed
      ? 'unknown'
      : result
        ? result.status === 'skipped'
          ? 'unknown'
          : result.status
        : initialStatus;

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

      <div className="space-y-2 border-t pt-3" aria-live="polite">
        {checking ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            {t('checking')}
          </div>
        ) : result ? (
          <>
            {(result.status !== 'healthy' || checkId === 'gmail') && (
              <p className="text-xs text-muted-foreground">
                {resultMessages[result.code] ?? t('checkUnexpectedError')}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {t('lastChecked')}:{' '}
                {format.dateTime(new Date(result.checkedAt), {
                  dateStyle: 'medium',
                  timeStyle: 'medium',
                })}
              </span>

              <span className="tabular-nums">
                {t('durationMilliseconds', {
                  duration: result.durationMs,
                })}
              </span>
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            {requestFailed ? t('checkRequestFailed') : t('statusUnknown')}
          </p>
        )}
      </div>
    </IntegrationSection>
  );
}
