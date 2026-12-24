'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { History, List, Mail } from 'lucide-react';
import { Button, Timeline } from '@/components/ui';
import type { ApplicationStage } from '@/db/types';
import type { ApplicantEmail } from '@/lib/services/emails';
import {
  buildCandidateActivity,
  filterCandidateActivity,
  findCurrentStageEntryId,
  type CandidateActivityFilter,
} from '@/lib/activity/candidate';
import { StageTimelineItem } from './StageTimelineItem';
import type { StageHistoryItem } from '@/lib/services/stages';
import { EmailTimelineItem } from './EmailTimelineItem';

type CandidateActivityProps = {
  rid: string;
  applicantId: string;
  currentStage: ApplicationStage;
  history: StageHistoryItem[];
  emails: ApplicantEmail[];
};

const filters = [
  { value: 'all', icon: List },
  { value: 'stage', icon: History },
  { value: 'email', icon: Mail },
] as const;

export function CandidateActivity({
  rid,
  applicantId,
  currentStage,
  history,
  emails,
}: CandidateActivityProps) {
  const t = useTranslations('CandidateActivity');

  const [filter, setFilter] = useState<CandidateActivityFilter>('all');

  const events = useMemo(
    () => buildCandidateActivity(history, emails),
    [history, emails]
  );

  const visibleEvents = useMemo(
    () => filterCandidateActivity(events, filter),
    [events, filter]
  );

  const currentEntryId = useMemo(
    () => findCurrentStageEntryId(history, currentStage),
    [history, currentStage]
  );

  return (
    <div className="space-y-6">
      <div
        role="group"
        aria-label={t('filterLabel')}
        className="flex flex-wrap gap-2"
      >
        {filters.map(({ value, icon: Icon }) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={filter === value ? 'secondary' : 'ghost'}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            <Icon aria-hidden="true" className="size-4" />
            {t(value)}
          </Button>
        ))}
      </div>

      {visibleEvents.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          <History aria-hidden="true" className="mx-auto mb-3 size-8" />
          <p className="text-sm">
            {events.length === 0 ? t('noActivity') : t('noMatchingActivity')}
          </p>
        </div>
      ) : (
        <Timeline>
          {visibleEvents.map((event) =>
            event.kind === 'stage' ? (
              <StageTimelineItem
                key={event.id}
                item={event.data}
                isCurrent={event.data.id === currentEntryId}
              />
            ) : (
              <EmailTimelineItem
                key={event.id}
                email={event.data}
                rid={rid}
                applicantId={applicantId}
              />
            )
          )}
        </Timeline>
      )}
    </div>
  );
}
