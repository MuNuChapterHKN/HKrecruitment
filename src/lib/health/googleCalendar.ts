import { google } from 'googleapis';
import { service } from '@/lib/google/service';
import { runHealthCheck } from './runner';
import type { HealthCheckResult } from './types';

export async function checkGoogleCalendar(oauth: HealthCheckResult) {
  return runHealthCheck('google-calendar', 'passive', async () => {
    if (oauth.status === 'unhealthy' || oauth.status === 'skipped') {
      return {
        status: 'skipped',
        code: 'google_oauth_dependency_unavailable',
      };
    }

    const auth = await service.getAuth();

    if (auth.isErr()) {
      return {
        status: 'unhealthy',
        code: 'google_access_token_failed',
      };
    }

    const calendar = google.calendar({
      version: 'v3',
      auth: auth.value,
    });

    const calendarId =
      process.env.GOOGLE_CALENDAR_ID || 'applyhkn@hknpolito.org';

    try {
      const { data } = await calendar.events.list(
        {
          calendarId,
          maxResults: 1,
          fields: 'summary,timeZone,accessRole',
        },
        { timeout: 10000 }
      );

      const accessRole = data.accessRole ?? undefined;

      const canWrite = accessRole
        ? ['owner', 'writer'].includes(accessRole)
        : null;

      return {
        status: canWrite === true ? 'healthy' : 'degraded',
        code:
          canWrite === true
            ? 'calendar_access_verified'
            : 'calendar_write_access_unavailable',
        details: {
          calendar: {
            id: calendarId,
            name: data.summary ?? undefined,
            timeZone: data.timeZone ?? undefined,
            accessRole,
            canWrite,
          },
        },
      };
    } catch {
      return {
        status: 'unhealthy',
        code: 'calendar_access_failed',
      };
    }
  });
}
