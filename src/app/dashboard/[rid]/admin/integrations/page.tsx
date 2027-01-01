import {
  KeyRound,
  Folder,
  FileText,
  CalendarDays,
  Mail,
  MessageCircle,
  Database,
  Workflow,
  ExternalLink,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { requirePlatformAdmin } from '@/lib/helpers/platformAuthorization';
import { getIntegrationConfiguration } from '@/lib/admin/integrations';
import {
  IntegrationStatusIndicator,
  type IntegrationStatus,
} from './IntegrationSection';
import { IntegrationRow } from './IntegrationRow';
import { HealthCheckSection } from './HealthCheckSection';
import { GoogleOAuthDetails } from './GoogleOAuthDetails';
import { GoogleDriveDetails } from './GoogleDriveDetails';
import { GoogleDocsDetails } from './GoogleDocsDetails';
import { GoogleCalendarDetails } from './GoogleCalendarDetails';
import { TelegramDetails } from './TelegramDetails';
import { InngestDetails } from './InngestDetails';
import { ConfigurationFallback } from './ConfigurationFallback';
import { HealthCheckProvider } from './HealthCheckProvider';
import { HealthCheckControls } from './HealthCheckControls';
import { IntegrationExpansionControls } from './IntegrationExpansionControls';

export default async function IntegrationsPage() {
  await requirePlatformAdmin();

  const t = await getTranslations('Admin');
  const config = getIntegrationConfiguration();

  const statusLabels: Record<IntegrationStatus, string> = {
    configured: t('statusConfigured'),
    'not-configured': t('statusNotConfigured'),
    healthy: t('statusHealthy'),
    degraded: t('statusDegraded'),
    unhealthy: t('statusUnhealthy'),
    unknown: t('statusUnknown'),
    simulated: t('statusSimulated'),
    disabled: t('statusDisabled'),
  };

  const modeLabels = {
    'dry-run': t('modeDryRun'),
    safe: t('modeSafe'),
    live: t('modeLive'),
  };

  function configurationStatus(configured: boolean): IntegrationStatus {
    return configured ? 'configured' : 'not-configured';
  }

  function indicator(status: IntegrationStatus) {
    return (
      <IntegrationStatusIndicator
        status={status}
        label={statusLabels[status]}
      />
    );
  }

  function configured(value: boolean) {
    return indicator(configurationStatus(value));
  }

  function enabled(value: boolean) {
    return value ? t('statusEnabled') : indicator('disabled');
  }

  function optionalValue(value: string | null) {
    return value ? (
      <code className="text-xs">{value}</code>
    ) : (
      indicator('not-configured')
    );
  }

  function driveLink(id: string | null, kind: 'folder' | 'document') {
    if (!id) return indicator('not-configured');

    if (kind === 'folder' && config.drive.local) {
      return optionalValue(id);
    }

    const encodedId = encodeURIComponent(id);

    const href =
      kind === 'folder'
        ? `https://drive.google.com/drive/folders/${encodedId}`
        : `https://docs.google.com/document/d/${encodedId}/edit`;

    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 text-primary hover:underline"
      >
        <code className="break-all text-xs">{id}</code>
        <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
      </a>
    );
  }

  const googleStatus = configurationStatus(config.google.credentialsConfigured);

  const driveStatus = config.drive.local
    ? 'simulated'
    : configurationStatus(
        config.google.credentialsConfigured &&
          Boolean(config.drive.candidatesFolderId)
      );

  const docsStatus = config.automation.dryRun
    ? 'simulated'
    : configurationStatus(
        config.google.credentialsConfigured &&
          Boolean(config.templates.applicationReceiptId)
      );

  const calendarStatus = config.automation.dryRun
    ? 'simulated'
    : configurationStatus(config.google.credentialsConfigured);

  const gmailStatus = config.email.deliveryEnabled ? googleStatus : 'disabled';

  const telegramStatus = config.automation.dryRun
    ? 'simulated'
    : configurationStatus(
        config.telegram.botConfigured && Boolean(config.telegram.verboseChatId)
      );

  return (
    <HealthCheckProvider>
      <div className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t('integrations')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('integrationsDescription')}
          </p>
        </div>

        <div className="space-y-3 rounded-lg border bg-card p-4">
          <IntegrationRow label={t('automationMode')}>
            <span className="font-medium">
              {modeLabels[config.automation.mode]}
            </span>
          </IntegrationRow>

          <p className="text-xs text-muted-foreground">
            {t('configurationNotice')}
          </p>
        </div>

        <HealthCheckControls />

        <IntegrationExpansionControls />

        <HealthCheckSection
          title={t('googleAuthentication')}
          icon={<KeyRound className="size-5" />}
          checkId="google-oauth"
          initialStatus={googleStatus}
        >
          <IntegrationRow label={t('oauthClientId')}>
            {configured(config.google.clientIdConfigured)}
          </IntegrationRow>

          <IntegrationRow label={t('oauthClientSecret')}>
            {configured(config.google.clientSecretConfigured)}
          </IntegrationRow>

          <IntegrationRow label={t('refreshToken')}>
            {configured(config.google.refreshTokenConfigured)}
          </IntegrationRow>

          <ConfigurationFallback checkId="google-oauth">
            <div className="space-y-2">
              <div className="text-sm font-medium">{t('requestedScopes')}</div>

              {config.google.requestedScopes.map((scope) => (
                <code
                  key={scope}
                  className="block break-all text-xs text-muted-foreground"
                >
                  {scope}
                </code>
              ))}
            </div>
          </ConfigurationFallback>

          <GoogleOAuthDetails />
        </HealthCheckSection>

        <HealthCheckSection
          title={t('googleDrive')}
          icon={<Folder className="size-5" />}
          checkId="google-drive"
          initialStatus={driveStatus}
        >
          <IntegrationRow label={t('storageBackend')}>
            {config.drive.local ? t('localStorage') : t('googleDrive')}
          </IntegrationRow>

          <ConfigurationFallback checkId="google-drive">
            <IntegrationRow
              label={t('candidatesFolder')}
              description="CANDIDATES_DIR_ID"
            >
              {driveLink(config.drive.candidatesFolderId, 'folder')}
            </IntegrationRow>

            <IntegrationRow
              label={t('interviewReportsFolder')}
              description="INTERVIEW_REPORTS_FOLDER_ID"
            >
              {driveLink(config.drive.interviewReportsFolderId, 'folder')}
            </IntegrationRow>
          </ConfigurationFallback>

          <IntegrationRow
            label={t('sharingGroup')}
            description="GOOGLE_DRIVE_SHARE_GROUP"
          >
            {optionalValue(config.drive.sharingGroup)}
          </IntegrationRow>

          <GoogleDriveDetails />

          <IntegrationRow label={t('activeVerification')}>
            {indicator('unknown')}
          </IntegrationRow>
        </HealthCheckSection>

        <HealthCheckSection
          title={t('googleDocs')}
          icon={<FileText className="size-5" />}
          checkId="google-docs"
          initialStatus={docsStatus}
        >
          <ConfigurationFallback checkId="google-docs">
            <IntegrationRow
              label={t('applicationReceiptTemplate')}
              description="STAGE_A_TEMPLATE_ID"
            >
              {driveLink(config.templates.applicationReceiptId, 'document')}
            </IntegrationRow>

            <IntegrationRow
              label={t('interviewBookingTemplate')}
              description="STAGE_B_TEMPLATE_ID"
            >
              {driveLink(config.templates.interviewBookingId, 'document')}
            </IntegrationRow>

            <IntegrationRow
              label={t('interviewReportTemplate')}
              description="INTERVIEW_REPORT_TEMPLATE_ID"
            >
              {driveLink(config.templates.interviewReportId, 'document')}
            </IntegrationRow>
          </ConfigurationFallback>

          <GoogleDocsDetails />

          <IntegrationRow label={t('documentActualCopy')}>
            {indicator('unknown')}
          </IntegrationRow>
        </HealthCheckSection>

        <HealthCheckSection
          title={t('googleCalendar')}
          icon={<CalendarDays className="size-5" />}
          checkId="google-calendar"
          initialStatus={calendarStatus}
        >
          <IntegrationRow
            label={t('calendar')}
            description="GOOGLE_CALENDAR_ID"
          >
            {optionalValue(config.calendar.calendarId)}
          </IntegrationRow>

          <IntegrationRow label={t('calendarInvitations')}>
            {enabled(config.calendar.invitationsEnabled)}
          </IntegrationRow>

          <GoogleCalendarDetails />

          <IntegrationRow label={t('calendarEventCreation')}>
            {indicator('unknown')}
          </IntegrationRow>

          <IntegrationRow label={t('calendarMeetGeneration')}>
            {indicator('unknown')}
          </IntegrationRow>

          <IntegrationRow label={t('calendarEventCleanup')}>
            {indicator('unknown')}
          </IntegrationRow>
        </HealthCheckSection>

        <HealthCheckSection
          title={t('gmail')}
          icon={<Mail className="size-5" />}
          checkId="gmail"
          initialStatus={gmailStatus}
        >
          <IntegrationRow label={t('applicantEmails')}>
            {enabled(config.email.deliveryEnabled)}
          </IntegrationRow>

          <IntegrationRow
            label={t('emailRedirect')}
            description="EMAIL_REDIRECT_TO"
          >
            {optionalValue(config.email.redirectTo)}
          </IntegrationRow>

          <IntegrationRow
            label={t('emailReplyTo')}
            description="AUTOMATION_REPLY_TO"
          >
            {optionalValue(config.email.replyTo)}
          </IntegrationRow>

          <IntegrationRow
            label={t('stageBEmail')}
            description="STAGE_B_EMAIL_ENABLED"
          >
            {enabled(config.email.stageBEnabled)}
          </IntegrationRow>

          <IntegrationRow label={t('gmailActualSend')}>
            {indicator('unknown')}
          </IntegrationRow>
        </HealthCheckSection>

        <HealthCheckSection
          title={t('telegram')}
          icon={<MessageCircle className="size-5" />}
          checkId="telegram"
          initialStatus={telegramStatus}
        >
          <ConfigurationFallback checkId="telegram">
            <IntegrationRow label={t('telegramBot')}>
              {configured(config.telegram.botConfigured)}
            </IntegrationRow>

            <IntegrationRow label={t('hrChannel')} description="NOTIFY_TG_HR">
              {optionalValue(config.telegram.hrChatId)}
            </IntegrationRow>

            <IntegrationRow label={t('itChannel')} description="NOTIFY_TG_IT">
              {optionalValue(config.telegram.itChatId)}
            </IntegrationRow>

            <IntegrationRow
              label={t('verboseChannel')}
              description="NOTIFY_TG_VERBOSE"
            >
              {optionalValue(config.telegram.verboseChatId)}
            </IntegrationRow>
          </ConfigurationFallback>

          <TelegramDetails />

          <IntegrationRow label={t('telegramActualSend')}>
            {indicator('unknown')}
          </IntegrationRow>
        </HealthCheckSection>

        <HealthCheckSection
          title={t('database')}
          icon={<Database className="size-5" />}
          initialStatus={configurationStatus(config.database.configured)}
          checkId="database"
        >
          <IntegrationRow label={t('databaseConnection')}>
            {configured(config.database.configured)}
          </IntegrationRow>
        </HealthCheckSection>

        <HealthCheckSection
          title={t('inngest')}
          icon={<Workflow className="size-5" />}
          initialStatus="unknown"
          checkId="inngest"
        >
          <IntegrationRow label={t('inngestEventKey')}>
            {configured(config.inngest.eventKeyConfigured)}
          </IntegrationRow>

          <IntegrationRow label={t('inngestSigningKey')}>
            {configured(config.inngest.signingKeyConfigured)}
          </IntegrationRow>

          <IntegrationRow label={t('inngestServeOrigin')}>
            {configured(Boolean(config.inngest.serveOrigin))}
          </IntegrationRow>

          <InngestDetails />

          <IntegrationRow label={t('inngestActualExecution')}>
            {indicator('unknown')}
          </IntegrationRow>
        </HealthCheckSection>
      </div>
    </HealthCheckProvider>
  );
}
