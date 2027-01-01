import { inngest } from '@/inngest/client';
import { functions } from '@/inngest/functions';
import { runHealthCheck } from './runner';
import type { InngestResourceCheck } from './types';

function safeOrigin(value: string): string | undefined {
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
}

export async function checkInngest() {
  return runHealthCheck('inngest', 'passive', async () => {
    const details: InngestResourceCheck = {
      mode: inngest.mode,
      apiOrigin: safeOrigin(inngest.apiBaseUrl),
      eventOrigin: safeOrigin(inngest.eventBaseUrl),
      functionCount: functions.length,
      serverReachable: null,
      eventKeyConfigured: Boolean(inngest.eventKey),
      signingKeyConfigured: Boolean(inngest.signingKey),
    };

    if (inngest.mode === 'cloud') {
      const configured =
        details.eventKeyConfigured && details.signingKeyConfigured;

      return {
        status: configured ? 'degraded' : 'unhealthy',
        code: configured
          ? 'inngest_cloud_unverified'
          : 'inngest_credentials_missing',
        details: { inngest: details },
      };
    }

    try {
      const url = new URL('/health', inngest.apiBaseUrl);

      const response = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });

      details.serverReachable = response.ok;
    } catch {
      details.serverReachable = false;
    }

    return {
      status: details.serverReachable ? 'healthy' : 'unhealthy',
      code: details.serverReachable
        ? 'inngest_server_reachable'
        : 'inngest_server_unreachable',
      details: { inngest: details },
    };
  });
}
