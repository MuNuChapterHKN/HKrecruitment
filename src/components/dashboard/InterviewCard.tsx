'use client';
import { useTranslations } from 'next-intl';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui';
import { getMeetingLink } from '@/lib/utils';
import { formatItalianDateTime } from '@/lib/date';

type Interviewer = {
  id: string;
  name: string;
  image: string | null;
};

type Interview = {
  startingFrom: Date;
  confirmed: boolean;
  meetingId: string | null;
};

type InterviewCardProps = {
  interview: Interview;
  interviewers?: Interviewer[];
  variant?: 'default' | 'compact';
};

export function InterviewCard({
  interview,
  interviewers = [],
  variant = 'default',
}: InterviewCardProps) {
  const tMessages = useTranslations('InterviewCard');
  const labelClass =
    variant === 'compact'
      ? 'font-semibold'
      : 'text-muted-foreground font-medium';

  return (
    <div
      className={
        variant === 'compact'
          ? 'rounded-lg border bg-muted/30 p-6'
          : 'rounded-lg border bg-muted/50 p-4'
      }
    >
      {variant === 'default' && (
        <h2 className="mb-3 text-lg font-semibold">
          {tMessages('yourInterviewDetails')}
        </h2>
      )}
      <div
        className={variant === 'compact' ? 'space-y-3' : 'space-y-2 text-sm'}
      >
        <div className="flex items-start gap-2">
          <span className={labelClass}>{tMessages('dateTime')}</span>
          <span>{formatItalianDateTime(new Date(interview.startingFrom))}</span>
        </div>
        <div className="flex items-start gap-2">
          <span className={labelClass}>{tMessages('status')}</span>
          <span
            className={
              interview.confirmed
                ? 'text-green-600 dark:text-green-400'
                : 'text-yellow-600 dark:text-yellow-400'
            }
          >
            {interview.confirmed
              ? tMessages('confirmed')
              : tMessages('pendingConfirmation')}
          </span>
        </div>
        {interviewers.length > 0 && (
          <div className="flex items-start gap-2">
            <span className={labelClass}>{tMessages('interviewers')}</span>
            <div className="flex items-center gap-3">
              {interviewers.map((interviewer) => (
                <div key={interviewer.id} className="flex items-center gap-2">
                  <Avatar className="size-6">
                    {interviewer.image && (
                      <AvatarImage
                        src={interviewer.image}
                        alt={interviewer.name}
                      />
                    )}
                    <AvatarFallback className="text-xs">
                      {interviewer.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span>{interviewer.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {interview.meetingId && (
          <div className="flex items-start gap-2">
            <span className={labelClass}>{tMessages('meetingLink')}</span>
            <a
              href={getMeetingLink(interview.meetingId)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              {tMessages('joinInterview')}{' '}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
