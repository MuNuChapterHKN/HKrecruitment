import { getAutomationPolicy } from '@/lib/automation/config';
import { GoogleService, service } from '@/lib/google/service';
import { isLocalDrive } from '@/lib/google/drive/local';

function isConfigured(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

export function getIntegrationConfiguration() {
  const env = process.env;
  const policy = getAutomationPolicy();

  return {
    automation: policy,

    google: {
      clientIdConfigured: isConfigured(env.GOOGLE_CLIENT_ID),
      clientSecretConfigured: isConfigured(env.GOOGLE_CLIENT_SECRET),
      refreshTokenConfigured: isConfigured(env.GOOGLE_REFRESH_TOKEN),
      credentialsConfigured: service.hasCredentials(),
      requestedScopes: [...GoogleService.scopes],
    },

    drive: {
      local: isLocalDrive(),
      candidatesFolderId: env.CANDIDATES_DIR_ID || null,
      interviewReportsFolderId: env.INTERVIEW_REPORTS_FOLDER_ID || null,
      sharingGroup: env.GOOGLE_DRIVE_SHARE_GROUP || null,
    },

    templates: {
      applicationReceiptId: env.STAGE_A_TEMPLATE_ID || null,
      interviewBookingId: env.STAGE_B_TEMPLATE_ID || null,
      interviewReportId: env.INTERVIEW_REPORT_TEMPLATE_ID || null,
    },

    calendar: {
      calendarId: env.GOOGLE_CALENDAR_ID || 'applyhkn@hknpolito.org',
      invitationsEnabled: policy.allowCalendarInvitations,
    },

    email: {
      deliveryEnabled: policy.allowApplicantEmails,
      redirectTo: env.EMAIL_REDIRECT_TO || null,
      replyTo: env.AUTOMATION_REPLY_TO || null,
      stageBEnabled: ['1', 'true'].includes(
        env.STAGE_B_EMAIL_ENABLED?.trim().toLowerCase() ?? ''
      ),
    },

    telegram: {
      botConfigured: isConfigured(env.TELEGRAM_BOT_TOKEN),
      hrChatId: env.NOTIFY_TG_HR || null,
      itChatId: env.NOTIFY_TG_IT || null,
      verboseChatId: env.NOTIFY_TG_VERBOSE || null,
    },

    database: {
      configured: isConfigured(env.DATABASE_URL),
    },

    inngest: {
      eventKeyConfigured: isConfigured(env.INNGEST_EVENT_KEY),
      signingKeyConfigured: isConfigured(env.INNGEST_SIGNING_KEY),
      serveOrigin: env.INNGEST_SERVE_ORIGIN || null,
    },
  };
}
