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
  RelativeTime,
  TimelineItem,
  TimelineIndicator,
  TimelineContent,
} from '@/components/ui';
import { getStageColor, stageKeysLabel } from '@/lib/stages';
import { isAutomatedStage } from '@/inngest/events';
import { cn } from '@/lib/utils';
import type { StageHistoryItem } from '@/lib/services/stages';
import { formatDateTime } from '@/lib/date';

type StageTimelineItemProps = {
  item: StageHistoryItem;
  isCurrent: boolean;
};

export function StageTimelineItem({ item, isCurrent }: StageTimelineItemProps) {
  const tMessages = useTranslations('CandidateDetails');
  const tStages = useTranslations('Stages');

  const isAutomated = isAutomatedStage(item.stage);
  const isInvalidated = item.deletedAt !== null;

  return (
    <TimelineItem>
      <TimelineIndicator
        className={cn(isCurrent && 'border-primary text-primary')}
      />

      <TimelineContent>
        <Item className="items-start gap-3 p-0">
          <ItemContent className="min-w-0 gap-2">
            <RelativeTime
              date={new Date(item.createdAt)}
              showAbsolute
              className="text-xs text-muted-foreground"
            />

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
}
