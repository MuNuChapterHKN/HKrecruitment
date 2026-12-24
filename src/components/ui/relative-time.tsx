'use client';

import { useLocale } from 'next-intl';
import { useCurrentTime } from '@/hooks/use-current-time';
import { formatDateTime, formatRelativeTime } from '@/lib/date';
import { cn } from '@/lib/utils';

type RelativeTimeProps = {
  date: Date;
  showAbsolute?: boolean;
  timeZone?: string;
  className?: string;
};

export function RelativeTime({
  date,
  showAbsolute = false,
  timeZone,
  className,
}: RelativeTimeProps) {
  const locale = useLocale();
  const now = useCurrentTime();

  const absolute = formatDateTime(date, timeZone);

  const relative =
    now === null ? null : formatRelativeTime(date, new Date(now), locale);

  return (
    <time
      dateTime={date.toISOString()}
      title={absolute}
      className={cn(className)}
    >
      {showAbsolute ? (
        <>
          {absolute}
          {relative !== null && (
            <>
              <span aria-hidden="true"> · </span>
              <span>{relative}</span>
            </>
          )}
        </>
      ) : (
        (relative ?? absolute)
      )}
    </time>
  );
}
