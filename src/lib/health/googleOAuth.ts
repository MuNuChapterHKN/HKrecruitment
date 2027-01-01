import { GoogleService, service } from '@/lib/google/service';
import { getAutomationPolicy } from '@/lib/automation/config';
import { runHealthCheck } from './runner';

export async function checkGoogleOAuth() {
  return runHealthCheck('google-oauth', 'passive', async () => {
    const requestedScopes = [...GoogleService.scopes];

    if (!service.hasCredentials()) {
      return {
        status: getAutomationPolicy().dryRun ? 'skipped' : 'unhealthy',
        code: 'google_credentials_missing',
        details: { requestedScopes },
      };
    }

    const refreshed = await service.refresh();

    if (refreshed.isErr()) {
      return {
        status: 'unhealthy',
        code: 'google_refresh_failed',
      };
    }

    const auth = await service.getAuth();

    if (auth.isErr()) {
      return {
        status: 'unhealthy',
        code: 'google_access_token_failed',
      };
    }

    try {
      const info = await auth.value.getTokenInfo(refreshed.value);

      const grantedScopes = [...info.scopes].sort();

      const missingScopes = requestedScopes.filter(
        (scope) => !grantedScopes.includes(scope)
      );

      return {
        status: missingScopes.length ? 'degraded' : 'healthy',
        code: missingScopes.length
          ? 'google_scopes_missing'
          : 'google_oauth_verified',
        details: {
          requestedScopes,
          grantedScopes,
          missingScopes,
          expiresAt: info.expiry_date
            ? new Date(info.expiry_date).toISOString()
            : undefined,
        },
      };
    } catch {
      return {
        status: 'degraded',
        code: 'google_token_inspection_failed',
      };
    }
  });
}
