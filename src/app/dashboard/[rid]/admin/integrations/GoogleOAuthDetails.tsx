'use client';

import { useTranslations, useFormatter } from 'next-intl';
import { CircleCheck, CircleX } from 'lucide-react';
import { useHealthChecks } from './HealthCheckProvider';
import { IntegrationRow } from './IntegrationRow';

export function GoogleOAuthDetails() {
  const t = useTranslations('Admin');
  const format = useFormatter();
  const { results } = useHealthChecks();

  const details = results['google-oauth']?.details;

  if (!details) return null;

  const { requestedScopes, grantedScopes, missingScopes, expiresAt } = details;

  if (!requestedScopes || !grantedScopes || !missingScopes) {
    return null;
  }

  return (
    <>
      <IntegrationRow label={t('scopeCoverage')}>
        <span
          className={
            missingScopes.length
              ? 'font-medium text-amber-600 dark:text-amber-400'
              : 'font-medium text-emerald-600 dark:text-emerald-400'
          }
        >
          {t('scopeCoverageCount', {
            granted: requestedScopes.length - missingScopes.length,
            required: requestedScopes.length,
          })}
        </span>
      </IntegrationRow>

      <div className="space-y-2 border-b pb-3">
        <div className="text-sm font-medium">{t('grantedScopes')}</div>

        {grantedScopes.map((scope) => (
          <div key={scope} className="flex items-center justify-between gap-3">
            <code className="break-all text-xs text-muted-foreground">
              {scope}
            </code>
            <CircleCheck
              className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          </div>
        ))}
      </div>

      {missingScopes.length > 0 && (
        <div className="space-y-2 border-b pb-3">
          <div className="text-sm font-medium">{t('missingScopes')}</div>

          {missingScopes.map((scope) => (
            <div
              key={scope}
              className="flex items-center justify-between gap-3"
            >
              <code className="break-all text-xs">{scope}</code>
              <CircleX
                className="size-4 shrink-0 text-red-600 dark:text-red-400"
                aria-hidden="true"
              />
            </div>
          ))}
        </div>
      )}

      {expiresAt && (
        <IntegrationRow label={t('accessTokenExpiresAt')}>
          {format.dateTime(new Date(expiresAt), {
            dateStyle: 'medium',
            timeStyle: 'medium',
          })}
        </IntegrationRow>
      )}
    </>
  );
}
