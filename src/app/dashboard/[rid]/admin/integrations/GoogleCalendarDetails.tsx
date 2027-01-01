'use client';

import { useTranslations } from 'next-intl';
import { useHealthChecks } from './HealthCheckProvider';
import { IntegrationStatusIndicator } from './IntegrationSection';
import { IntegrationRow } from './IntegrationRow';

export function GoogleCalendarDetails() {
  const t = useTranslations('Admin');
  const { results } = useHealthChecks();

  const calendar = results['google-calendar']?.details?.calendar;

  if (!calendar) return null;

  return (
    <>
      <IntegrationRow label={t('calendarName')}>
        {calendar.name ?? t('permissionUnknown')}
      </IntegrationRow>

      <IntegrationRow label={t('calendarTimeZone')}>
        {calendar.timeZone ?? t('permissionUnknown')}
      </IntegrationRow>

      <IntegrationRow label={t('calendarAccessRole')}>
        <code className="text-xs">
          {calendar.accessRole ?? t('permissionUnknown')}
        </code>
      </IntegrationRow>

      <IntegrationRow label={t('calendarWriteAccess')}>
        <IntegrationStatusIndicator
          status={
            calendar.canWrite === true
              ? 'healthy'
              : calendar.canWrite === false
                ? 'unhealthy'
                : 'unknown'
          }
          label={
            calendar.canWrite === true
              ? t('permissionAllowed')
              : calendar.canWrite === false
                ? t('permissionDenied')
                : t('permissionUnknown')
          }
        />
      </IntegrationRow>
    </>
  );
}
