'use client';

import { useTranslations } from 'next-intl';
import { ExternalLink, FileText } from 'lucide-react';
import { useHealthChecks } from './HealthCheckProvider';
import { IntegrationStatusIndicator } from './IntegrationSection';
import { IntegrationRow } from './IntegrationRow';

export function GoogleDocsDetails() {
  const t = useTranslations('Admin');
  const { results } = useHealthChecks();

  const templates = results['google-docs']?.details?.documentTemplates;

  if (!templates?.length) return null;

  const templateLabels = {
    'application-receipt': t('applicationReceiptTemplate'),
    'interview-booking': t('interviewBookingTemplate'),
    'interview-report': t('interviewReportTemplate'),
  };

  const statusLabels = {
    healthy: t('statusHealthy'),
    degraded: t('statusDegraded'),
    unhealthy: t('statusUnhealthy'),
    skipped: t('statusSkipped'),
  };

  const resultMessages: Record<string, string> = {
    docs_required_template_missing: t('checkDocsRequiredTemplateMissing'),
    docs_fallback_available: t('checkDocsFallbackAvailable'),
    docs_template_invalid: t('checkDocsTemplateInvalid'),
    docs_template_access_failed: t('checkDocsTemplateAccessFailed'),
    docs_copy_capability_verified: t('checkDocsCopyCapabilityVerified'),
    docs_copy_capability_unavailable: t('checkDocsCopyCapabilityUnavailable'),
    docs_export_verified: t('checkDocsExportVerified'),
    docs_export_empty: t('checkDocsExportEmpty'),
    docs_export_failed: t('checkDocsExportFailed'),
  };

  return (
    <div className="space-y-3">
      {templates.map((template) => (
        <div key={template.key} className="space-y-3 rounded-md border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">
              {templateLabels[template.key]}
            </span>

            <IntegrationStatusIndicator
              status={
                template.status === 'skipped' ? 'unknown' : template.status
              }
              label={statusLabels[template.status]}
            />
          </div>

          {template.id && template.name && (
            <a
              href={`https://docs.google.com/document/d/${encodeURIComponent(template.id)}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm hover:underline"
            >
              <FileText className="size-4 shrink-0" />
              <span className="break-all">{template.name}</span>
              <ExternalLink className="size-3.5 shrink-0" />
            </a>
          )}

          {template.exportBytes !== undefined && (
            <IntegrationRow label={t('documentExportSize')}>
              {t('documentExportBytes', {
                bytes: template.exportBytes,
              })}
            </IntegrationRow>
          )}

          {template.canCopy !== undefined && (
            <IntegrationRow label={t('documentCopyCapability')}>
              <IntegrationStatusIndicator
                status={
                  template.canCopy === true
                    ? 'healthy'
                    : template.canCopy === false
                      ? 'unhealthy'
                      : 'unknown'
                }
                label={
                  template.canCopy === true
                    ? t('permissionAllowed')
                    : template.canCopy === false
                      ? t('permissionDenied')
                      : t('permissionUnknown')
                }
              />
            </IntegrationRow>
          )}

          <p className="text-xs text-muted-foreground">
            {resultMessages[template.code] ?? t('checkUnexpectedError')}
          </p>
        </div>
      ))}
    </div>
  );
}
