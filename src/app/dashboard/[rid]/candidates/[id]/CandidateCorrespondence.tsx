import { useTranslations } from 'next-intl';
import { Mail } from 'lucide-react';
import { Timeline } from '@/components/ui';
import type { ApplicantEmail } from '@/lib/services/emails';
import { EmailTimelineItem } from './EmailTimelineItem';

type CandidateCorrespondenceProps = {
  emails: ApplicantEmail[];
  rid: string;
  applicantId: string;
};

export function CandidateCorrespondence({
  emails,
  rid,
  applicantId,
}: CandidateCorrespondenceProps) {
  const t = useTranslations('Correspondence');

  if (emails.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <Mail aria-hidden="true" className="mx-auto mb-3 size-8" />
        <p className="text-sm">{t('noEmails')}</p>
      </div>
    );
  }

  const sortedEmails = [...emails].sort(
    (a, b) =>
      new Date(b.sentAt ?? b.createdAt).getTime() -
      new Date(a.sentAt ?? a.createdAt).getTime()
  );

  return (
    <Timeline>
      {sortedEmails.map((email) => (
        <EmailTimelineItem
          key={email.id}
          email={email}
          rid={rid}
          applicantId={applicantId}
        />
      ))}
    </Timeline>
  );
}
