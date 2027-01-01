import { google } from 'googleapis';
import { service } from '@/lib/google/service';
import { runHealthCheck } from './runner';
import type { DocumentTemplateCheck, HealthCheckResult } from './types';

const DOCUMENT_MIME_TYPE = 'application/vnd.google-apps.document';

export async function checkGoogleDocs(oauth: HealthCheckResult) {
  return runHealthCheck('google-docs', 'passive', async () => {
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

    const drive = google.drive({
      version: 'v3',
      auth: auth.value,
    });

    async function inspectTemplate(
      key: DocumentTemplateCheck['key'],
      id: string | undefined
    ): Promise<DocumentTemplateCheck> {
      const isReport = key === 'interview-report';

      if (!id?.trim()) {
        return {
          key,
          id: null,
          status: isReport ? 'unhealthy' : 'skipped',
          code: isReport
            ? 'docs_required_template_missing'
            : 'docs_fallback_available',
        };
      }

      const result = {
        key,
        id,
      };

      try {
        const { data } = await drive.files.get(
          {
            fileId: id,
            fields: 'id,name,mimeType,trashed,capabilities(canCopy)',
            supportsAllDrives: true,
          },
          { timeout: 10000 }
        );

        const metadata = {
          ...result,
          name: data.name ?? undefined,
        };

        if (data.trashed || data.mimeType !== DOCUMENT_MIME_TYPE) {
          return {
            ...metadata,
            status: 'unhealthy',
            code: 'docs_template_invalid',
          };
        }

        if (isReport) {
          const canCopy = data.capabilities?.canCopy ?? null;

          return {
            ...metadata,
            canCopy,
            status: canCopy === true ? 'healthy' : 'degraded',
            code:
              canCopy === true
                ? 'docs_copy_capability_verified'
                : 'docs_copy_capability_unavailable',
          };
        }

        try {
          const response = await drive.files.export(
            {
              fileId: id,
              mimeType: 'text/html',
            },
            {
              responseType: 'arraybuffer',
              timeout: 10000,
            }
          );

          const exportBytes =
            typeof response.data === 'string'
              ? Buffer.byteLength(response.data)
              : Buffer.from(response.data as unknown as ArrayBuffer).byteLength;

          return {
            ...metadata,
            exportBytes,
            status: exportBytes > 0 ? 'healthy' : 'unhealthy',
            code:
              exportBytes > 0 ? 'docs_export_verified' : 'docs_export_empty',
          };
        } catch {
          return {
            ...metadata,
            status: 'unhealthy',
            code: 'docs_export_failed',
          };
        }
      } catch {
        return {
          ...result,
          status: 'unhealthy',
          code: 'docs_template_access_failed',
        };
      }
    }

    const templates = await Promise.all([
      inspectTemplate('application-receipt', process.env.STAGE_A_TEMPLATE_ID),
      inspectTemplate('interview-booking', process.env.STAGE_B_TEMPLATE_ID),
      inspectTemplate(
        'interview-report',
        process.env.INTERVIEW_REPORT_TEMPLATE_ID
      ),
    ]);

    const status = templates.some((template) => template.status === 'unhealthy')
      ? 'unhealthy'
      : templates.some((template) => template.status === 'degraded')
        ? 'degraded'
        : 'healthy';

    return {
      status,
      code:
        status === 'healthy'
          ? 'docs_templates_verified'
          : 'docs_templates_incomplete',
      details: {
        documentTemplates: templates,
      },
    };
  });
}
