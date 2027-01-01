import { checkDatabase } from './database';
import { checkGoogleOAuth } from './googleOAuth';
import { checkGoogleDrive } from './googleDrive';
import { checkGoogleDocs } from './googleDocs';
import { checkGoogleCalendar } from './googleCalendar';
import { checkGmail } from './gmail';
import { checkTelegram } from './telegram';
import { checkInngest } from './inngest';
import type { HealthCheckResult } from './types';

async function runGoogleHealthChecks(): Promise<HealthCheckResult[]> {
  const oauth = await checkGoogleOAuth();

  const [drive, docs, calendar, gmail] = await Promise.all([
    checkGoogleDrive(oauth),
    checkGoogleDocs(oauth),
    checkGoogleCalendar(oauth),
    checkGmail(oauth),
  ]);

  return [oauth, drive, docs, calendar, gmail];
}

export async function runPassiveHealthChecks(): Promise<HealthCheckResult[]> {
  const [database, googleChecks, telegram, inngest] = await Promise.all([
    checkDatabase(),
    runGoogleHealthChecks(),
    checkTelegram(),
    checkInngest(),
  ]);

  return [database, ...googleChecks, telegram, inngest];
}
