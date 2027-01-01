import { google } from 'googleapis';
import { service } from '@/lib/google/service';
import { isLocalDrive } from '@/lib/google/drive/local';
import { runHealthCheck } from './runner';
import type { DriveResourceCheck, HealthCheckResult } from './types';

const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';

export async function checkGoogleDrive(oauth: HealthCheckResult) {
  return runHealthCheck('google-drive', 'passive', async () => {
    if (isLocalDrive()) {
      return {
        status: 'skipped',
        code: 'drive_local_storage',
      };
    }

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

    async function inspectFolder(
      key: DriveResourceCheck['key'],
      id: string | undefined
    ): Promise<DriveResourceCheck> {
      if (!id?.trim()) {
        return {
          key,
          id: null,
          status: 'unhealthy',
          code: 'drive_folder_not_configured',
        };
      }

      try {
        const { data } = await drive.files.get(
          {
            fileId: id,
            fields:
              'id,name,mimeType,trashed,capabilities(canAddChildren,canShare,canTrashChildren)',
            supportsAllDrives: true,
          },
          { timeout: 10000 }
        );

        if (data.trashed || data.mimeType !== FOLDER_MIME_TYPE) {
          return {
            key,
            id,
            name: data.name ?? undefined,
            status: 'unhealthy',
            code: 'drive_folder_invalid',
          };
        }

        const capabilities = {
          canAddChildren: data.capabilities?.canAddChildren ?? null,
          canShare: data.capabilities?.canShare ?? null,
          canTrashChildren: data.capabilities?.canTrashChildren ?? null,
        };

        const missingCapabilities = Object.values(capabilities).some(
          (value) => value !== true
        );

        return {
          key,
          id,
          name: data.name ?? undefined,
          status: missingCapabilities ? 'degraded' : 'healthy',
          code: missingCapabilities
            ? 'drive_folder_capabilities_incomplete'
            : 'drive_folder_verified',
          capabilities,
        };
      } catch {
        return {
          key,
          id,
          status: 'unhealthy',
          code: 'drive_folder_access_failed',
        };
      }
    }

    const resources = await Promise.all([
      inspectFolder('candidates', process.env.CANDIDATES_DIR_ID),
      inspectFolder(
        'interview-reports',
        process.env.INTERVIEW_REPORTS_FOLDER_ID
      ),
    ]);

    const status = resources.some((resource) => resource.status === 'unhealthy')
      ? 'unhealthy'
      : resources.some((resource) => resource.status === 'degraded')
        ? 'degraded'
        : 'healthy';

    return {
      status,
      code:
        status === 'healthy'
          ? 'drive_resources_verified'
          : 'drive_resources_incomplete',
      details: {
        driveResources: resources,
      },
    };
  });
}
