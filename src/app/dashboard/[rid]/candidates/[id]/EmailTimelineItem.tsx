import { useTranslations } from 'next-intl';
import {
  ArrowUpRight,
  CircleCheck,
  CircleX,
  Clock,
  FlaskConical,
  FileX,
  Mail,
} from 'lucide-react';
import {
  Badge,
  Item,
  ItemContent,
  ItemTitle,
  TimelineItem,
  TimelineIndicator,
  TimelineContent,
} from '@/components/ui';
import { getStageColor } from '@/lib/stages';
import { formatDateTime } from '@/lib/date';
import type { ApplicantEmail } from '@/lib/services/emails';

import { EmailPreviewDialog } from './EmailPreviewDialog';

type EmailTimelineItemProps = {
  rid: string;
  applicantId: string;
  email: ApplicantEmail;
};

const statusIcons = {
  pending: Clock,
  sent: CircleCheck,
  failed: CircleX,
  dryRun: FlaskConical,
} as const;

export function EmailTimelineItem({
  email,
  rid,
  applicantId,
}: EmailTimelineItemProps) {
  const t = useTranslations('Correspondence');
  const tStages = useTranslations('Stages');

  const status =
    email.status === 'sent' && email.providerMessageId === 'dry-run'
      ? 'dryRun'
      : email.status;

  const StatusIcon = statusIcons[status];
  const eventDate = new Date(email.sentAt ?? email.createdAt);

  return (
    <TimelineItem>
      <TimelineIndicator>
        <Mail />
      </TimelineIndicator>

      <TimelineContent>
        <Item className="items-start gap-3 p-0">
          <ItemContent className="min-w-0 gap-2">
            <time
              dateTime={eventDate.toISOString()}
              className="text-xs text-muted-foreground"
            >
              {formatDateTime(eventDate)}
            </time>

            <ItemTitle className="flex-wrap text-base">
              <span>{t(`types.${email.type}`)}</span>

              <Badge
                variant={status === 'failed' ? 'destructive' : 'outline'}
                className="gap-1.5 font-normal"
              >
                <StatusIcon aria-hidden="true" className="size-3" />
                {t(`statuses.${status}`)}
              </Badge>
            </ItemTitle>

            <p className="break-words text-sm">
              {email.subject || t('noSubject')}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ArrowUpRight aria-hidden="true" className="size-4" />
                {t('outgoing')}
              </span>

              {email.stage && (
                <Badge
                  className="rounded-full text-white"
                  style={{
                    backgroundColor: getStageColor(email.stage),
                  }}
                >
                  {tStages('stageCode', {
                    stage: email.stage.toUpperCase(),
                  })}
                </Badge>
              )}

              <span>{t('attempts', { count: email.attempts })}</span>
            </div>

            <p className="break-all text-xs text-muted-foreground">
              {t('recipient')}: {email.recipient}
            </p>

            <div className="mt-1">
              {email.hasContent ? (
                <EmailPreviewDialog
                  rid={rid}
                  applicantId={applicantId}
                  emailId={email.id}
                  subject={email.subject}
                  recipient={email.recipient}
                />
              ) : (
                <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <FileX aria-hidden="true" className="size-4" />
                  {t('contentUnavailable')}
                </span>
              )}
            </div>
          </ItemContent>
        </Item>
      </TimelineContent>
    </TimelineItem>
  );
}
