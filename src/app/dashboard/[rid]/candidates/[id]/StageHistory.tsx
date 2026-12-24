import { useTranslations } from 'next-intl';
import { Bot, CircleCheck, CircleX, Clock } from 'lucide-react';
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
  Badge,
  Item,
  ItemContent,
  ItemTitle,
  Timeline,
  TimelineItem,
  TimelineIndicator,
  TimelineContent,
} from '@/components/ui';
import { getStageColor, stageKeysLabel } from '@/lib/stages';
import { isAutomatedStage } from '@/inngest/events';
import { cn } from '@/lib/utils';
import type { ApplicationStage } from '@/db/types';
import { formatDateTime } from '@/lib/date';

type StageHistoryItem = {
  id: string;
  stage: ApplicationStage;
  processed: boolean;
  createdAt: Date;
  deletedAt: Date | null;
  assignedBy: {
    id: string;
    name: string;
    image: string | null;
  } | null;
  notes: string | null;
};

type StageHistoryProps = {
  history: StageHistoryItem[];
  currentStage: ApplicationStage;
};

export function StageHistory({ history, currentStage }: StageHistoryProps) {
  const tMessages = useTranslations('CandidateDetails');
  const tStages = useTranslations('Stages');

  if (history.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {tMessages('noStageHistoryAvailable')}
      </div>
    );
  }

  const currentEntryId = history.find(
    (item) => item.stage === currentStage && !item.deletedAt
  )?.id;

  return (
    <Timeline>
      {history.map((item) => {
        const isCurrent = item.id === currentEntryId;
        const isAutomated = isAutomatedStage(item.stage);
        const isInvalidated = item.deletedAt !== null;

        return (
          <TimelineItem key={item.id}>
            <TimelineIndicator
              className={cn(isCurrent && 'border-primary text-primary')}
            />

            <TimelineContent>
              <Item className="items-start gap-3 p-0">
                <ItemContent className="min-w-0 gap-2">
                  <time
                    dateTime={new Date(item.createdAt).toISOString()}
                    className="text-xs text-muted-foreground"
                  >
                    {formatDateTime(new Date(item.createdAt))}
                  </time>

                  <ItemTitle className="flex-wrap text-base">
                    <Badge
                      className="rounded-full text-white"
                      style={{
                        backgroundColor: getStageColor(item.stage),
                      }}
                    >
                      {tStages('stageCode', {
                        stage: item.stage.toUpperCase(),
                      })}
                    </Badge>

                    <span>{tStages(stageKeysLabel[item.stage])}</span>

                    {isCurrent && (
                      <Badge variant="outline" className="font-normal">
                        {tStages('currentStage')}
                      </Badge>
                    )}
                  </ItemTitle>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      {item.assignedBy ? (
                        <>
                          <Avatar className="size-6">
                            {item.assignedBy.image && (
                              <AvatarImage
                                src={item.assignedBy.image}
                                alt={item.assignedBy.name}
                              />
                            )}
                            <AvatarFallback className="text-xs">
                              {item.assignedBy.name
                                .split(' ')
                                .filter(Boolean)
                                .map((name) => name[0])
                                .slice(0, 2)
                                .join('')
                                .toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span>{item.assignedBy.name}</span>
                        </>
                      ) : (
                        <>
                          <Bot aria-hidden="true" className="size-4" />
                          <span>{tMessages('system')}</span>
                        </>
                      )}
                    </div>

                    {isAutomated && item.processed && (
                      <span className="inline-flex items-center gap-1.5">
                        <CircleCheck aria-hidden="true" className="size-4" />
                        {tMessages('automationProcessed')}
                      </span>
                    )}

                    {isAutomated && !item.processed && !isInvalidated && (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock aria-hidden="true" className="size-4" />
                        {tMessages('automationPending')}
                      </span>
                    )}

                    {isInvalidated && (
                      <span className="inline-flex items-center gap-1.5">
                        <CircleX aria-hidden="true" className="size-4" />
                        {tMessages('stageInvalidated')}
                      </span>
                    )}
                  </div>

                  {item.deletedAt && (
                    <p className="text-xs text-muted-foreground">
                      {tMessages('stageInvalidatedAt', {
                        date: formatDateTime(new Date(item.deletedAt)),
                      })}
                    </p>
                  )}

                  {item.notes && (
                    <div className="mt-1 border-l-2 border-border pl-3">
                      <span className="text-xs font-medium text-muted-foreground">
                        {tMessages('notes')}
                      </span>
                      <p className="whitespace-pre-wrap break-words text-sm">
                        {item.notes}
                      </p>
                    </div>
                  )}
                </ItemContent>
              </Item>
            </TimelineContent>
          </TimelineItem>
        );
      })}
    </Timeline>
  );
}
