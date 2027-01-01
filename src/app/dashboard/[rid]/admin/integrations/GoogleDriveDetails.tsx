'use client';

import { useTranslations } from 'next-intl';
import {
  CircleCheck,
  CircleX,
  CircleHelp,
  ExternalLink,
  Folder,
} from 'lucide-react';
import { useHealthChecks } from './HealthCheckProvider';
import { IntegrationStatusIndicator } from './IntegrationSection';

function PermissionIndicator({ value }: { value: boolean | null }) {
  const t = useTranslations('Admin');

  const Icon =
    value === true ? CircleCheck : value === false ? CircleX : CircleHelp;

  const className =
    value === true
      ? 'text-emerald-600 dark:text-emerald-400'
      : value === false
        ? 'text-red-600 dark:text-red-400'
        : 'text-muted-foreground';

  return (
    <span className="flex items-center gap-2 text-sm">
      <Icon className={`size-4 shrink-0 ${className}`} aria-hidden="true" />
      {value === true
        ? t('permissionAllowed')
        : value === false
          ? t('permissionDenied')
          : t('permissionUnknown')}
    </span>
  );
}

export function GoogleDriveDetails() {
  const t = useTranslations('Admin');
  const { results } = useHealthChecks();

  const resources = results['google-drive']?.details?.driveResources;

  if (!resources?.length) return null;

  const resourceLabels = {
    candidates: t('candidatesFolder'),
    'interview-reports': t('interviewReportsFolder'),
  };

  const resultMessages: Record<string, string> = {
    drive_folder_not_configured: t('checkDriveFolderNotConfigured'),
    drive_folder_invalid: t('checkDriveFolderInvalid'),
    drive_folder_access_failed: t('checkDriveFolderAccessFailed'),
    drive_folder_capabilities_incomplete: t(
      'checkDriveFolderCapabilitiesIncomplete'
    ),
    drive_folder_verified: t('checkDriveFolderVerified'),
  };

  const statusLabels = {
    healthy: t('statusHealthy'),
    degraded: t('statusDegraded'),
    unhealthy: t('statusUnhealthy'),
    skipped: t('statusSkipped'),
  };

  return (
    <div className="space-y-3">
      {resources.map((resource) => {
        const capabilities = resource.capabilities;

        return (
          <div key={resource.key} className="space-y-3 rounded-md border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">
                {resourceLabels[resource.key]}
              </span>

              <IntegrationStatusIndicator
                status={
                  resource.status === 'skipped' ? 'unknown' : resource.status
                }
                label={statusLabels[resource.status]}
              />
            </div>

            {resource.id && resource.name && (
              <a
                href={`https://drive.google.com/drive/folders/${encodeURIComponent(resource.id)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm hover:underline"
              >
                <Folder className="size-4 shrink-0" />
                <span className="break-all">{resource.name}</span>
                <ExternalLink className="size-3.5 shrink-0" />
              </a>
            )}

            {capabilities && (
              <div className="space-y-2 border-t pt-3">
                <div className="text-xs font-medium text-muted-foreground">
                  {t('driveCapabilities')}
                </div>

                <div className="flex items-center justify-between gap-3 text-sm">
                  {t('driveCanAddChildren')}
                  <PermissionIndicator value={capabilities.canAddChildren} />
                </div>

                <div className="flex items-center justify-between gap-3 text-sm">
                  {t('driveCanShare')}
                  <PermissionIndicator value={capabilities.canShare} />
                </div>

                <div className="flex items-center justify-between gap-3 text-sm">
                  {t('driveCanTrashChildren')}
                  <PermissionIndicator value={capabilities.canTrashChildren} />
                </div>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              {resultMessages[resource.code] ?? t('checkUnexpectedError')}
            </p>
          </div>
        );
      })}
    </div>
  );
}
