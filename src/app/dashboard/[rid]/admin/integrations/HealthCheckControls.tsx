'use client';

import { useTranslations, useFormatter } from 'next-intl';
import { LoaderCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHealthChecks } from './HealthCheckProvider';

export function HealthCheckControls() {
  const t = useTranslations('Admin');
  const format = useFormatter();

  const { results, checking, requestFailed, completedAt, durationMs, runAll } =
    useHealthChecks();

  const checks = Object.values(results);

  const healthy = checks.filter((result) => result.status === 'healthy').length;

  const degraded = checks.filter(
    (result) => result.status === 'degraded'
  ).length;

  const unhealthy = checks.filter(
    (result) => result.status === 'unhealthy'
  ).length;

  const skipped = checks.filter((result) => result.status === 'skipped').length;

  return (
    <div className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">{t('systemHealth')}</h2>
          <p className="text-xs text-muted-foreground">
            {t('passiveChecksDescription')}
          </p>
        </div>

        <Button type="button" disabled={checking} onClick={() => void runAll()}>
          {checking ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}

          {checking ? t('checking') : t('checkAll')}
        </Button>
      </div>

      <div aria-live="polite">
        {completedAt && (
          <>
            <div className="grid grid-cols-2 gap-4 border-t pt-4 sm:grid-cols-4">
              <div>
                <div className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                  {healthy}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t('statusHealthy')}
                </div>
              </div>

              <div>
                <div className="text-2xl font-semibold text-amber-600 dark:text-amber-400">
                  {degraded}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t('statusDegraded')}
                </div>
              </div>

              <div>
                <div className="text-2xl font-semibold text-red-600 dark:text-red-400">
                  {unhealthy}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t('statusUnhealthy')}
                </div>
              </div>

              <div>
                <div className="text-2xl font-semibold text-muted-foreground">
                  {skipped}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t('statusSkipped')}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
              <span>
                {t('lastChecked')}:{' '}
                {format.dateTime(new Date(completedAt), {
                  dateStyle: 'medium',
                  timeStyle: 'medium',
                })}
              </span>

              {durationMs !== null && (
                <span>
                  {t('durationMilliseconds', {
                    duration: durationMs,
                  })}
                </span>
              )}
            </div>
          </>
        )}

        {requestFailed && (
          <p className="text-sm text-red-600 dark:text-red-400">
            {t('checkRequestFailed')}
          </p>
        )}
      </div>
    </div>
  );
}
