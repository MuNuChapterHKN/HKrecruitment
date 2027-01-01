import { runHealthCheck } from './runner';
import type { HealthCheckResult } from './types';

const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';

export async function checkGmail(oauth: HealthCheckResult) {
  return runHealthCheck('gmail', 'passive', async () => {
    if (oauth.status === 'unhealthy' || oauth.status === 'skipped') {
      return {
        status: 'skipped',
        code: 'google_oauth_dependency_unavailable',
      };
    }

    const grantedScopes = oauth.details?.grantedScopes;

    if (!grantedScopes) {
      return {
        status: 'degraded',
        code: 'gmail_scope_unverified',
      };
    }

    if (!grantedScopes.includes(GMAIL_SEND_SCOPE)) {
      return {
        status: 'unhealthy',
        code: 'gmail_scope_missing',
      };
    }

    return {
      status: 'healthy',
      code: 'gmail_send_scope_verified',
    };
  });
}
